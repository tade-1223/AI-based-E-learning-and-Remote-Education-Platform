import { Router, Request, Response } from 'express';
import { prisma } from '../index';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

// Default AI configuration
const defaultAIConfig = {
  responseStyle: 'educational',
  enableQuizzes: true,
  enableCodeHelp: true,
  maxResponseLength: 'medium',
  enableForStudents: true,
  enableForInstructors: true,
};

// Get AI configuration (public - for checking access)
router.get('/ai-config', async (req: Request, res: Response) => {
  try {
    const setting = await prisma.systemSettings.findUnique({
      where: { key: 'ai_config' },
    });
    
    if (setting) {
      return res.json({ config: setting.value });
    }
    
    // Return default config if not set
    res.json({ config: defaultAIConfig });
  } catch (error) {
    console.error('Get AI config error:', error);
    res.status(500).json({ error: 'Failed to get AI configuration' });
  }
});

// Check if user can access AI Tutor
router.get('/ai-access', authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  
  try {
    const setting = await prisma.systemSettings.findUnique({
      where: { key: 'ai_config' },
    });
    
    const config = setting?.value as typeof defaultAIConfig || defaultAIConfig;
    const userRole = authReq.user.role;
    
    let canAccess = false;
    
    if (userRole === 'admin') {
      canAccess = true; // Admins always have access
    } else if (userRole === 'student') {
      canAccess = config.enableForStudents !== false;
    } else if (userRole === 'instructor') {
      canAccess = config.enableForInstructors !== false;
    }
    
    res.json({
      canAccess,
      role: userRole,
      config: {
        enableForStudents: config.enableForStudents,
        enableForInstructors: config.enableForInstructors,
      },
    });
  } catch (error) {
    console.error('Check AI access error:', error);
    res.status(500).json({ error: 'Failed to check AI access' });
  }
});

// Update AI configuration (admin only)
router.post('/ai-config', authenticate, requireRole(['admin']), async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  
  try {
    const config = req.body;
    
    const setting = await prisma.systemSettings.upsert({
      where: { key: 'ai_config' },
      update: {
        value: config,
        updatedBy: authReq.user.userId,
      },
      create: {
        key: 'ai_config',
        value: config,
        description: 'AI Tutor configuration including role-based access',
        updatedBy: authReq.user.userId,
      },
    });
    
    res.json({
      message: 'AI configuration saved successfully',
      config: setting.value,
    });
  } catch (error) {
    console.error('Save AI config error:', error);
    res.status(500).json({ error: 'Failed to save AI configuration' });
  }
});

// Get system settings (admin only)
router.get('/', authenticate, requireRole(['admin']), async (req: Request, res: Response) => {
  try {
    const settings = await prisma.systemSettings.findMany({
      orderBy: { key: 'asc' },
    });
    
    res.json({ settings });
  } catch (error) {
    console.error('Get settings error:', error);
    res.status(500).json({ error: 'Failed to get settings' });
  }
});

export default router;
