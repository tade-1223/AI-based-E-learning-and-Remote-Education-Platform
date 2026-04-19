import { Router, Request, Response } from 'express';
import { body, param, validationResult } from 'express-validator';
import { prisma } from '../index';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

// Get user's enrollments
router.get('/my', authenticate, async (req, res) => {
  const authReq = req as AuthenticatedRequest;

  try {
    const enrollments = await prisma.enrollment.findMany({
      where: { studentId: authReq.user.userId },
      include: {
        course: {
          include: {
            instructor: {
              select: {
                id: true,
                name: true,
                avatarUrl: true,
              },
            },
            modules: {
              select: {
                id: true,
                title: true,
                lessons: {
                  select: {
                    id: true,
                    title: true,
                    contentType: true,
                    duration: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(enrollments);
  } catch (error) {
    console.error('Get enrollments error:', error);
    res.status(500).json({ error: 'Failed to fetch enrollments' });
  }
});

// Enroll in a course
router.post('/', authenticate, requireRole(['student']), [
  body('courseId').isUUID(),
], async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const authReq = req as AuthenticatedRequest;
  const { courseId } = req.body;

  try {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }

    if (!course.published) {
      return res.status(400).json({ error: 'Course is not published' });
    }

    // Check if already enrolled
    const existingEnrollment = await prisma.enrollment.findFirst({
      where: {
        studentId: authReq.user.userId,
        courseId,
      },
    });

    if (existingEnrollment) {
      return res.status(400).json({ error: 'Already enrolled in this course' });
    }

    // Handle paid courses
    if (Number(course.price) > 0) {
      // Check for completed payment
      const payment = await prisma.payment.findFirst({
        where: {
          userId: authReq.user.userId,
          courseId,
          status: 'completed',
          verified: true,
        },
      });

      if (!payment) {
        return res.status(402).json({ error: 'Payment required for this course' });
      }

      const enrollment = await prisma.enrollment.create({
        data: {
          studentId: authReq.user.userId,
          courseId,
        },
        include: {
          course: true,
        },
      });

      await prisma.course.update({
        where: { id: courseId },
        data: { enrollmentCount: { increment: 1 } },
      });

      return res.status(201).json(enrollment);
    } else {
      // Free course - enroll directly
    console.log(`Creating enrollment for student ${authReq.user.userId} in course ${courseId}`);
    const enrollment = await prisma.enrollment.create({
      data: {
        studentId: authReq.user.userId,
        courseId,
      },
      include: {
        course: true,
      },
    });
    console.log(`Enrollment created: ${enrollment.id}`);

    await prisma.course.update({
      where: { id: courseId },
      data: { enrollmentCount: { increment: 1 } },
    });

    return res.status(201).json(enrollment);
  } 
  } catch (error) {
    console.error('Create enrollment error:', error);
    res.status(500).json({ error: 'Failed to enroll' });
  }
});

// Update lesson progress
router.post('/progress', authenticate, requireRole(['student']), [
  body('lessonId').isUUID(),
  body('completed').optional().isBoolean(),
  body('watchTime').optional().isInt(),
], async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const authReq = req as AuthenticatedRequest;
  const { lessonId, completed, watchTime } = req.body;

  try {
    // Get lesson with course info
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        module: {
          include: {
            course: true,
          },
        },
      },
    });

    if (!lesson) {
      return res.status(404).json({ error: 'Lesson not found' });
    }

    // Check enrollment
    const enrollment = await prisma.enrollment.findFirst({
      where: {
        studentId: authReq.user.userId,
        courseId: lesson.module.courseId,
        status: 'active',
      },
    });

    if (!enrollment) {
      return res.status(403).json({ error: 'Not enrolled in this course' });
    }

    // Update or create progress
    const progress = await prisma.learningProgress.upsert({
      where: {
        studentId_lessonId: {
          studentId: authReq.user.userId,
          lessonId,
        },
      },
      update: {
        ...(completed !== undefined && { completed }),
        ...(watchTime && { watchTime: { increment: watchTime } }),
        lastAccessedAt: new Date(),
      },
      create: {
        studentId: authReq.user.userId,
        courseId: lesson.module.courseId,
        lessonId,
        completed: completed || false,
        watchTime: watchTime || 0,
      },
    });

    // Calculate overall course progress
    const totalLessons = await prisma.lesson.count({
      where: {
        module: {
          courseId: lesson.module.courseId,
        },
      },
    });

    const completedLessons = await prisma.learningProgress.count({
      where: {
        studentId: authReq.user.userId,
        courseId: lesson.module.courseId,
        completed: true,
      },
    });

    const courseProgress = (completedLessons / totalLessons) * 100;

    // Update enrollment progress
    await prisma.enrollment.update({
      where: { id: enrollment.id },
      data: {
        progress: courseProgress,
        ...(courseProgress >= 100 && { status: 'completed', completedAt: new Date() }),
      },
    });

    res.json({ progress, courseProgress });
  } catch (error) {
    console.error('Update progress error:', error);
    res.status(500).json({ error: 'Failed to update progress' });
  }
});

// Drop enrollment
router.delete('/:id', authenticate, requireRole(['student']), async (req, res) => {
  const { id } = req.params;
  const authReq = req as AuthenticatedRequest;

  try {
    const enrollment = await prisma.enrollment.findFirst({
      where: {
        id,
        studentId: authReq.user.userId,
      },
    });

    if (!enrollment) {
      return res.status(404).json({ error: 'Enrollment not found' });
    }

    await prisma.enrollment.update({
      where: { id },
      data: { status: 'dropped' },
    });

    await prisma.course.update({
      where: { id: enrollment.courseId },
      data: { enrollmentCount: { decrement: 1 } },
    });

    res.json({ message: 'Enrollment dropped successfully' });
  } catch (error) {
    console.error('Drop enrollment error:', error);
    res.status(500).json({ error: 'Failed to drop enrollment' });
  }
});

export default router;
