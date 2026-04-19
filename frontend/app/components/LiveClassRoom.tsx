"use client";

import { useEffect, useState, useCallback, useRef } from 'react';
import { useWebRTC } from '../hooks/useWebRTC';

interface Participant {
  id: string;
  userId: string;
  name: string;
  avatarUrl?: string;
  isAudioOn: boolean;
  isVideoOn: boolean;
  isScreenSharing: boolean;
  stream?: MediaStream;
}

interface LiveClassRoomProps {
  roomId: string;
  userId: string;
  userName: string;
  isHost: boolean;
  liveClassId: string;
  title: string;
  onLeave: () => void;
}

export default function LiveClassRoom({
  roomId,
  userId,
  userName,
  isHost,
  liveClassId,
  title,
  onLeave
}: LiveClassRoomProps) {
  const [participants, setParticipants] = useState<Map<string, Participant>>(new Map());
  const [chatMessages, setChatMessages] = useState<Array<{
    id: string;
    senderId: string;
    senderName: string;
    message: string;
    timestamp: Date;
  }>>([]);
  const [newMessage, setNewMessage] = useState('');
  const [showChat, setShowChat] = useState(true);
  const [layout, setLayout] = useState<'grid' | 'spotlight'>('grid');
  const [spotlightParticipant, setSpotlightParticipant] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);

  // Memoize callbacks to prevent infinite loops
  const handleParticipantJoin = useCallback((peerId: string, userInfo: any) => {
    setParticipants(prev => new Map(prev.set(peerId, {
      id: peerId,
      userId: userInfo.userId,
      name: userInfo.name,
      isAudioOn: userInfo.isAudioOn,
      isVideoOn: userInfo.isVideoOn,
      isScreenSharing: userInfo.isScreenSharing
    })));
  }, []);

  const handleParticipantLeave = useCallback((peerId: string) => {
    setParticipants(prev => {
      const next = new Map(prev);
      next.delete(peerId);
      return next;
    });
  }, []);

  const handleError = useCallback((error: Error) => {
    console.error('WebRTC Error:', error);
    alert('Connection error: ' + error.message);
  }, []);

  const {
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
    disconnect
  } = useWebRTC({
    roomId,
    userId,
    userName,
    isHost,
    onParticipantJoin: handleParticipantJoin,
    onParticipantLeave: handleParticipantLeave,
    onError: handleError
  });

  // Initialize and connect
  useEffect(() => {
    const init = async () => {
      try {
        await initLocalStream(true, true);
        await connect();
      } catch (error) {
        console.error('Failed to initialize:', error);
      }
    };
    
    init();
    
    return () => {
      disconnect();
    };
  }, [initLocalStream, connect, disconnect]);

  // Update participants when peers change
  useEffect(() => {
    setParticipants(prev => {
      const next = new Map(prev);
      peers.forEach((peer, peerId) => {
        const existing = next.get(peerId);
        if (existing) {
          next.set(peerId, {
            ...existing,
            stream: peer.stream,
            isAudioOn: peer.isAudioOn,
            isVideoOn: peer.isVideoOn,
            isScreenSharing: peer.isScreenSharing
          });
        }
      });
      return next;
    });
  }, [peers]);

  // Poll for chat messages
  useEffect(() => {
    const pollChat = async () => {
      try {
        const response = await fetch(`/api/live-classes/${liveClassId}/chat?limit=50`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        });
        
        if (response.ok) {
          const messages = await response.json();
          setChatMessages(messages.map((m: any) => ({
            id: m.id,
            senderId: m.sender.id,
            senderName: m.sender.name,
            message: m.message,
            timestamp: new Date(m.createdAt)
          })));
        }
      } catch (error) {
        console.error('Failed to fetch chat:', error);
      }
    };

    const interval = setInterval(pollChat, 3000);
    pollChat(); // Initial fetch
    
    return () => clearInterval(interval);
  }, [liveClassId]);

  // Scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // Send chat message
  const sendMessage = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;
    
    try {
      const response = await fetch(`/api/live-classes/${liveClassId}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ message: newMessage })
      });
      
      if (response.ok) {
        setNewMessage('');
        chatInputRef.current?.focus();
      }
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  }, [newMessage, liveClassId]);

  // Handle screen share toggle
  const toggleScreenShare = async () => {
    if (isScreenSharing) {
      await stopScreenShare();
    } else {
      await startScreenShare();
    }
  };

  // Handle leave
  const handleLeave = async () => {
    await fetch(`/api/live-classes/${liveClassId}/leave`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      }
    });
    await disconnect();
    onLeave();
  };

  // End class (host only)
  const handleEndClass = async () => {
    if (!confirm('Are you sure you want to end this class for everyone?')) return;
    
    try {
      await fetch(`/api/live-classes/${liveClassId}/end`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      await disconnect();
      onLeave();
    } catch (error) {
      console.error('Failed to end class:', error);
    }
  };

  const participantArray = Array.from(participants.values());
  const totalParticipants = participantArray.length + 1; // +1 for local user

  return (
    <div className="flex h-screen bg-gray-900 text-white overflow-hidden">
      {/* Main Video Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-gray-800 border-b border-gray-700">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
            <div>
              <h1 className="font-semibold text-lg">{title}</h1>
              <p className="text-sm text-gray-400">
                {connectionState === 'connected' ? 'Live' : 'Connecting...'} • {totalParticipants} participants
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLayout(layout === 'grid' ? 'spotlight' : 'grid')}
              className="p-2 rounded-lg bg-gray-700 hover:bg-gray-600 transition"
              title={layout === 'grid' ? 'Spotlight View' : 'Grid View'}
            >
              {layout === 'grid' ? '🔲' : '👤'}
            </button>
            <button
              onClick={() => setShowChat(!showChat)}
              className="p-2 rounded-lg bg-gray-700 hover:bg-gray-600 transition"
            >
              💬
            </button>
          </div>
        </div>

        {/* Video Grid */}
        <div className="flex-1 p-4 overflow-auto">
          {layout === 'grid' ? (
            <div className={`grid gap-4 ${
              totalParticipants === 1 ? 'grid-cols-1' :
              totalParticipants === 2 ? 'grid-cols-2' :
              totalParticipants <= 4 ? 'grid-cols-2' :
              'grid-cols-3 lg:grid-cols-4'
            }`}>
              {/* Local Video */}
              <div className="relative aspect-video bg-gray-800 rounded-xl overflow-hidden">
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`w-full h-full object-cover ${!isVideoEnabled && 'hidden'}`}
                />
                {!isVideoEnabled && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-20 h-20 rounded-full bg-blue-500 flex items-center justify-center text-2xl">
                      {userName.charAt(0).toUpperCase()}
                    </div>
                  </div>
                )}
                {isScreenSharing && (
                  <div className="absolute top-2 left-2 px-2 py-1 bg-purple-600 rounded text-xs">
                    📺 Screen Sharing
                  </div>
                )}
                <div className="absolute bottom-2 left-2 flex items-center gap-2">
                  <span className="px-2 py-1 bg-gray-800/80 rounded text-xs">
                    {userName} {isHost && '(Host)'}
                  </span>
                  {!isAudioEnabled && <span className="text-red-500">🔇</span>}
                </div>
              </div>

              {/* Remote Videos */}
              {participantArray.map((participant) => (
                <div 
                  key={participant.id}
                  className="relative aspect-video bg-gray-800 rounded-xl overflow-hidden cursor-pointer"
                  onClick={() => setSpotlightParticipant(participant.id)}
                >
                  {participant.stream ? (
                    <VideoPlayer stream={participant.stream} />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-20 h-20 rounded-full bg-green-500 flex items-center justify-center text-2xl">
                        {participant.name.charAt(0).toUpperCase()}
                      </div>
                    </div>
                  )}
                  {participant.isScreenSharing && (
                    <div className="absolute top-2 left-2 px-2 py-1 bg-purple-600 rounded text-xs">
                      📺 Screen
                    </div>
                  )}
                  <div className="absolute bottom-2 left-2 flex items-center gap-2">
                    <span className="px-2 py-1 bg-gray-800/80 rounded text-xs">
                      {participant.name}
                    </span>
                    {!participant.isAudioOn && <span className="text-red-500">🔇</span>}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            // Spotlight Layout
            <div className="h-full flex flex-col gap-4">
              {/* Main Spotlight */}
              <div className="flex-1 relative bg-gray-800 rounded-xl overflow-hidden">
                {screenStream ? (
                  <VideoPlayer stream={screenStream} />
                ) : spotlightParticipant ? (
                  <VideoPlayer 
                    stream={participants.get(spotlightParticipant)?.stream} 
                  />
                ) : (
                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              
              {/* Thumbnail Strip */}
              <div className="h-24 flex gap-2 overflow-x-auto">
                <div className="relative w-32 h-24 bg-gray-800 rounded-lg overflow-hidden flex-shrink-0">
                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                  />
                </div>
                {participantArray.map((p) => (
                  <div 
                    key={p.id}
                    className="relative w-32 h-24 bg-gray-800 rounded-lg overflow-hidden flex-shrink-0 cursor-pointer"
                    onClick={() => setSpotlightParticipant(p.id)}
                  >
                    {p.stream && <VideoPlayer stream={p.stream} />}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Controls Bar */}
        <div className="flex items-center justify-center gap-4 px-4 py-4 bg-gray-800 border-t border-gray-700">
          <button
            onClick={toggleAudio}
            className={`p-4 rounded-full transition ${
              isAudioEnabled 
                ? 'bg-gray-700 hover:bg-gray-600' 
                : 'bg-red-600 hover:bg-red-700'
            }`}
          >
            {isAudioEnabled ? '🎤' : '🔇'}
          </button>
          
          <button
            onClick={toggleVideo}
            className={`p-4 rounded-full transition ${
              isVideoEnabled 
                ? 'bg-gray-700 hover:bg-gray-600' 
                : 'bg-red-600 hover:bg-red-700'
            }`}
          >
            {isVideoEnabled ? '📹' : '🚫'}
          </button>
          
          <button
            onClick={toggleScreenShare}
            className={`p-4 rounded-full transition ${
              isScreenSharing 
                ? 'bg-purple-600 hover:bg-purple-700' 
                : 'bg-gray-700 hover:bg-gray-600'
            }`}
          >
            🖥️
          </button>
          
          {isHost ? (
            <button
              onClick={handleEndClass}
              className="px-6 py-3 bg-red-600 hover:bg-red-700 rounded-full font-semibold transition"
            >
              End Class
            </button>
          ) : (
            <button
              onClick={handleLeave}
              className="px-6 py-3 bg-red-600 hover:bg-red-700 rounded-full font-semibold transition"
            >
              Leave
            </button>
          )}
        </div>
      </div>

      {/* Chat Sidebar */}
      {showChat && (
        <div className="w-80 bg-gray-800 border-l border-gray-700 flex flex-col">
          <div className="p-4 border-b border-gray-700">
            <h2 className="font-semibold">Chat</h2>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {chatMessages.map((msg) => (
              <div 
                key={msg.id}
                className={`${msg.senderId === userId ? 'ml-auto' : ''}`}
              >
                <div className={`max-w-[85%] ${
                  msg.senderId === userId 
                    ? 'bg-blue-600 ml-auto' 
                    : 'bg-gray-700'
                } rounded-lg p-3`}>
                  <p className="text-xs text-gray-400 mb-1">{msg.senderName}</p>
                  <p className="text-sm">{msg.message}</p>
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>
          
          <form onSubmit={sendMessage} className="p-4 border-t border-gray-700">
            <div className="flex gap-2">
              <input
                ref={chatInputRef}
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 px-3 py-2 bg-gray-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="submit"
                disabled={!newMessage.trim()}
                className="px-4 py-2 bg-blue-600 rounded-lg text-sm font-medium disabled:opacity-50 hover:bg-blue-700 transition"
              >
                Send
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// Video Player Component
function VideoPlayer({ stream }: { stream?: MediaStream }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);
  
  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      className="w-full h-full object-cover"
    />
  );
}
