import { Router, Request, Response } from "express";
import { body, param, validationResult } from "express-validator";
import { authenticate, requireRole } from "../middleware/auth";
import { generateUUID } from "../utils/crypto";
import { prisma } from "../index";

const router = Router();

// Get all live classes (with filters)
router.get("/", authenticate, async (req: Request, res: Response) => {
  try {
    const { courseId, status, instructorId } = req.query;
    const user = (req as any).user;

    const where: any = {};
    
    if (courseId) where.courseId = courseId as string;
    if (status) where.status = status as string;
    if (instructorId) where.instructorId = instructorId as string;

    // Students only see live classes for their enrolled courses
    if (user.role === "student") {
      const enrollments = await prisma.enrollment.findMany({
        where: { studentId: user.userId },
        select: { courseId: true }
      });
      const courseIds = enrollments.map(e => e.courseId);
      where.OR = [
        { courseId: { in: courseIds } },
        { status: "live" } // Allow joining any live class
      ];
    }

    const liveClasses = await prisma.liveClass.findMany({
      where,
      include: {
        instructor: {
          select: { id: true, name: true, avatarUrl: true }
        },
        course: {
          select: { id: true, title: true, thumbnailUrl: true }
        },
        _count: {
          select: { participants: true }
        }
      },
      orderBy: { scheduledAt: "asc" }
    });

    res.json(liveClasses);
  } catch (error) {
    console.error("Error fetching live classes:", error);
    res.status(500).json({ error: "Failed to fetch live classes" });
  }
});

// Get single live class
router.get("/:id", authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const user = (req as any).user;

    const liveClass = await prisma.liveClass.findUnique({
      where: { id },
      include: {
        instructor: {
          select: { id: true, name: true, avatarUrl: true }
        },
        course: {
          select: { id: true, title: true }
        },
        participants: {
          where: { leftAt: null },
          include: {
            user: {
              select: { id: true, name: true, avatarUrl: true }
            }
          }
        },
        _count: {
          select: { participants: true, chats: true }
        }
      }
    });

    if (!liveClass) {
      return res.status(404).json({ error: "Live class not found" });
    }

    // Check if user is enrolled or is instructor
    const isInstructor = liveClass.instructorId === user.userId;
    const isEnrolled = await prisma.enrollment.findFirst({
      where: { studentId: user.userId, courseId: liveClass.courseId || "" }
    });

    if (!isInstructor && !isEnrolled && user.role !== "admin") {
      return res.status(403).json({ error: "Not enrolled in this course" });
    }

    res.json(liveClass);
  } catch (error) {
    console.error("Error fetching live class:", error);
    res.status(500).json({ error: "Failed to fetch live class" });
  }
});

// Create live class (instructors only)
router.post("/", 
  authenticate,
  requireRole(["instructor", "admin"]),
  [
    body("title").trim().isLength({ min: 1, max: 200 }),
    body("description").optional().trim(),
    body("courseId").optional().isUUID(),
    body("scheduledAt").optional().isISO8601(),
    body("maxParticipants").optional().isInt({ min: 1, max: 500 }),
  ],
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const user = (req as any).user;
      const {
        title,
        description,
        courseId,
        scheduledAt,
        maxParticipants,
        allowChat,
        recordSession
      } = req.body;

      // Verify instructor owns the course
      if (courseId && user.role === "instructor") {
        const course = await prisma.course.findFirst({
          where: { id: courseId, instructorId: user.userId }
        });
        if (!course) {
          return res.status(403).json({ error: "Not authorized for this course" });
        }
      }

      // Generate unique room ID
      const roomId = `room-${generateUUID().slice(0, 8)}-${Date.now().toString(36)}`;

      const liveClass = await prisma.liveClass.create({
        data: {
          title,
          description,
          roomId,
          instructorId: user.userId,
          courseId: courseId || null,
          scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
          maxParticipants: maxParticipants || 100,
          allowChat: allowChat !== false,
          recordSession: recordSession === true,
          status: scheduledAt ? "scheduled" : "live"
        },
        include: {
          instructor: {
            select: { id: true, name: true, avatarUrl: true }
          },
          course: {
            select: { id: true, title: true }
          }
        }
      });

      res.status(201).json(liveClass);
    } catch (error: any) {
      console.error("Error creating live class:", error);
      console.error("Error details:", error.message);
      if (error.code) console.error("Error code:", error.code);
      if (error.meta) console.error("Error meta:", error.meta);
      res.status(500).json({ 
        error: "Failed to create live class", 
        details: error.message,
        code: error.code 
      });
    }
  }
);

// Start live class
router.post("/:id/start", authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const user = (req as any).user;

    const liveClass = await prisma.liveClass.findUnique({
      where: { id }
    });

    if (!liveClass) {
      return res.status(404).json({ error: "Live class not found" });
    }

    if (liveClass.instructorId !== user.userId && user.role !== "admin") {
      return res.status(403).json({ error: "Only instructor can start" });
    }

    const updated = await prisma.liveClass.update({
      where: { id },
      data: {
        status: "live",
        startedAt: new Date()
      },
      include: {
        instructor: {
          select: { id: true, name: true, avatarUrl: true }
        },
        course: {
          select: { id: true, title: true }
        }
      }
    });

    res.json(updated);
  } catch (error) {
    console.error("Error starting live class:", error);
    res.status(500).json({ error: "Failed to start live class" });
  }
});

// End live class
router.post("/:id/end", authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { recordingUrl } = req.body;
    const user = (req as any).user;

    const liveClass = await prisma.liveClass.findUnique({
      where: { id }
    });

    if (!liveClass) {
      return res.status(404).json({ error: "Live class not found" });
    }

    if (liveClass.instructorId !== user.userId && user.role !== "admin") {
      return res.status(403).json({ error: "Only instructor can end" });
    }

    // Mark all participants as left
    await prisma.liveClassParticipant.updateMany({
      where: { liveClassId: id, leftAt: null },
      data: { leftAt: new Date() }
    });

    const updated = await prisma.liveClass.update({
      where: { id },
      data: {
        status: "ended",
        endedAt: new Date(),
        recordingUrl: recordingUrl || liveClass.recordingUrl
      }
    });

    res.json(updated);
  } catch (error) {
    console.error("Error ending live class:", error);
    res.status(500).json({ error: "Failed to end live class" });
  }
});

// Join live class
router.post("/:id/join", authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const user = (req as any).user;

    const liveClass = await prisma.liveClass.findUnique({
      where: { id },
      include: { _count: { select: { participants: { where: { leftAt: null } } } } }
    });

    if (!liveClass) {
      return res.status(404).json({ error: "Live class not found" });
    }

    if (liveClass.status !== "live") {
      return res.status(400).json({ error: "Live class is not active" });
    }

    // Check participant limit
    if (liveClass._count.participants >= liveClass.maxParticipants) {
      return res.status(400).json({ error: "Room is full" });
    }

    // Check enrollment
    const isInstructor = liveClass.instructorId === user.userId;
    const isEnrolled = await prisma.enrollment.findFirst({
      where: { studentId: user.userId, courseId: liveClass.courseId || "" }
    });

    if (!isInstructor && !isEnrolled && user.role !== "admin") {
      return res.status(403).json({ error: "Not authorized" });
    }

    // Check if already joined
    const existing = await prisma.liveClassParticipant.findFirst({
      where: { liveClassId: id, userId: user.userId, leftAt: null }
    });

    if (existing) {
      return res.json({ roomId: liveClass.roomId, isInstructor, participantId: existing.id });
    }

    const participant = await prisma.liveClassParticipant.create({
      data: {
        liveClassId: id,
        userId: user.userId
      }
    });

    res.json({ roomId: liveClass.roomId, isInstructor, participantId: participant.id });
  } catch (error) {
    console.error("Error joining live class:", error);
    res.status(500).json({ error: "Failed to join live class" });
  }
});

// Leave live class
router.post("/:id/leave", authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const user = (req as any).user;

    await prisma.liveClassParticipant.updateMany({
      where: { liveClassId: id, userId: user.userId, leftAt: null },
      data: { leftAt: new Date() }
    });

    res.json({ success: true });
  } catch (error) {
    console.error("Error leaving live class:", error);
    res.status(500).json({ error: "Failed to leave live class" });
  }
});

// Update participant media status
router.patch("/:id/media", authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { isAudioOn, isVideoOn, isScreenSharing } = req.body;
    const user = (req as any).user;

    await prisma.liveClassParticipant.updateMany({
      where: { liveClassId: id, userId: user.userId, leftAt: null },
      data: {
        isAudioOn: isAudioOn !== undefined ? isAudioOn : undefined,
        isVideoOn: isVideoOn !== undefined ? isVideoOn : undefined,
        isScreenSharing: isScreenSharing !== undefined ? isScreenSharing : undefined
      }
    });

    res.json({ success: true });
  } catch (error) {
    console.error("Error updating media status:", error);
    res.status(500).json({ error: "Failed to update media status" });
  }
});

// Get chat messages
router.get("/:id/chat", authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { limit = 50, before } = req.query;
    const user = (req as any).user;

    const liveClass = await prisma.liveClass.findUnique({
      where: { id },
      select: { allowChat: true, courseId: true, instructorId: true }
    });

    if (!liveClass) {
      return res.status(404).json({ error: "Live class not found" });
    }

    // Check access
    const isInstructor = liveClass.instructorId === user.userId;
    const isEnrolled = await prisma.enrollment.findFirst({
      where: { studentId: user.userId, courseId: liveClass.courseId || "" }
    });

    if (!isInstructor && !isEnrolled && user.role !== "admin") {
      return res.status(403).json({ error: "Not authorized" });
    }

    if (!liveClass.allowChat && !isInstructor) {
      return res.status(403).json({ error: "Chat is disabled" });
    }

    const chats = await prisma.liveClassChat.findMany({
      where: {
        liveClassId: id,
        ...(before && { createdAt: { lt: new Date(before as string) } })
      },
      include: {
        sender: {
          select: { id: true, name: true, avatarUrl: true }
        }
      },
      orderBy: { createdAt: "desc" },
      take: parseInt(limit as string)
    });

    res.json(chats.reverse());
  } catch (error) {
    console.error("Error fetching chat:", error);
    res.status(500).json({ error: "Failed to fetch chat" });
  }
});

// Send chat message
router.post("/:id/chat",
  authenticate,
  [body("message").trim().isLength({ min: 1, max: 1000 })],
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { id } = req.params;
      const { message, messageType } = req.body;
      const user = (req as any).user;

      const liveClass = await prisma.liveClass.findUnique({
        where: { id },
        select: { allowChat: true, courseId: true, instructorId: true, status: true }
      });

      if (!liveClass) {
        return res.status(404).json({ error: "Live class not found" });
      }

      if (liveClass.status !== "live") {
        return res.status(400).json({ error: "Live class is not active" });
      }

      const isInstructor = liveClass.instructorId === user.userId;

      if (!liveClass.allowChat && !isInstructor) {
        return res.status(403).json({ error: "Chat is disabled" });
      }

      const chat = await prisma.liveClassChat.create({
        data: {
          liveClassId: id,
          senderId: user.userId,
          message,
          messageType: messageType || "text"
        },
        include: {
          sender: {
            select: { id: true, name: true, avatarUrl: true }
          }
        }
      });

      res.status(201).json(chat);
    } catch (error) {
      console.error("Error sending chat:", error);
      res.status(500).json({ error: "Failed to send message" });
    }
  }
);

// Update live class settings (instructor only)
router.patch("/:id",
  authenticate,
  [
    param("id").isUUID(),
    body("title").optional().trim().isLength({ min: 1, max: 200 }),
    body("allowChat").optional().isBoolean(),
  ],
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { id } = req.params;
      const user = (req as any).user;
      const { title, description, allowChat, maxParticipants } = req.body;

      const liveClass = await prisma.liveClass.findUnique({
        where: { id }
      });

      if (!liveClass) {
        return res.status(404).json({ error: "Live class not found" });
      }

      if (liveClass.instructorId !== user.userId && user.role !== "admin") {
        return res.status(403).json({ error: "Not authorized" });
      }

      const updated = await prisma.liveClass.update({
        where: { id },
        data: {
          title: title || undefined,
          description: description !== undefined ? description : undefined,
          allowChat: allowChat !== undefined ? allowChat : undefined,
          maxParticipants: maxParticipants || undefined
        }
      });

      res.json(updated);
    } catch (error) {
      console.error("Error updating live class:", error);
      res.status(500).json({ error: "Failed to update live class" });
    }
  }
);

// Delete live class
router.delete("/:id", authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const user = (req as any).user;

    const liveClass = await prisma.liveClass.findUnique({
      where: { id }
    });

    if (!liveClass) {
      return res.status(404).json({ error: "Live class not found" });
    }

    if (liveClass.instructorId !== user.userId && user.role !== "admin") {
      return res.status(403).json({ error: "Not authorized" });
    }

    await prisma.liveClass.update({
      where: { id },
      data: { status: "cancelled" }
    });

    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting live class:", error);
    res.status(500).json({ error: "Failed to delete live class" });
  }
});

// Notify students about scheduled live class
router.post("/:id/notify", authenticate, requireRole(["instructor", "admin"]), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { title, courseId, scheduledAt } = req.body;
    const user = (req as any).user;

    // Get live class details
    const liveClass = await prisma.liveClass.findUnique({
      where: { id },
      include: { course: { select: { title: true } } }
    });

    if (!liveClass) {
      return res.status(404).json({ error: "Live class not found" });
    }

    if (liveClass.instructorId !== user.userId && user.role !== "admin") {
      return res.status(403).json({ error: "Only instructor can notify" });
    }

    // Get enrolled students
    const enrollments = await prisma.enrollment.findMany({
      where: { 
        courseId: courseId,
        status: "active"
      },
      include: {
        student: {
          select: { id: true, name: true, email: true }
        }
      }
    });

    const students = enrollments.map(e => e.student);

    // Log notification (in production, send actual emails)
    console.log(`\n📧 LIVE CLASS NOTIFICATION`);
    console.log("=".repeat(60));
    console.log(`Class: ${title}`);
    console.log(`Course: ${liveClass.course?.title || "N/A"}`);
    console.log(`Scheduled: ${scheduledAt ? new Date(scheduledAt).toLocaleString() : "Now"}`);
    console.log(`Instructor: ${user.name}`);
    console.log(`Students to notify: ${students.length}`);
    console.log("-".repeat(60));
    
    students.forEach(student => {
      console.log(`  → ${student.name} (${student.email})`);
    });
    
    console.log("=".repeat(60) + "\n");

    // Create in-app notifications for students
    // In production, also send emails here

    res.json({ 
      notified: students.length,
      students: students.map(s => ({ id: s.id, name: s.name, email: s.email }))
    });
  } catch (error) {
    console.error("Error notifying students:", error);
    res.status(500).json({ error: "Failed to notify students" });
  }
});

export default router;  
