"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthContext";
import Navbar from "../../components/Navbar";
import LiveClassRoom from "../../components/LiveClassRoom";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

interface Course {
  id: string;
  title: string;
}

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
  course: { id: string; title: string } | null;
}

export default function InstructorLiveClassesPage() {
  const { user, token, loading } = useAuth();
  const router = useRouter();
  const [courses, setCourses] = useState<Course[]>([]);
  const [liveClasses, setLiveClasses] = useState<LiveClass[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [activeLiveClass, setActiveLiveClass] = useState<LiveClass | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [notification, setNotification] = useState<{type: 'success' | 'error', message: string} | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    courseId: "",
    scheduledAt: "",
    maxParticipants: 100,
    allowChat: true,
    recordSession: false,
    startNow: false
  });

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
    if (!loading && user && user.role !== "instructor" && user.role !== "admin") {
      router.push("/dashboard");
    }
  }, [user, loading, router]);

  useEffect(() => {
    if (token && user?.role === "instructor") {
      fetchCourses();
      fetchLiveClasses();
    }
  }, [token, user]);

  const fetchCourses = async () => {
    try {
      const response = await fetch(`${API_URL}/api/courses?instructorId=${user?.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setCourses(data);
      }
    } catch (error) {
      console.error("Failed to fetch courses:", error);
    }
  };

  const fetchLiveClasses = async () => {
    try {
      const response = await fetch(`${API_URL}/api/live-classes?instructorId=${user?.id}`, {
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

  const createLiveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreating) return;
    
    setIsCreating(true);
    try {
      const response = await fetch(`${API_URL}/api/live-classes`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          title: formData.title,
          description: formData.description,
          courseId: formData.courseId || null,
          scheduledAt: formData.scheduledAt || null,
          maxParticipants: formData.maxParticipants,
          allowChat: formData.allowChat,
          recordSession: formData.recordSession
        })
      });

      if (response.ok) {
        const newClass = await response.json();
        
        // Notify students if linked to a course
        if (formData.courseId) {
          notifyStudents(newClass.id, formData.title, formData.courseId, formData.scheduledAt);
        }
        
        // Show success notification
        const scheduledTime = formData.scheduledAt 
          ? new Date(formData.scheduledAt).toLocaleString()
          : 'now';
        setNotification({
          type: 'success',
          message: formData.scheduledAt 
            ? `✅ Live class scheduled for ${scheduledTime}. Students will be notified by email.` 
            : '✅ Live class created. You can start it when ready.'
        });
        
        // Clear form and close modal
        setShowCreateModal(false);
        setFormData({
          title: "",
          description: "",
          courseId: "",
          scheduledAt: "",
          maxParticipants: 100,
          allowChat: true,
          recordSession: false,
          startNow: false
        });
        
        // Always refresh list - don't auto-start
        await fetchLiveClasses();
        
        // Hide notification after 5 seconds
        setTimeout(() => setNotification(null), 5000);
      } else {
        let errorMessage = `Failed to create live class (${response.status})`;
        try {
          const contentType = response.headers.get('content-type');
          if (contentType && contentType.includes('application/json')) {
            const error = await response.json();
            console.error('Create live class error:', error);
            errorMessage = error.details || error.error || error.errors?.[0]?.msg || errorMessage;
          } else {
            const text = await response.text();
            console.error('Create live class error (text):', text);
            if (text) errorMessage = text.substring(0, 100);
          }
        } catch (parseError) {
          console.error('Failed to parse error response:', parseError);
        }
        setNotification({
          type: 'error',
          message: errorMessage
        });
      }
    } catch (error) {
      console.error("Failed to create live class:", error);
      setNotification({
        type: 'error',
        message: 'Network error. Please try again.'
      });
    } finally {
      setIsCreating(false);
    }
  };

  const startLiveClass = async (liveClass: LiveClass) => {
    try {
      const response = await fetch(`${API_URL}/api/live-classes/${liveClass.id}/start`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.ok) {
        // Join the room
        await fetch(`${API_URL}/api/live-classes/${liveClass.id}/join`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` }
        });
        
        setActiveLiveClass(liveClass);
      }
    } catch (error) {
      console.error("Failed to start live class:", error);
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
      }
    } catch (error) {
      console.error("Failed to join live class:", error);
    }
  };

  const deleteLiveClass = async (id: string) => {
    if (!confirm("Are you sure you want to delete this live class?")) return;
    
    try {
      const response = await fetch(`${API_URL}/api/live-classes/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.ok) {
        fetchLiveClasses();
      }
    } catch (error) {
      console.error("Failed to delete live class:", error);
    }
  };

  const notifyStudents = async (liveClassId: string, title: string, courseId: string, scheduledAt: string) => {
    try {
      await fetch(`${API_URL}/api/live-classes/${liveClassId}/notify`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}` 
        },
        body: JSON.stringify({ title, courseId, scheduledAt })
      });
    } catch (error) {
      console.error("Failed to notify students:", error);
    }
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "Not scheduled";
    return new Date(dateStr).toLocaleString();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "live": return "bg-red-500";
      case "scheduled": return "bg-yellow-500";
      case "ended": return "bg-gray-500";
      case "cancelled": return "bg-red-300";
      default: return "bg-gray-400";
    }
  };

  // If in active live class, show the room
  if (activeLiveClass) {
    return (
      <LiveClassRoom
        roomId={activeLiveClass.roomId}
        userId={user?.id || ""}
        userName={user?.name || ""}
        isHost={true}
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

      {/* Notification Toast */}
      {notification && (
        <div className="fixed top-20 right-4 z-50 animate-fade-in">
          <div className={`rounded-lg px-4 py-3 shadow-lg flex items-center gap-3 ${
            notification.type === 'success' 
              ? 'bg-green-100 border border-green-400 text-green-800' 
              : 'bg-red-100 border border-red-400 text-red-800'
          }`}>
            <span className="text-xl">
              {notification.type === 'success' ? '✅' : '❌'}
            </span>
            <p className="font-medium text-sm">{notification.message}</p>
            <button 
              onClick={() => setNotification(null)}
              className="ml-2 text-gray-500 hover:text-gray-700"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 sm:px-0">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Live Classes</h1>
              <p className="text-gray-600 mt-1">Create and manage your live sessions</p>
            </div>
            <button
              onClick={() => setShowCreateModal(true)}
              className="bg-indigo-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-indigo-700 transition"
            >
              + Create Live Class
            </button>
          </div>

          {/* Live Classes List */}
          <div className="bg-white rounded-lg shadow overflow-hidden">
            {liveClasses.length === 0 ? (
              <div className="text-center py-16 text-gray-500">
                <div className="text-6xl mb-4">🎥</div>
                <p className="text-xl font-semibold mb-2">No live classes yet</p>
                <p className="text-sm mb-6 max-w-md mx-auto">
                  Create your first live class to start teaching in real-time. 
                  Students will be able to join and interact with you.
                </p>
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="bg-indigo-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-indigo-700 transition"
                >
                  + Create Your First Live Class
                </button>
              </div>
            ) : (
              <div className="divide-y divide-gray-200">
                {liveClasses.map((liveClass) => (
                  <div key={liveClass.id} className="p-6 hover:bg-gray-50 transition">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span className={`w-3 h-3 rounded-full ${getStatusColor(liveClass.status)}`} />
                          <h3 className="text-lg font-semibold text-gray-900">{liveClass.title}</h3>
                          <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700 capitalize">
                            {liveClass.status}
                          </span>
                        </div>
                        
                        <p className="text-gray-600 mb-2">{liveClass.description || "No description"}</p>
                        
                        <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500">
                          {liveClass.course && (
                            <span className="flex items-center gap-1">
                              📚 {liveClass.course.title}
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            📅 {formatDate(liveClass.scheduledAt || liveClass.startedAt)}
                          </span>
                          <span className="flex items-center gap-1">
                            👥 {liveClass._count.participants} / {liveClass.maxParticipants}
                          </span>
                          {liveClass.allowChat && (
                            <span className="text-green-600">💬 Chat enabled</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {liveClass.status === "scheduled" && (
                          <button
                            onClick={() => startLiveClass(liveClass)}
                            className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition"
                          >
                            Start Now
                          </button>
                        )}
                        
                        {liveClass.status === "live" && (
                          <button
                            onClick={() => joinLiveClass(liveClass)}
                            className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition animate-pulse"
                          >
                            Join Live
                          </button>
                        )}
                        
                        {liveClass.status === "ended" && liveClass.recordingUrl && (
                          <a
                            href={liveClass.recordingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition"
                          >
                            📹 Recording
                          </a>
                        )}
                        
                        <button
                          onClick={() => deleteLiveClass(liveClass.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                          title="Delete"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Create Modal */}
      {showCreateModal && (
        <div 
          className="fixed inset-0 z-50 overflow-y-auto"
          aria-labelledby="modal-title"
          role="dialog"
          aria-modal="true"
        >
          {/* Backdrop */}
          <div className="fixed inset-0 bg-gray-900 bg-opacity-75 transition-opacity" />
          
          {/* Modal container */}
          <div className="flex min-h-full items-center justify-center p-4 text-center sm:p-0">
            <div className="relative transform overflow-hidden rounded-lg bg-white text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-lg">
              {/* Header */}
              <div className="bg-white px-4 pb-4 pt-5 sm:p-6 sm:pb-4">
                <div className="sm:flex sm:items-start">
                  <div className="mx-auto flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-indigo-100 sm:mx-0 sm:h-10 sm:w-10">
                    <span className="text-xl">🎥</span>
                  </div>
                  <div className="mt-3 text-center sm:ml-4 sm:mt-0 sm:text-left w-full">
                    <h3 className="text-lg font-semibold leading-6 text-gray-900" id="modal-title">
                      Create Live Class
                    </h3>
                    <p className="text-sm text-gray-500 mt-1">
                      Schedule a new live teaching session
                    </p>
                  </div>
                </div>
              </div>

              {/* Form */}
              <form onSubmit={createLiveClass} className="px-4 pb-4 sm:px-6 sm:pb-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                    placeholder="e.g., Introduction to Algorithms"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Description
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-none"
                    placeholder="What will you cover in this session?"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Course (Optional)
                  </label>
                  <select
                    value={formData.courseId}
                    onChange={(e) => setFormData({ ...formData, courseId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none bg-white"
                  >
                    <option value="">No specific course</option>
                    {courses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Max Participants
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="500"
                      value={formData.maxParticipants}
                      onChange={(e) => setFormData({ ...formData, maxParticipants: parseInt(e.target.value) || 100 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Schedule For
                    </label>
                    <input
                      type="datetime-local"
                      value={formData.scheduledAt}
                      onChange={(e) => setFormData({ ...formData, scheduledAt: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.startNow}
                      onChange={(e) => setFormData({ ...formData, startNow: e.target.checked })}
                      className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="text-sm text-gray-700">Start immediately</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.allowChat}
                      onChange={(e) => setFormData({ ...formData, allowChat: e.target.checked })}
                      className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="text-sm text-gray-700">Enable chat</span>
                  </label>
                </div>

                {/* Actions */}
                <div className="flex flex-col sm:flex-row-reverse gap-3 pt-4 border-t border-gray-200 mt-4">
                  <button
                    type="submit"
                    disabled={!formData.title.trim() || isCreating}
                    className="w-full sm:w-auto px-6 py-2.5 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center justify-center gap-2"
                  >
                    {isCreating ? (
                      <>
                        <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Creating...
                      </>
                    ) : (
                      "Create Live Class"
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => !isCreating && setShowCreateModal(false)}
                    disabled={isCreating}
                    className="w-full sm:w-auto px-6 py-2.5 border border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50 transition disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
