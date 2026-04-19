import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { prisma } from '../index';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

interface AIResponse {
  response: string;
  context?: string[];
}

// AI Tutor Chat
router.post('/tutor', authenticate, requireRole(['student', 'instructor', 'admin']), [
  body('message').trim().isLength({ min: 1 }),
  body('courseId').optional().isUUID(),
], async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const authReq = req as AuthenticatedRequest;
  const { message, courseId } = req.body;

  try {
    // Call AI service
    const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';
    
    let context: { module: string; lessons: string[] }[] = [];
    
    // If courseId provided, get course content for context
    if (courseId) {
      const course = await prisma.course.findUnique({
        where: { id: courseId },
        include: {
          modules: {
            include: {
              lessons: {
                select: {
                  title: true,
                  contentType: true,
                },
              },
            },
          },
        },
      });

      if (course) {
        context = course.modules.map(m => ({
          module: m.title,
          lessons: m.lessons.map(l => l.title),
        }));
      }
    }

    // Save chat to database
    const chat = await prisma.aITutorChat.create({
      data: {
        studentId: authReq.user.userId,
        courseId,
        message,
      },
    });

    // Call external AI service (placeholder - would integrate with actual FastAPI service)
    try {
      const response = await fetch(`${AI_SERVICE_URL}/tutor`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          context,
          userId: authReq.user.userId,
          courseId,
        }),
      });

      if (response.ok) {
        const aiResponse = await response.json() as AIResponse;
        
        // Update chat with response
        await prisma.aITutorChat.update({
          where: { id: chat.id },
          data: {
            response: aiResponse.response,
            context: aiResponse.context || [],
          },
        });

        return res.json({
          message: chat,
          response: aiResponse.response,
        });
      }
    } catch (aiError) {
      console.log('AI service not available, returning mock response');
    }

    // Generate intelligent mock response based on question type
    const lowerMessage = message.toLowerCase();
    let aiResponse = '';

    // Detect question type and generate appropriate response
    if (lowerMessage.includes('quiz') || lowerMessage.includes('test') || lowerMessage.includes('question')) {
      aiResponse = `📝 **Quiz Helper**: I'd be happy to help you prepare for your quiz! Here are some tips:

1. **Review Key Concepts**: Focus on the main topics covered in your lessons
2. **Practice Problems**: Try solving example problems without looking at solutions
3. **Key Terms**: Make sure you understand important vocabulary
4. **Time Management**: Allocate study time based on topic difficulty

Would you like me to generate a practice quiz for a specific topic? Just ask "generate quiz on [topic]"!`;
    } else if (lowerMessage.includes('explain') || lowerMessage.includes('what is') || lowerMessage.includes('how does')) {
      const topic = message.replace(/explain|what is|how does/i, '').trim();
      aiResponse = `📚 **Explanation of ${topic || 'this topic'}**:

**Definition**: ${topic || 'This concept'} refers to a fundamental principle in computer science and technology.

**Key Points**:
• Core concept that forms the foundation of modern computing
• Essential for understanding advanced topics
• Applied in real-world software development

**Example**: Imagine you're organizing data - ${topic || 'this concept'} helps structure information efficiently.

**Related Topics**: Data structures, Algorithms, Software design

Would you like me to explain a specific aspect in more detail?`;
    } else if (lowerMessage.includes('study') || lowerMessage.includes('learn') || lowerMessage.includes('guide')) {
      aiResponse = `🎯 **Study Guide & Learning Tips**:

**Recommended Approach**:
1. **Understand Fundamentals** - Build a strong foundation first
2. **Hands-on Practice** - Code along with examples
3. **Spaced Repetition** - Review material at increasing intervals
4. **Active Recall** - Test yourself without notes

**Resources**:
• Course videos and tutorials
• Practice exercises
• Discussion forums
• Supplementary reading materials

**Next Steps**: 
• Review the previous lesson
• Try the practice exercises
• Ask me specific questions about difficult concepts

What specific topic would you like to focus on?`;
    } else if (lowerMessage.includes('code') || lowerMessage.includes('program') || lowerMessage.includes('syntax')) {
      aiResponse = `💻 **Coding Assistance**:

Here's a general approach to solve programming problems:

**Step-by-Step Method**:
1. **Understand the Problem** - Break down requirements
2. **Plan Your Approach** - Sketch the algorithm
3. **Write Pseudocode** - Outline the logic
4. **Implement Code** - Write actual code
5. **Test & Debug** - Verify with test cases

**Example Structure**:
\`\`\`
// 1. Define the function
function solveProblem(input) {
  // 2. Process input
  // 3. Apply logic
  // 4. Return result
}
\`\`\`

**Common Pitfalls to Avoid**:
• Syntax errors - Check brackets and semicolons
• Logic errors - Trace through your code
• Edge cases - Test with unusual inputs

What specific coding problem are you working on?`;
    } else {
      // General educational response
      aiResponse = `🤖 **AI Tutor Response**:

Great question! Here's what I can help you with:

**Understanding Your Query**: "${message}"

**Key Insights**:
• This topic is fundamental to your learning journey
• Understanding this will help with more advanced concepts
• Practice is essential for mastery

**Recommended Actions**:
1. Review related course materials
2. Try hands-on exercises
3. Formulate specific questions for deeper understanding
4. Connect this concept with previous lessons

**I can help you with**:
• 📚 Detailed explanations of concepts
• 📝 Quiz generation for practice
• 🎯 Study guides and learning paths
• 💻 Code examples and debugging help
• 🔍 Finding related resources

What would you like to explore further?`;
    }

    await prisma.aITutorChat.update({
      where: { id: chat.id },
      data: {
        response: aiResponse,
        context: context.map(c => JSON.stringify(c)),
      },
    });

    res.json({
      message: chat,
      response: aiResponse,
    });
  } catch (error) {
    console.error('AI tutor error:', error);
    res.status(500).json({ error: 'Failed to process AI tutor request' });
  }
});

// Get chat history
router.get('/chat-history', authenticate, async (req, res) => {
  const authReq = req as AuthenticatedRequest;
  const { courseId, limit = '10' } = req.query;

  try {
    const chats = await prisma.aITutorChat.findMany({
      where: {
        studentId: authReq.user.userId,
        ...(courseId && { courseId: courseId as string }),
      },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit as string),
    });

    res.json(chats);
  } catch (error) {
    console.error('Get chat history error:', error);
    res.status(500).json({ error: 'Failed to fetch chat history' });
  }
});

// Get recommendations
router.get('/recommendations', authenticate, requireRole(['student']), async (req, res) => {
  const authReq = req as AuthenticatedRequest;

  try {
    // Get user's enrolled courses
    const enrollments = await prisma.enrollment.findMany({
      where: { studentId: authReq.user.userId },
      select: { courseId: true },
    });

    const enrolledIds = enrollments.map(e => e.courseId);

    // Get user's categories
    const enrolledCourses = await prisma.course.findMany({
      where: { id: { in: enrolledIds } },
      select: { category: true },
    });

    const categories = [...new Set(enrolledCourses.map(c => c.category))];

    // Recommend similar courses
    const recommendations = await prisma.course.findMany({
      where: {
        id: { notIn: enrolledIds },
        published: true,
        category: { in: categories },
      },
      include: {
        instructor: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
          },
        },
      },
      take: 6,
    });

    res.json(recommendations);
  } catch (error) {
    console.error('Get recommendations error:', error);
    res.status(500).json({ error: 'Failed to get recommendations' });
  }
});

// Proctoring - Log event
router.post('/proctor/log', authenticate, requireRole(['student']), [
  body('eventType').trim().notEmpty(),
], async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const authReq = req as AuthenticatedRequest;
  const { eventType, details } = req.body;

  try {
    const log = await prisma.proctoringLog.create({
      data: {
        studentId: authReq.user.userId,
        eventType,
        details,
      },
    });

    res.status(201).json(log);
  } catch (error) {
    console.error('Proctoring log error:', error);
    res.status(500).json({ error: 'Failed to log proctoring event' });
  }
});

// Get proctoring logs (instructor/admin only)
router.get('/proctor/logs', authenticate, requireRole(['instructor', 'admin']), async (req, res) => {
  const { studentId } = req.query;

  try {
    const logs = await prisma.proctoringLog.findMany({
      where: {
        ...(studentId && { studentId: studentId as string }),
      },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    res.json(logs);
  } catch (error) {
    console.error('Get proctoring logs error:', error);
    res.status(500).json({ error: 'Failed to fetch proctoring logs' });
  }
});

// AI Generate Quiz based on course/topic
router.post('/generate-quiz', authenticate, requireRole(['instructor', 'admin']), [
  body('courseId').isUUID(),
  body('topic').optional().trim(),
  body('numQuestions').optional().isInt({ min: 1, max: 20 }),
], async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const authReq = req as AuthenticatedRequest;
  const { courseId, topic, numQuestions = 5 } = req.body;

  try {
    // Get course info
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      include: {
        modules: {
          include: {
            lessons: true,
          },
        },
      },
    });

    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }

    // Generate quiz questions using AI logic
    const lessonTitles = course.modules.flatMap(m => m.lessons.map(l => l.title));
    const courseContext = `${course.title}: ${course.description}. Topics covered: ${lessonTitles.join(', ')}`;
    const targetTopic = topic || course.title;

    // Generate mock AI questions (in production, this would call an LLM API)
    const generatedQuestions = Array.from({ length: numQuestions }, (_, i) => ({
      question: `Question ${i + 1} about ${targetTopic}: What is the key concept related to ${lessonTitles[i % lessonTitles.length] || targetTopic}?`,
      type: 'multiple_choice' as const,
      options: [
        `Option A: Core principle of ${targetTopic}`,
        `Option B: Related concept`,
        `Option C: Incorrect option`,
        `Option D: Another distractor`,
      ],
      correctAnswer: '0',
      points: 10,
    }));

    // Create the quiz in database
    const quiz = await prisma.quiz.create({
      data: {
        title: `AI Generated Quiz: ${targetTopic}`,
        description: `Auto-generated quiz covering ${targetTopic}`,
        courseId,
        timeLimit: numQuestions * 2,
        passingScore: 70,
        questions: {
          create: generatedQuestions,
        },
      },
      include: {
        questions: true,
      },
    });

    res.status(201).json({
      message: 'Quiz generated successfully',
      quiz,
      generatedBy: 'AI Tutor',
    });
  } catch (error) {
    console.error('Generate quiz error:', error);
    res.status(500).json({ error: 'Failed to generate quiz' });
  }
});

// AI Generate Study Guide
router.post('/study-guide', authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const { courseId, topic } = req.body;

  try {
    let context = '';
    
    if (courseId) {
      const course = await prisma.course.findUnique({
        where: { id: courseId },
        include: {
          modules: {
            include: { lessons: true },
          },
        },
      });
      if (course) {
        context = `Course: ${course.title}\nDescription: ${course.description}\nModules: ${course.modules.map(m => m.title).join(', ')}`;
      }
    }

    // Generate study guide content (mock AI response)
    const studyGuide = {
      topic: topic || 'General Study Guide',
      overview: `This guide covers key concepts and learning objectives for ${topic || 'your course'}.`,
      keyPoints: [
        'Understand the fundamental principles and core concepts',
        'Practice with hands-on exercises and examples',
        'Review related materials and additional resources',
        'Test your knowledge with practice questions',
      ],
      recommendedResources: [
        'Course video lectures and tutorials',
        'Supplementary reading materials',
        'Practice exercises and quizzes',
        'Discussion forums and study groups',
      ],
      studyTips: [
        'Break down complex topics into smaller sections',
        'Take notes while reviewing materials',
        'Use flashcards for key terms and definitions',
        'Teach concepts to others to reinforce learning',
      ],
    };

    res.json(studyGuide);
  } catch (error) {
    console.error('Study guide error:', error);
    res.status(500).json({ error: 'Failed to generate study guide' });
  }
});

export default router;
