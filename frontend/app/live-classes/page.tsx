"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../context/AuthContext";
import Navbar from "../components/Navbar";
import LiveClassRoom from "../components/LiveClassRoom";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

interface LiveClass {
  id: string;
  title: string;
  description: string | null;
  roomId: string;
  status: "scheduled" | "live" | "ended" | "cancelled";
  scheduledAt: string | null;
  startedAt: string | null;
  maxParticipants: number;
  allowChat: boolean;
  recordingUrl: string | null;
  _count: { participants: number };
  instructor: { id: string; name: string; avatarUrl: string | null };
  course: { id: string; title: string; thumbnailUrl: string | null } | null;
}

export default function StudentLiveClassesPage() {
  const { user, token, loading } = useAuth();
  const router = useRouter();
  const [liveClasses, setLiveClasses] = useState<LiveClass[]>([]);
  const [activeLiveClass, setActiveLiveClass] = useState<LiveClass | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "live" | "scheduled" | "ended">("all");

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
    if (!loading && user && user.role !== "student") {
      router.push("/dashboard");
    }
  }, [user, loading, router]);

  useEffect(() => {
    if (token && user?.role === "student") {
      fetchLiveClasses();
    }
  }, [token, user]);

  const fetchLiveClasses = async () => {
    try {
      const response = await fetch(`${API_URL}/api/live-classes`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setLiveClasses(data);
      }
    } catch (error) {
      console.error("Failed to fetch live classes:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const joinLiveClass = async (liveClass: LiveClass) => {
    try {
      const response = await fetch(`${API_URL}/api/live-classes/${liveClass.id}/join`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.ok) {
        setActiveLiveClass(liveClass);
      } else {
        const error = await response.json();
        alert(error.error || "Failed to join live class");
      }
    } catch (error) {
      console.error("Failed to join live class:", error);
      alert("Connection error");
    }
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "Not scheduled";
    return new Date(dateStr).toLocaleString();
  };

  const formatTimeAgo = (dateStr: string | null) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    const now = new Date();
    const diff = date.getTime() - now.getTime();
    
    if (diff < 0) return "Started";
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 0) return `Starts in ${hours}h ${minutes}m`;
    return `Starts in ${minutes}m`;
  };

  const getStatusBadge = (status: string, scheduledAt: string | null) => {
    switch (status) {
      case "live":
        return (
          <span className="px-3 py-1 rounded-full text-sm font-medium bg-red-100 text-red-700 flex items-center gap-1">
            <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            LIVE NOW
          </span>
        );
      case "scheduled":
        return (
          <span className="px-3 py-1 rounded-full text-sm font-medium bg-yellow-100 text-yellow-700">
            📅 {formatTimeAgo(scheduledAt)}
          </span>
        );
      case "ended":
        return (
          <span className="px-3 py-1 rounded-full text-sm font-medium bg-gray-100 text-gray-700">
            ✅ Completed
          </span>
        );
      default:
        return null;
    }
  };

  const filteredClasses = liveClasses.filter(lc => 
    filter === "all" || lc.status === filter
  );

  const liveNowCount = liveClasses.filter(lc => lc.status === "live").length;
  const upcomingCount = liveClasses.filter(lc => lc.status === "scheduled").length;

  // If in active live class, show the room
  if (activeLiveClass) {
    return (
      <LiveClassRoom
        roomId={activeLiveClass.roomId}
        userId={user?.id || ""}
        userName={user?.name || ""}
        isHost={false}
        liveClassId={activeLiveClass.id}
        title={activeLiveClass.title}
        onLeave={() => {
          setActiveLiveClass(null);
          fetchLiveClasses();
        }}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 sm:px-0">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900">Live Classes</h1>
            <p className="text-gray-600 mt-1">
              Join real-time sessions with your instructors
            </p>
            
            {/* Stats */}
            <div className="flex gap-4 mt-4">
              {liveNowCount > 0 && (
                <div className="px-4 py-2 bg-red-100 text-red-700 rounded-lg">
                  🔴 {liveNowCount} live now
                </div>
              )}
              {upcomingCount > 0 && (
                <div className="px-4 py-2 bg-yellow-100 text-yellow-700 rounded-lg">
                  📅 {upcomingCount} upcoming
                </div>
              )}
            </div>
          </div>

          {/* Filters */}
          <div className="flex gap-2 mb-6">
            {(["all", "live", "scheduled", "ended"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition ${
                  filter === f
                    ? "bg-indigo-600 text-white"
                    : "bg-white text-gray-700 hover:bg-gray-100"
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {/* Live Classes Grid */}
          {filteredClasses.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-lg shadow">
              <p className="text-lg text-gray-500 mb-2">No live classes found</p>
              <p className="text-sm text-gray-400">
                {filter === "all" 
                  ? "Your instructors haven't scheduled any live classes yet"
                  : `No ${filter} classes at the moment`
                }
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredClasses.map((liveClass) => (
                <div 
                  key={liveClass.id}
                  className="bg-white rounded-lg shadow overflow-hidden hover:shadow-lg transition"
                >
                  {/* Thumbnail */}
                  <div className="h-40 bg-gradient-to-br from-indigo-500 to-purple-600 relative">
                    {liveClass.course?.thumbnailUrl ? (
                      <img 
                        src={liveClass.course.thumbnailUrl}
                        alt={liveClass.course.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-6xl">🎥</span>
                      </div>
                    )}
                    
                    {/* Status Badge */}
                    <div className="absolute top-3 left-3">
                      {getStatusBadge(liveClass.status, liveClass.scheduledAt)}
                    </div>
                    
                    {/* Participant Count */}
                    <div className="absolute bottom-3 right-3 px-2 py-1 bg-black/50 text-white text-sm rounded">
                      👥 {liveClass._count.participants} / {liveClass.maxParticipants}
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-5">
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      {liveClass.title}
                    </h3>
                    
                    <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                      {liveClass.description || "No description available"}
                    </p>

                    {/* Instructor */}
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-sm">
                        {liveClass.instructor.name.charAt(0).toUpperCase()}
                      </div>
                      <span className="text-sm text-gray-600">
                        {liveClass.instructor.name}
                      </span>
                    </div>

                    {/* Course */}
                    {liveClass.course && (
                      <div className="text-sm text-gray-500 mb-4">
                        📚 {liveClass.course.title}
                      </div>
                    )}

                    {/* Scheduled Time */}
                    <div className="text-sm text-gray-500 mb-4">
                      📅 {formatDate(liveClass.scheduledAt || liveClass.startedAt)}
                    </div>

                    {/* Action Button */}
                    <div className="flex gap-2">
                      {liveClass.status === "live" && (
                        <button
                          onClick={() => joinLiveClass(liveClass)}
                          className="flex-1 py-2 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition animate-pulse"
                        >
                          Join Live
                        </button>
                      )}
                      
                      {liveClass.status === "scheduled" && (
                        <button
                          disabled
                          className="flex-1 py-2 bg-gray-100 text-gray-500 rounded-lg font-medium cursor-not-allowed"
                        >
                          Not Started
                        </button>
                      )}
                      
                      {liveClass.status === "ended" && liveClass.recordingUrl && (
                        <a
                          href={liveClass.recordingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition text-center"
                        >
                          📹 Watch Recording
                        </a>
                      )}
                      
                      {liveClass.status === "ended" && !liveClass.recordingUrl && (
                        <button
                          disabled
                          className="flex-1 py-2 bg-gray-100 text-gray-500 rounded-lg font-medium cursor-not-allowed"
                        >
                          Ended
                        </button>
                      )}
                    </div>

                    {liveClass.allowChat && liveClass.status === "live" && (
                      <p className="text-xs text-green-600 mt-2 text-center">
                        💬 Chat enabled
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
