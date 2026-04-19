import express, { Router, Request, Response } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { prisma } from '../index';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

const router = Router();

// Configure multer for image uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads/thumbnails';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'thumbnail-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Get all courses (with filtering)
router.get('/', async (req, res) => {
  const { category, difficulty, search, published = 'true' } = req.query;
  
  try {
    const courses = await prisma.course.findMany({
      where: {
        ...(published === 'true' && { published: true }),
        ...(category && { category: category as string }),
        ...(difficulty && { difficulty: difficulty as any }),
        ...(search && {
          OR: [
            { title: { contains: search as string, mode: 'insensitive' } },
            { description: { contains: search as string, mode: 'insensitive' } },
          ],
        }),
      },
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
            orderIndex: true,
          },
          orderBy: { orderIndex: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(courses);
  } catch (error) {
    console.error('Get courses error:', error);
    res.status(500).json({ error: 'Failed to fetch courses' });
  }
});

// Get course by ID
router.get('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const course = await prisma.course.findUnique({
      where: { id },
      include: {
        instructor: {
          select: {
            id: true,
            name: true,
            bio: true,
            avatarUrl: true,
          },
        },
        modules: {
          include: {
            lessons: {
              orderBy: { orderIndex: 'asc' },
              select: {
                id: true,
                title: true,
                contentType: true,
                duration: true,
                orderIndex: true,
              },
            },
          },
          orderBy: { orderIndex: 'asc' },
        },
        quizzes: {
          select: {
            id: true,
            title: true,
            description: true,
            maxAttempts: true,
            timeLimit: true,
          },
        },
      },
    });

    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }

    res.json(course);
  } catch (error) {
    console.error('Get course error:', error);
    res.status(500).json({ error: 'Failed to fetch course' });
  }
});

// Create course (instructor only)
router.post('/', authenticate, requireRole(['instructor', 'admin']), [
  body('title').trim().isLength({ min: 3 }),
  body('description').optional().trim(),
  body('category').trim().notEmpty(),
  body('difficulty').isIn(['beginner', 'intermediate', 'advanced']),
  body('price').isDecimal().optional(),
], async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const authReq = req as AuthenticatedRequest;
  const { title, description, category, difficulty, price, thumbnailUrl } = req.body;

  try {
    const course = await prisma.course.create({
      data: {
        title,
        description,
        category,
        difficulty,
        price: price ? parseFloat(price) : 0,
        thumbnailUrl,
        instructorId: authReq.user.userId,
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
    });

    res.status(201).json(course);
  } catch (error) {
    console.error('Create course error:', error);
    res.status(500).json({ error: 'Failed to create course' });
  }
});

// Update course
router.put('/:id', authenticate, requireRole(['instructor', 'admin']), [
  param('id').isUUID(),
  body('title').optional().trim().isLength({ min: 3 }),
  body('published').optional().isBoolean(),
], async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const authReq = req as AuthenticatedRequest;

  try {
    const existingCourse = await prisma.course.findUnique({ where: { id } });
    
    if (!existingCourse) {
      return res.status(404).json({ error: 'Course not found' });
    }

    // Only instructor who owns the course or admin can update
    if (existingCourse.instructorId !== authReq.user.userId && authReq.user.role !== 'admin') {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    const course = await prisma.course.update({
      where: { id },
      data: req.body,
      include: {
        instructor: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
          },
        },
      },
    });

    res.json(course);
  } catch (error) {
    console.error('Update course error:', error);
    res.status(500).json({ error: 'Failed to update course' });
  }
});

// Delete course
router.delete('/:id', authenticate, requireRole(['instructor', 'admin']), async (req, res) => {
  const { id } = req.params;
  const authReq = req as AuthenticatedRequest;

  try {
    const existingCourse = await prisma.course.findUnique({ where: { id } });
    
    if (!existingCourse) {
      return res.status(404).json({ error: 'Course not found' });
    }

    if (existingCourse.instructorId !== authReq.user.userId && authReq.user.role !== 'admin') {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    await prisma.course.delete({ where: { id } });
    res.json({ message: 'Course deleted successfully' });
  } catch (error) {
    console.error('Delete course error:', error);
    res.status(500).json({ error: 'Failed to delete course' });
  }
});

// Add module to course
router.post('/:id/modules', authenticate, requireRole(['instructor', 'admin']), [
  param('id').isUUID(),
  body('title').trim().isLength({ min: 2 }),
], async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const { title, description } = req.body;
  const authReq = req as AuthenticatedRequest;

  try {
    const course = await prisma.course.findUnique({ where: { id } });
    
    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }

    if (course.instructorId !== authReq.user.userId && authReq.user.role !== 'admin') {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    const moduleCount = await prisma.module.count({ where: { courseId: id } });

    const newModule = await prisma.module.create({
      data: {
        title,
        description,
        courseId: id,
        orderIndex: moduleCount,
      },
    });

    res.status(201).json(newModule);
  } catch (error) {
    console.error('Create module error:', error);
    res.status(500).json({ error: 'Failed to create module' });
  }
});

// Get instructor's courses
router.get('/instructor', authenticate, requireRole(['instructor', 'admin']), async (req: Request, res: Response) => {
  try {
    const authReq = req as AuthenticatedRequest;
    const courses = await prisma.course.findMany({
      where: { instructorId: authReq.user.userId },
      include: {
        instructor: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            enrollments: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(courses);
  } catch (error) {
    console.error('Fetch instructor courses error:', error);
    res.status(500).json({ error: 'Failed to fetch courses' });
  }
});

// Upload course thumbnail
router.post('/:id/thumbnail', 
  authenticate, 
  requireRole(['instructor', 'admin']),
  upload.single('thumbnail'),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const authReq = req as AuthenticatedRequest & { file?: Express.Multer.File };
      const user = authReq.user;

      // Check course exists and user owns it
      const course = await prisma.course.findUnique({
        where: { id }
      });

      if (!course) {
        return res.status(404).json({ error: 'Course not found' });
      }

      if (course.instructorId !== user.userId && user.role !== 'admin') {
        return res.status(403).json({ error: 'Not authorized' });
      }

      if (!authReq.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      // Update course with thumbnail URL
      const thumbnailUrl = `/uploads/thumbnails/${authReq.file.filename}`;
      
      const updated = await prisma.course.update({
        where: { id },
        data: { thumbnailUrl }
      });

      res.json({ 
        message: 'Thumbnail uploaded successfully',
        thumbnailUrl,
        course: updated
      });
    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({ error: 'Failed to upload thumbnail' });
    }
  }
);

// Serve uploaded files statically
router.use('/uploads', express.static('uploads'));

export default router;
