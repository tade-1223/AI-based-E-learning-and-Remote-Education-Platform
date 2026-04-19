"use client";

import { useState, useRef, useCallback, useEffect } from 'react';

interface PeerConnection {
  id: string;
  connection: RTCPeerConnection;
  stream?: MediaStream;
  userId: string;
  name: string;
  isAudioOn: boolean;
  isVideoOn: boolean;
  isScreenSharing: boolean;
}

interface UseWebRTCOptions {
  roomId: string;
  userId: string;
  userName: string;
  isHost: boolean;
  onParticipantJoin?: (peerId: string, userInfo: any) => void;
  onParticipantLeave?: (peerId: string) => void;
  onError?: (error: Error) => void;
}

export function useWebRTC({
  roomId,
  userId,
  userName,
  isHost,
  onParticipantJoin,
  onParticipantLeave,
  onError
}: UseWebRTCOptions) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [peers, setPeers] = useState<Map<string, PeerConnection>>(new Map());
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [connectionState, setConnectionState] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const peersRef = useRef<Map<string, PeerConnection>>(new Map());
  const wsRef = useRef<WebSocket | null>(null);
  const pendingCandidatesRef = useRef<Map<string, RTCIceCandidate[]>>(new Map());

  // Initialize media stream
  const initLocalStream = useCallback(async (video = true, audio = true) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: video ? { width: 1280, height: 720 } : false,
        audio: audio ? { echoCancellation: true, noiseSuppression: true } : false
      });
      
      setLocalStream(stream);
      setIsAudioEnabled(audio);
      setIsVideoEnabled(video);
      
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      
      return stream;
    } catch (error) {
      console.error('Error accessing media devices:', error);
      onError?.(error as Error);
      throw error;
    }
  }, [onError]);

  // Toggle audio
  const toggleAudio = useCallback(() => {
    if (localStream) {
      const audioTrack = localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsAudioEnabled(audioTrack.enabled);
      }
    }
  }, [localStream]);

  // Toggle video
  const toggleVideo = useCallback(() => {
    if (localStream) {
      const videoTrack = localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoEnabled(videoTrack.enabled);
      }
    }
  }, [localStream]);

  // Start screen sharing
  const startScreenShare = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true
      });
      
      setScreenStream(stream);
      setIsScreenSharing(true);
      
      // Replace video track in all peer connections
      const videoTrack = stream.getVideoTracks()[0];
      peersRef.current.forEach((peer) => {
        const sender = peer.connection.getSenders().find(
          s => s.track?.kind === 'video'
        );
        if (sender) {
          sender.replaceTrack(videoTrack);
        }
      });
      
      // Handle screen share end
      videoTrack.onended = () => {
        stopScreenShare();
      };
      
      return stream;
    } catch (error) {
      console.error('Error starting screen share:', error);
      onError?.(error as Error);
      throw error;
    }
  }, [onError]);

  // Stop screen sharing
  const stopScreenShare = useCallback(async () => {
    if (screenStream) {
      screenStream.getTracks().forEach(track => track.stop());
      setScreenStream(null);
      setIsScreenSharing(false);
      
      // Restore camera video track
      if (localStream) {
        const videoTrack = localStream.getVideoTracks()[0];
        if (videoTrack) {
          peersRef.current.forEach((peer) => {
            const sender = peer.connection.getSenders().find(
              s => s.track?.kind === 'video'
            );
            if (sender) {
              sender.replaceTrack(videoTrack);
            }
          });
        }
      }
    }
  }, [screenStream, localStream]);

  // Create peer connection
  const createPeerConnection = useCallback((peerId: string, userInfo: any): RTCPeerConnection => {
    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    });

    // Add local stream tracks
    if (localStream) {
      localStream.getTracks().forEach(track => {
        pc.addTrack(track, localStream);
      });
    }

    // Handle ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate && wsRef.current) {
        wsRef.current.send(JSON.stringify({
          type: 'ice-candidate',
          candidate: event.candidate,
          to: peerId,
          from: userId
        }));
      }
    };

    // Handle remote stream
    pc.ontrack = (event) => {
      const [remoteStream] = event.streams;
      
      const peer: PeerConnection = {
        id: peerId,
        connection: pc,
        stream: remoteStream,
        userId: userInfo.userId,
        name: userInfo.name,
        isAudioOn: userInfo.isAudioOn ?? true,
        isVideoOn: userInfo.isVideoOn ?? true,
        isScreenSharing: userInfo.isScreenSharing ?? false
      };
      
      peersRef.current.set(peerId, peer);
      setPeers(new Map(peersRef.current));
      onParticipantJoin?.(peerId, userInfo);
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
        peersRef.current.delete(peerId);
        setPeers(new Map(peersRef.current));
        onParticipantLeave?.(peerId);
      }
    };

    return pc;
  }, [localStream, userId, onParticipantJoin, onParticipantLeave]);

  // Handle signaling messages
  const handleSignalingMessage = useCallback(async (data: any) => {
    const { type, from, to, sdp, candidate, userInfo } = data;
    
    if (to && to !== userId) return;

    try {
      switch (type) {
        case 'user-joined':
          // Create offer for new participant
          if (isHost || userId < from) { // Simple tie-breaker
            const pc = createPeerConnection(from, userInfo);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            
            wsRef.current?.send(JSON.stringify({
              type: 'offer',
              sdp: offer,
              to: from,
              from: userId,
              userInfo: {
                userId,
                name: userName,
                isAudioOn: isAudioEnabled,
                isVideoOn: isVideoEnabled,
                isScreenSharing
              }
            }));
          }
          break;

        case 'offer':
          // Create answer
          const offerPc = createPeerConnection(from, userInfo);
          await offerPc.setRemoteDescription(new RTCSessionDescription(sdp));
          
          // Add pending ICE candidates
          const pendingCandidates = pendingCandidatesRef.current.get(from) || [];
          for (const candidate of pendingCandidates) {
            await offerPc.addIceCandidate(new RTCIceCandidate(candidate));
          }
          pendingCandidatesRef.current.delete(from);
          
          const answer = await offerPc.createAnswer();
          await offerPc.setLocalDescription(answer);
          
          wsRef.current?.send(JSON.stringify({
            type: 'answer',
            sdp: answer,
            to: from,
            from: userId
          }));
          break;

        case 'answer':
          const answerPc = peersRef.current.get(from)?.connection;
          if (answerPc) {
            await answerPc.setRemoteDescription(new RTCSessionDescription(sdp));
            
            // Add pending ICE candidates
            const pending = pendingCandidatesRef.current.get(from) || [];
            for (const cand of pending) {
              await answerPc.addIceCandidate(new RTCIceCandidate(cand));
            }
            pendingCandidatesRef.current.delete(from);
          }
          break;

        case 'ice-candidate':
          const candidatePc = peersRef.current.get(from)?.connection;
          if (candidatePc && candidatePc.remoteDescription) {
            await candidatePc.addIceCandidate(new RTCIceCandidate(candidate));
          } else {
            // Store for later
            if (!pendingCandidatesRef.current.has(from)) {
              pendingCandidatesRef.current.set(from, []);
            }
            pendingCandidatesRef.current.get(from)?.push(candidate);
          }
          break;

        case 'user-left':
          const leftPeer = peersRef.current.get(from);
          if (leftPeer) {
            leftPeer.connection.close();
            peersRef.current.delete(from);
            setPeers(new Map(peersRef.current));
            onParticipantLeave?.(from);
          }
          break;

        case 'media-state-change':
          const peer = peersRef.current.get(from);
          if (peer) {
            peer.isAudioOn = userInfo.isAudioOn;
            peer.isVideoOn = userInfo.isVideoOn;
            peer.isScreenSharing = userInfo.isScreenSharing;
            setPeers(new Map(peersRef.current));
          }
          break;
      }
    } catch (error) {
      console.error('Signaling error:', error);
    }
  }, [createPeerConnection, isHost, userId, userName, isAudioEnabled, isVideoEnabled, isScreenSharing, onParticipantLeave]);

  // Connect to signaling server
  const connect = useCallback(async () => {
    try {
      // For MVP, we'll use polling-based signaling via HTTP
      // In production, use WebSocket server
      setConnectionState('connected');
      
      // Join room
      const response = await fetch(`/api/signaling/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId,
          userId,
          userName,
          isHost
        })
      });
      
      if (!response.ok) throw new Error('Failed to join room');
      
      // Start polling for signaling messages
      startPolling();
      
    } catch (error) {
      console.error('Connection error:', error);
      setConnectionState('disconnected');
      onError?.(error as Error);
    }
  }, [roomId, userId, userName, isHost, onError]);

  // Polling for signaling messages (fallback for MVP)
  const startPolling = useCallback(() => {
    const poll = async () => {
      try {
        const response = await fetch(`/api/signaling/poll?roomId=${roomId}&userId=${userId}`);
        if (response.ok) {
          const messages = await response.json();
          for (const msg of messages) {
            await handleSignalingMessage(msg);
          }
        }
      } catch (error) {
        console.error('Polling error:', error);
      }
      
      // Continue polling if connected
      if (connectionState === 'connected') {
        setTimeout(poll, 2000);
      }
    };
    
    poll();
  }, [roomId, userId, connectionState, handleSignalingMessage]);

  // Send signaling message
  const sendSignalingMessage = useCallback(async (message: any) => {
    try {
      await fetch('/api/signaling/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId,
          ...message
        })
      });
    } catch (error) {
      console.error('Failed to send signaling message:', error);
    }
  }, [roomId]);

  // Broadcast media state change
  useEffect(() => {
    if (connectionState === 'connected') {
      sendSignalingMessage({
        type: 'media-state-change',
        userInfo: {
          userId,
          isAudioOn: isAudioEnabled,
          isVideoOn: isVideoEnabled,
          isScreenSharing
        }
      });
    }
  }, [isAudioEnabled, isVideoEnabled, isScreenSharing, connectionState, userId, sendSignalingMessage]);

  // Disconnect
  const disconnect = useCallback(async () => {
    // Close all peer connections
    peersRef.current.forEach((peer) => {
      peer.connection.close();
    });
    peersRef.current.clear();
    setPeers(new Map());
    
    // Stop local stream
    if (localStream) {
      localStream.getTracks().forEach(track => track.stop());
      setLocalStream(null);
    }
    
    // Stop screen share
    if (screenStream) {
      screenStream.getTracks().forEach(track => track.stop());
      setScreenStream(null);
    }
    
    // Close WebSocket
    wsRef.current?.close();
    wsRef.current = null;
    
    setConnectionState('disconnected');
    
    // Notify server
    await fetch('/api/signaling/leave', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomId, userId })
    });
  }, [localStream, screenStream, roomId, userId]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    localStream,
    screenStream,
    peers,
    localVideoRef,
    isAudioEnabled,
    isVideoEnabled,
    isScreenSharing,
    connectionState,
    initLocalStream,
    toggleAudio,
    toggleVideo,
    startScreenShare,
    stopScreenShare,
    connect,
    disconnect,
    sendSignalingMessage
  };
}
