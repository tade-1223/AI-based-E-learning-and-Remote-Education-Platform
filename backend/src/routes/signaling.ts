import { Router, Request, Response } from "express";
import { authenticate } from "../middleware/auth";

const router = Router();

// In-memory store for signaling messages (use Redis in production)
const signalingStore: Map<string, any[]> = new Map();
const participantRooms: Map<string, Set<string>> = new Map(); // roomId -> Set of userIds

// Join a signaling room
router.post("/join", authenticate, async (req: Request, res: Response) => {
  try {
    const { roomId, userId, userName, isHost } = req.body;
    const user = (req as any).user;

    // Verify the user matches
    if (user.id !== userId) {
      return res.status(403).json({ error: "User ID mismatch" });
    }

    // Initialize room if needed
    if (!signalingStore.has(roomId)) {
      signalingStore.set(roomId, []);
    }
    if (!participantRooms.has(roomId)) {
      participantRooms.set(roomId, new Set());
    }

    // Add participant
    participantRooms.get(roomId)?.add(userId);

    // Notify existing participants about new user
    const joinMessage = {
      type: "user-joined",
      from: userId,
      userInfo: { userId, name: userName, isHost, isAudioOn: true, isVideoOn: true, isScreenSharing: false },
      timestamp: new Date().toISOString()
    };

    signalingStore.get(roomId)?.push(joinMessage);

    // Clean up old messages (keep last 100)
    const messages = signalingStore.get(roomId);
    if (messages && messages.length > 100) {
      signalingStore.set(roomId, messages.slice(-100));
    }

    res.json({ 
      success: true, 
      participants: Array.from(participantRooms.get(roomId) || []),
      message: "Joined room" 
    });
  } catch (error) {
    console.error("Signaling join error:", error);
    res.status(500).json({ error: "Failed to join room" });
  }
});

// Leave a signaling room
router.post("/leave", authenticate, async (req: Request, res: Response) => {
  try {
    const { roomId, userId } = req.body;
    const user = (req as any).user;

    if (user.id !== userId) {
      return res.status(403).json({ error: "User ID mismatch" });
    }

    // Remove participant
    participantRooms.get(roomId)?.delete(userId);

    // Notify others
    const leaveMessage = {
      type: "user-left",
      from: userId,
      timestamp: new Date().toISOString()
    };
    signalingStore.get(roomId)?.push(leaveMessage);

    // Clean up empty room
    if (participantRooms.get(roomId)?.size === 0) {
      signalingStore.delete(roomId);
      participantRooms.delete(roomId);
    }

    res.json({ success: true });
  } catch (error) {
    console.error("Signaling leave error:", error);
    res.status(500).json({ error: "Failed to leave room" });
  }
});

// Send a signaling message
router.post("/message", authenticate, async (req: Request, res: Response) => {
  try {
    const { roomId, type, to, from, sdp, candidate, userInfo } = req.body;
    const user = (req as any).user;

    if (user.id !== from) {
      return res.status(403).json({ error: "User ID mismatch" });
    }

    const message = {
      type,
      from,
      to,
      sdp,
      candidate,
      userInfo,
      timestamp: new Date().toISOString()
    };

    if (!signalingStore.has(roomId)) {
      signalingStore.set(roomId, []);
    }

    signalingStore.get(roomId)?.push(message);

    res.json({ success: true });
  } catch (error) {
    console.error("Signaling message error:", error);
    res.status(500).json({ error: "Failed to send message" });
  }
});

// Poll for messages
router.get("/poll", authenticate, async (req: Request, res: Response) => {
  try {
    const { roomId, userId, since } = req.query;

    if (!roomId || !userId) {
      return res.status(400).json({ error: "Missing roomId or userId" });
    }

    const messages = signalingStore.get(roomId as string) || [];
    
    // Filter messages for this user (messages where to is userId or broadcast)
    const userMessages = messages.filter((msg: any) => {
      // Don't return messages from self
      if (msg.from === userId) return false;
      
      // If message has a specific recipient, only return if it's for this user
      if (msg.to && msg.to !== userId) return false;
      
      // If since parameter provided, filter by timestamp
      if (since) {
        return new Date(msg.timestamp) > new Date(since as string);
      }
      
      return true;
    });

    res.json(userMessages);
  } catch (error) {
    console.error("Signaling poll error:", error);
    res.status(500).json({ error: "Failed to poll messages" });
  }
});

// Get room participants
router.get("/participants/:roomId", authenticate, async (req: Request, res: Response) => {
  try {
    const { roomId } = req.params;
    const participants = Array.from(participantRooms.get(roomId) || []);
    res.json({ participants, count: participants.length });
  } catch (error) {
    console.error("Error getting participants:", error);
    res.status(500).json({ error: "Failed to get participants" });
  }
});

export default router;
