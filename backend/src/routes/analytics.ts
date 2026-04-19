import { Router, Request, Response } from 'express';
import { prisma } from '../index';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

// Get admin analytics
router.get('/admin', authenticate, requireRole(['admin']), async (req: Request, res: Response) => {
  try {
    const [
      totalUsers,
      students,
      instructors,
      admins,
      totalCourses,
      publishedCourses,
      draftCourses,
      totalEnrollments,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: 'student' } }),
      prisma.user.count({ where: { role: 'instructor' } }),
      prisma.user.count({ where: { role: 'admin' } }),
      prisma.course.count(),
      prisma.course.count({ where: { published: true } }),
      prisma.course.count({ where: { published: false } }),
      prisma.enrollment.count(),
    ]);

    res.json({
      totalUsers,
      students,
      instructors,
      admins,
      totalCourses,
      publishedCourses,
      draftCourses,
      totalEnrollments,
    });
  } catch (error) {
    console.error('Admin analytics error:', error);
    res.status(500).json({ error: 'Failed to fetch admin analytics' });
  }
});

// Get dashboard analytics (instructor/admin)
router.get('/dashboard', authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;

  try {
    let stats: any = {};

    if (authReq.user.role === 'admin') {
      // Admin stats
      const [
        totalUsers,
        totalStudents,
        totalInstructors,
        totalCourses,
        totalEnrollments,
        recentEnrollments,
      ] = await Promise.all([
        prisma.user.count(),
        prisma.user.count({ where: { role: 'student' } }),
        prisma.user.count({ where: { role: 'instructor' } }),
        prisma.course.count(),
        prisma.enrollment.count(),
        prisma.enrollment.findMany({
          take: 5,
          orderBy: { createdAt: 'desc' },
          include: {
            student: { select: { id: true, name: true } },
            course: { select: { id: true, title: true } },
          },
        }),
      ]);

      stats = {
        totalUsers,
        totalStudents,
        totalInstructors,
        totalCourses,
        totalEnrollments,
        recentEnrollments,
      };
    } else if (authReq.user.role === 'instructor') {
      // Instructor stats
      const [
        myCourses,
        totalEnrollments,
        courseStats,
        quizAttempts,
      ] = await Promise.all([
        prisma.course.count({
          where: { instructorId: authReq.user.userId },
        }),
        prisma.enrollment.count({
          where: {
            course: {
              instructorId: authReq.user.userId,
            },
          },
        }),
        prisma.course.findMany({
          where: { instructorId: authReq.user.userId },
          select: {
            id: true,
            title: true,
            enrollmentCount: true,
            _count: {
              select: {
                enrollments: true,
                quizzes: true,
              },
            },
          },
        }),
        prisma.quizAttempt.count({
          where: {
            quiz: {
              course: {
                instructorId: authReq.user.userId,
              },
            },
          },
        }),
      ]);

      stats = {
        myCourses,
        totalEnrollments,
        courseStats,
        quizAttempts,
      };
    } else {
      // Student stats
      const [
        myEnrollments,
        completedCourses,
        inProgressCourses,
        totalAttempts,
        averageScore,
      ] = await Promise.all([
        prisma.enrollment.count({
          where: { studentId: authReq.user.userId },
        }),
        prisma.enrollment.count({
          where: {
            studentId: authReq.user.userId,
            status: 'completed',
          },
        }),
        prisma.enrollment.count({
          where: {
            studentId: authReq.user.userId,
            status: 'active',
          },
        }),
        prisma.quizAttempt.count({
          where: { studentId: authReq.user.userId },
        }),
        prisma.quizAttempt.aggregate({
          where: { studentId: authReq.user.userId },
          _avg: { score: true },
        }),
      ]);

      stats = {
        myEnrollments,
        completedCourses,
        inProgressCourses,
        totalAttempts,
        averageScore: averageScore._avg?.score || 0,
      };
    }

    res.json(stats);
  } catch (error) {
    console.error('Dashboard analytics error:', error);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

// Get student progress for a course (instructor view)
router.get('/course/:id/students', authenticate, requireRole(['instructor', 'admin']), async (req: Request, res: Response) => {
  const { id } = req.params;
  const authReq = req as AuthenticatedRequest;

  try {
    // Verify course ownership
    const course = await prisma.course.findUnique({
      where: { id },
    });

    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }

    if (course.instructorId !== authReq.user.userId && authReq.user.role !== 'admin') {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    const enrollments = await prisma.enrollment.findMany({
      where: { courseId: id },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            email: true,
            avatarUrl: true,
          },
        },
      },
    });

    // Get quiz results for each student
    const studentsWithStats = await Promise.all(
      enrollments.map(async (enrollment) => {
        const quizAttempts = await prisma.quizAttempt.findMany({
          where: {
            studentId: enrollment.studentId,
            quiz: { courseId: id },
          },
          select: {
            score: true,
            submittedAt: true,
          },
        });

        const avgScore = quizAttempts.length > 0
          ? quizAttempts.reduce((sum, a) => sum + Number(a.score || 0), 0) / quizAttempts.length
          : 0;

        return {
          ...enrollment,
          quizStats: {
            attempts: quizAttempts.length,
            averageScore: avgScore,
            lastAttempt: quizAttempts[0]?.submittedAt || null,
          },
        };
      })
    );

    res.json(studentsWithStats);
  } catch (error) {
    console.error('Get course students error:', error);
    res.status(500).json({ error: 'Failed to fetch students' });
  }
});

// Get system reports (admin only)
router.get('/reports', authenticate, requireRole(['admin']), async (req: Request, res: Response) => {
  const { startDate, endDate } = req.query;

  try {
    const dateFilter: any = {};
    if (startDate || endDate) {
      dateFilter.createdAt = {
        ...(startDate && { gte: new Date(startDate as string) }),
        ...(endDate && { lte: new Date(endDate as string) }),
      };
    }

    const [
      newUsers,
      newEnrollments,
      newCourses,
      quizAttempts,
    ] = await Promise.all([
      prisma.user.findMany({
        where: dateFilter,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.enrollment.findMany({
        where: dateFilter,
        include: {
          student: { select: { id: true, name: true } },
          course: { select: { id: true, title: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.course.findMany({
        where: dateFilter,
        include: {
          instructor: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.quizAttempt.findMany({
        where: dateFilter,
        include: {
          student: { select: { id: true, name: true } },
          quiz: { select: { id: true, title: true, courseId: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    res.json({
      newUsers,
      newEnrollments,
      newCourses,
      quizAttempts,
    });
  } catch (error) {
    console.error('Get reports error:', error);
    res.status(500).json({ error: 'Failed to generate reports' });
  }
});

export default router;
