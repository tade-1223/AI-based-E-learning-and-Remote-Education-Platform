import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { prisma } from '../index';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

// Initialize payment for a course
router.post('/initiate', authenticate, requireRole(['student']), [
  body('courseId').isUUID(),
  body('method').isIn(['telebirr', 'cbe']),
  body('phoneNumber').optional().trim(),
  body('accountNumber').optional().trim(),
], async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const authReq = req as AuthenticatedRequest;
  const { courseId, method, phoneNumber, accountNumber } = req.body;

  try {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }

    if (Number(course.price) === 0) {
      return res.status(400).json({ error: 'This course is free, no payment needed' });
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

    // Check for existing pending payment
    const existingPayment = await prisma.payment.findFirst({
      where: {
        userId: authReq.user.userId,
        courseId,
        status: { in: ['pending', 'completed'] },
      },
    });

    if (existingPayment?.status === 'completed') {
      return res.status(400).json({ error: 'Payment already completed for this course' });
    }

    // Create payment record (method field temporarily removed - add via migration)
    const payment = await prisma.payment.create({
      data: {
        amount: course.price,
        userId: authReq.user.userId,
        courseId,
        reference: `REF-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      },
    });

    // Mock payment processing - In production, integrate with Telebirr/CBE APIs
    // Telebirr API integration would go here
    // CBE API integration would go here

    res.json({
      message: 'Payment initiated successfully',
      payment: {
        id: payment.id,
        amount: payment.amount,
        method: method,  // Return selected method
        reference: payment.reference,
        status: payment.status,
      },
      instructions: getPaymentInstructions(method, payment.reference || '', course.price),
    });
  } catch (error) {
    console.error('Payment initiation error:', error);
    res.status(500).json({ error: 'Failed to initiate payment' });
  }
});

// Verify payment (mock verification for demo)
router.post('/verify', authenticate, [
  body('paymentId').isUUID(),
  body('transactionId').optional().trim(),
], async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const authReq = req as AuthenticatedRequest;
  const { paymentId, transactionId } = req.body;

  try {
    const payment = await prisma.payment.findFirst({
      where: {
        id: paymentId,
        userId: authReq.user.userId,
      },
      include: {
        course: true,
      },
    });

    if (!payment) {
      return res.status(404).json({ error: 'Payment not found' });
    }

    if (payment.status === 'completed') {
      return res.json({
        message: 'Payment already verified',
        payment: {
          id: payment.id,
          status: payment.status,
          verified: payment.verified,
        },
      });
    }

    // Mock verification - In production, verify with actual Telebirr/CBE API
    // For demo, we'll simulate successful payment after a short delay
    
    // Simulate payment verification
    const updatedPayment = await prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: 'completed',
        verified: true,
        reference: transactionId || payment.reference,
      },
    });

    res.json({
      message: 'Payment verified successfully',
      payment: {
        id: updatedPayment.id,
        status: updatedPayment.status,
        verified: updatedPayment.verified,
      },
    });
  } catch (error) {
    console.error('Payment verification error:', error);
    res.status(500).json({ error: 'Failed to verify payment' });
  }
});

// Get payment status
router.get('/status/:paymentId', authenticate, async (req, res) => {
  const authReq = req as AuthenticatedRequest;
  const { paymentId } = req.params;

  try {
    const payment = await prisma.payment.findFirst({
      where: {
        id: paymentId,
        userId: authReq.user.userId,
      },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            price: true,
          },
        },
      },
    });

    if (!payment) {
      return res.status(404).json({ error: 'Payment not found' });
    }

    res.json({
      payment: {
        id: payment.id,
        amount: payment.amount,
        status: payment.status,
        reference: payment.reference,
        verified: payment.verified,
        course: payment.course,
        createdAt: payment.createdAt,
      },
    });
  } catch (error) {
    console.error('Get payment status error:', error);
    res.status(500).json({ error: 'Failed to get payment status' });
  }
});

// Get user's payment history
router.get('/history', authenticate, async (req, res) => {
  const authReq = req as AuthenticatedRequest;

  try {
    const payments = await prisma.payment.findMany({
      where: {
        userId: authReq.user.userId,
      },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            thumbnailUrl: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(payments);
  } catch (error) {
    console.error('Get payment history error:', error);
    res.status(500).json({ error: 'Failed to fetch payment history' });
  }
});

// Helper function to get payment instructions
function getPaymentInstructions(method: string, reference: string, amount: any) {
  const formattedAmount = typeof amount === 'object' ? (amount as any).toString() : amount;
  
  if (method === 'telebirr') {
    return {
      method: 'Telebirr',
      steps: [
        'Dial *127# on your phone',
        'Select "Pay with Telebirr"',
        'Enter merchant code: EDU123',
        `Enter amount: ${formattedAmount} ETB`,
        `Enter reference: ${reference}`,
        'Confirm payment with your PIN',
      ],
      note: 'After completing payment, click "Verify Payment" below',
      support: 'For help, call Telebirr support: 951',
    };
  } else if (method === 'cbe') {
    return {
      method: 'CBE (Commercial Bank of Ethiopia)',
      steps: [
        'Login to CBE Mobile Banking or Internet Banking',
        'Select "Pay Bills" or "Transfer"',
        'Select "Education" category',
        'Select "E-Learning Platform"',
        `Enter reference number: ${reference}`,
        `Enter amount: ${formattedAmount} ETB`,
        'Confirm the payment',
      ],
      note: 'After completing payment, click "Verify Payment" below',
      support: 'For help, call CBE support: 955',
    };
  }
  return { method, steps: [] };
}

export default router;
