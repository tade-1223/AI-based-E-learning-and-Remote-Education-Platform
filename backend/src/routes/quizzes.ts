import { Router } from 'express';
import { body, param, validationResult } from 'express-validator';
import { prisma } from '../index';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

// Get quiz details (without answers for students)
router.get('/:id', authenticate, async (req, res) => {
  const { id } = req.params;
  const authReq = req as AuthenticatedRequest;

  try {
    const quiz = await prisma.quiz.findUnique({
      where: { id },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            instructorId: true,
          },
        },
        questions: {
          select: {
            id: true,
            type: true,
            question: true,
            options: true,
            points: true,
            orderIndex: true,
            // Don't include correctAnswer for students
            ...(authReq.user.role === 'student' ? {} : { correctAnswer: true }),
          },
          orderBy: { orderIndex: 'asc' },
        },
        _count: {
          select: {
            attempts: {
              where: { studentId: authReq.user.userId }
            }
          }
        }
      },
    });

    if (!quiz) {
      return res.status(404).json({ error: 'Quiz not found' });
    }

    // Check if user is enrolled in the course (for students)
    if (authReq.user.role === 'student') {
      const enrollment = await prisma.enrollment.findFirst({
        where: {
          studentId: authReq.user.userId,
          courseId: quiz.courseId,
          status: 'active',
        },
      });

      if (!enrollment) {
        return res.status(403).json({ error: 'Not enrolled in this course' });
      }
    }

    res.json(quiz);
  } catch (error) {
    console.error('Get quiz error:', error);
    res.status(500).json({ error: 'Failed to fetch quiz' });
  }
});

// Create quiz (instructor only)
router.post('/', authenticate, requireRole(['instructor', 'admin']), [
  body('title').trim().isLength({ min: 3 }),
  body('courseId').isUUID(),
  body('maxAttempts').optional().isInt({ min: 1 }),
  body('passingScore').optional().isDecimal({ min: 0, max: 100 }),
  body('proctored').optional().isBoolean(),
  body('timeLimit').optional().isInt({ min: 1 }),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const authReq = req as AuthenticatedRequest;
  const { title, description, courseId, maxAttempts, passingScore, proctored, timeLimit, randomizeQuestions, showResults } = req.body;

  try {
    // Verify course ownership
    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }

    if (course.instructorId !== authReq.user.userId && authReq.user.role !== 'admin') {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    const quiz = await prisma.quiz.create({
      data: {
        title,
        description,
        courseId,
        maxAttempts: maxAttempts || 1,
        passingScore: passingScore ? parseFloat(passingScore) : 60,
        proctored: proctored || false,
        timeLimit,
        randomizeQuestions: randomizeQuestions || false,
        showResults: showResults !== false,
      },
      include: {
        questions: true,
      },
    });

    res.status(201).json(quiz);
  } catch (error) {
    console.error('Create quiz error:', error);
    res.status(500).json({ error: 'Failed to create quiz' });
  }
});

// Add question to quiz
router.post('/:id/questions', authenticate, requireRole(['instructor', 'admin']), [
  param('id').isUUID(),
  body('type').isIn(['multiple_choice', 'true_false', 'short_answer', 'essay']),
  body('question').trim().isLength({ min: 3 }),
  body('correctAnswer').trim().notEmpty(),
  body('points').optional().isInt({ min: 1 }),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const authReq = req as AuthenticatedRequest;
  const { type, question, options, correctAnswer, points } = req.body;

  try {
    const quiz = await prisma.quiz.findUnique({
      where: { id },
      include: { course: true },
    });

    if (!quiz) {
      return res.status(404).json({ error: 'Quiz not found' });
    }

    if (quiz.course.instructorId !== authReq.user.userId && authReq.user.role !== 'admin') {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    const questionCount = await prisma.question.count({ where: { quizId: id } });

    const newQuestion = await prisma.question.create({
      data: {
        type,
        question,
        options: options || [],
        correctAnswer,
        points: points || 1,
        orderIndex: questionCount,
        quizId: id,
      },
    });

    res.status(201).json(newQuestion);
  } catch (error) {
    console.error('Create question error:', error);
    res.status(500).json({ error: 'Failed to create question' });
  }
});

// Start quiz attempt (for students)
router.post('/:id/start', authenticate, requireRole(['student']), async (req, res) => {
  const { id } = req.params;
  const authReq = req as AuthenticatedRequest;

  try {
    const quiz = await prisma.quiz.findUnique({
      where: { id },
      include: { course: true },
    });

    if (!quiz) {
      return res.status(404).json({ error: 'Quiz not found' });
    }

    // Check enrollment
    const enrollment = await prisma.enrollment.findFirst({
      where: {
        studentId: authReq.user.userId,
        courseId: quiz.courseId,
        status: 'active',
      },
    });

    if (!enrollment) {
      return res.status(403).json({ error: 'Not enrolled in this course' });
    }

    // Check attempt limit
    const attemptCount = await prisma.quizAttempt.count({
      where: {
        studentId: authReq.user.userId,
        quizId: id,
      },
    });

    if (attemptCount >= quiz.maxAttempts) {
      return res.status(403).json({ error: 'Maximum attempts reached' });
    }

    // Check for unfinished attempt
    const unfinishedAttempt = await prisma.quizAttempt.findFirst({
      where: {
        studentId: authReq.user.userId,
        quizId: id,
        submittedAt: null,
      },
    });

    if (unfinishedAttempt) {
      return res.json({ attempt: unfinishedAttempt, quiz });
    }

    // Create new attempt
    const attempt = await prisma.quizAttempt.create({
      data: {
        studentId: authReq.user.userId,
        quizId: id,
      },
    });

    res.status(201).json({ attempt, quiz });
  } catch (error) {
    console.error('Start quiz error:', error);
    res.status(500).json({ error: 'Failed to start quiz' });
  }
});

// Submit quiz attempt
router.post('/:id/submit', authenticate, requireRole(['student']), async (req, res) => {
  const { id } = req.params;
  const authReq = req as AuthenticatedRequest;
  const { answers, proctorLogs } = req.body;

  try {
    const quiz = await prisma.quiz.findUnique({
      where: { id },
      include: { questions: true },
    });

    if (!quiz) {
      return res.status(404).json({ error: 'Quiz not found' });
    }

    // Find active attempt
    const attempt = await prisma.quizAttempt.findFirst({
      where: {
        studentId: authReq.user.userId,
        quizId: id,
        submittedAt: null,
      },
    });

    if (!attempt) {
      return res.status(400).json({ error: 'No active attempt found' });
    }

    // Calculate score
    let totalPoints = 0;
    let earnedPoints = 0;
    const answerRecords = [];

    for (const question of quiz.questions) {
      const answer = answers.find((a: any) => a.questionId === question.id);
      const answerText = answer?.answer || '';
      
      let isCorrect = false;
      let points = 0;

      if (question.type === 'multiple_choice' || question.type === 'true_false') {
        isCorrect = answerText.toLowerCase().trim() === question.correctAnswer.toLowerCase().trim();
        points = isCorrect ? question.points : 0;
      } else {
        // Short answer and essay need manual grading
        isCorrect = null;
        points = 0;
      }

      totalPoints += question.points;
      earnedPoints += points;

      answerRecords.push({
        questionId: question.id,
        attemptId: attempt.id,
        answer: answerText,
        isCorrect,
        points,
      });
    }

    const score = (earnedPoints / totalPoints) * 100;

    // Save answers
    await prisma.answer.createMany({
      data: answerRecords,
    });

    // Update attempt
    const updatedAttempt = await prisma.quizAttempt.update({
      where: { id: attempt.id },
      data: {
        score,
        submittedAt: new Date(),
        proctorLogs: proctorLogs || {},
      },
      include: {
        answers: true,
      },
    });

    res.json({ attempt: updatedAttempt, score });
  } catch (error) {
    console.error('Submit quiz error:', error);
    res.status(500).json({ error: 'Failed to submit quiz' });
  }
});

// Get quiz results
router.get('/:id/results', authenticate, async (req, res) => {
  const { id } = req.params;
  const authReq = req as AuthenticatedRequest;

  try {
    const attempts = await prisma.quizAttempt.findMany({
      where: {
        quizId: id,
        ...(authReq.user.role === 'student' ? { studentId: authReq.user.userId } : {}),
      },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        answers: {
          include: {
            question: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(attempts);
  } catch (error) {
    console.error('Get results error:', error);
    res.status(500).json({ error: 'Failed to fetch results' });
  }
});

export default router;
