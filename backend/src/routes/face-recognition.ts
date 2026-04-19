import { Router, Request, Response } from 'express';
import { prisma } from '../index';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

// Register face profile (for logged-in users)
router.post('/register', authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  
  try {
    const { faceData, imageUrl } = req.body;
    const userId = authReq.user.userId;
    
    if (!faceData) {
      return res.status(400).json({ error: 'Face data required' });
    }
    
    // Create or update face profile
    const faceProfile = await prisma.faceProfile.upsert({
      where: { userId },
      update: {
        faceData,
        imageUrl,
        verified: true,
      },
      create: {
        userId,
        faceData,
        imageUrl,
        verified: true,
      },
    });
    
    res.status(201).json({
      message: 'Face profile registered successfully',
      faceProfile: {
        id: faceProfile.id,
        verified: faceProfile.verified,
        createdAt: faceProfile.createdAt,
      },
    });
  } catch (error) {
    console.error('Face registration error:', error);
    res.status(500).json({ error: 'Failed to register face profile' });
  }
});

// Verify face during exam
router.post('/verify', authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  
  try {
    const { faceData, quizAttemptId } = req.body;
    
    if (!faceData) {
      return res.status(400).json({ error: 'Face data required' });
    }
    
    // Get user's registered face profile
    const faceProfile = await prisma.faceProfile.findUnique({
      where: { userId: authReq.user.userId },
    });
    
    // Simple face matching (in production, use proper face recognition library)
    // This is a placeholder - in real implementation, use face-api.js or similar
    const similarity = compareFaceDescriptors(faceProfile.faceData, faceData);
    const threshold = 0.85; // 85% similarity threshold
    const verified = similarity >= threshold;
    
    // Log verification attempt
    await prisma.proctoringLog.create({
      data: {
        studentId: authReq.user.userId,
        eventType: verified ? 'face_verified' : 'face_mismatch',
        details: {
          quizAttemptId,
          threshold,
          similarity,
          confidence: similarity,
        },
      },
    });
    
    // If quiz attempt provided, update it
    if (quizAttemptId) {
      await prisma.quizAttempt.update({
        where: { id: quizAttemptId },
        data: {
          proctorLogs: {
            faceVerified: verified,
            faceVerifiedAt: new Date(),
            faceConfidence: similarity,
          },
        },
      });
    }
    
    res.json({
      verified,
      similarity,
      threshold,
      message: verified 
        ? 'Face verified successfully' 
        : 'Face verification failed. Please ensure proper lighting and try again.',
    });
  } catch (error) {
    console.error('Face verification error:', error);
    res.status(500).json({ error: 'Failed to verify face' });
  }
});

// Get user's face profile
router.get('/profile', authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  
  try {
    const faceProfile = await prisma.faceProfile.findUnique({
      where: { userId: authReq.user.userId },
    });
    
    if (!faceProfile) {
      return res.status(404).json({ error: 'Face profile not found' });
    }
    
    res.json({
      id: faceProfile.id,
      verified: faceProfile.verified,
      hasFaceData: !!faceProfile.faceData,
      imageUrl: faceProfile.imageUrl,
      createdAt: faceProfile.createdAt,
      updatedAt: faceProfile.updatedAt,
    });
  } catch (error) {
    console.error('Get face profile error:', error);
    res.status(500).json({ error: 'Failed to get face profile' });
  }
});

// Check if user has face profile (for exam eligibility)
router.get('/check', authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  
  try {
    const faceProfile = await prisma.faceProfile.findUnique({
      where: { userId: authReq.user.userId },
    });
    
    res.json({
      hasFaceProfile: !!faceProfile,
      verified: faceProfile?.verified || false,
    });
  } catch (error) {
    console.error('Check face profile error:', error);
    res.status(500).json({ error: 'Failed to check face profile' });
  }
});

// Admin: Get all face profiles
router.get('/all', authenticate, requireRole(['admin']), async (req: Request, res: Response) => {
  try {
    const profiles = await prisma.faceProfile.findMany({
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    
    res.json({ profiles });
  } catch (error) {
    console.error('Get all face profiles error:', error);
    res.status(500).json({ error: 'Failed to get face profiles' });
  }
});

// Simple face descriptor comparison (placeholder)
function compareFaceDescriptors(stored: string, captured: string): number {
  // In production, this should use proper face recognition algorithm
  // For demo, we'll do a simple string similarity
  // Real implementation should use face-api.js with Euclidean distance
  
  try {
    const storedData = JSON.parse(stored);
    const capturedData = JSON.parse(captured);
    
    // Calculate cosine similarity between face descriptors
    if (Array.isArray(storedData) && Array.isArray(capturedData)) {
      return calculateCosineSimilarity(storedData, capturedData);
    }
    
    return 0;
  } catch {
    // If parsing fails, return low similarity
    return 0.3;
  }
}

function calculateCosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0;
  
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  
  if (normA === 0 || normB === 0) return 0;
  
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

export default router;
