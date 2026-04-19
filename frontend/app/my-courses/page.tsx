"use client";

import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useRouter, useSearchParams } from "next/navigation";
import Navbar from "../components/Navbar";
import Link from "next/link";
import FaceCapture from "../components/FaceCapture";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

// Generate category-based thumbnail colors
const getCategoryThumbnail = (category: string, title: string) => {
  const colors: Record<string, string> = {
    programming: "from-blue-500 to-cyan-500",
    design: "from-pink-500 to-rose-500",
    business: "from-green-500 to-emerald-500",
    marketing: "from-orange-500 to-amber-500",
    photography: "from-purple-500 to-violet-500",
    music: "from-indigo-500 to-blue-500",
    writing: "from-teal-500 to-cyan-500",
    data: "from-red-500 to-pink-500",
    default: "from-indigo-500 to-purple-500"
  };
  const gradient = colors[category?.toLowerCase()] || colors.default;
  return { gradient, initial: title?.charAt(0).toUpperCase() || "C" };
};

interface Enrollment {
  id: string;
  progress: number;
  status: string;
  course: {
    id: string;
    title: string;
    category: string;
    thumbnailUrl?: string;
  };
}

export default function MyCoursesPage() {
  const { user, token } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showFaceCapture, setShowFaceCapture] = useState(false);
  const [faceCaptured, setFaceCaptured] = useState(false);
  const [savingFace, setSavingFace] = useState(false);
  const [showEnrollSuccess, setShowEnrollSuccess] = useState(false);

  useEffect(() => {
    if (!user) {
      router.push("/login");
      return;
    }
    if (user?.role !== "student") {
      router.push("/dashboard");
      return;
    }
    // Check if we just enrolled (from query param)
    const justEnrolled = searchParams.get('enrolled') === 'true';
    if (justEnrolled) {
      setShowEnrollSuccess(true);
      // Wait a bit for DB to commit, then fetch and clear query param
      setTimeout(() => {
        fetchMyCourses(); // Re-fetch to get new enrollment
        router.replace('/my-courses', { scroll: false });
      }, 800);
    } else {
      // Normal fetch when not just enrolled
      if (token) {
        fetchMyCourses();
        checkFaceProfile();
      }
    }
  }, [user, router, token, searchParams]);

  const fetchMyCourses = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/enrollments/my`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        console.log(`[${new Date().toLocaleTimeString()}] Fetched ${data.length} enrollments:`, data);
        setEnrollments(data);
      } else {
        const errorData = await response.json().catch(() => ({}));
        console.error("Failed to fetch enrollments:", errorData);
        setError(errorData.error || "Failed to fetch your courses");
      }
    } catch (err) {
      console.error("Fetch error:", err);
      setError("Failed to fetch your courses - check console");
    } finally {
      setLoading(false);
    }
  };

  const checkFaceProfile = async () => {
    try {
      const response = await fetch(`${API_URL}/api/face/check`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setFaceCaptured(data.hasFaceProfile);
        if (!data.hasFaceProfile) {
          setShowFaceCapture(true);
        }
      }
    } catch (err) {
      console.error("Failed to check face profile");
    }
  };

  const handleFaceCapture = async (faceData: string, imageUrl: string) => {
    setSavingFace(true);
    try {
      const response = await fetch(`${API_URL}/api/face/register`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          faceData,
          imageUrl,
        }),
      });
const getCategoryThumbnail = (category: string, title: string) => {
  const colors: Record<string, string> = {
    programming: "from-blue-500 to-cyan-500",
    design: "from-pink-500 to-rose-500",
    business: "from-green-500 to-emerald-500",
    default: "from-indigo-500 to-purple-500"
  };
  const gradient = colors[category?.toLowerCase()] || colors.default;
  return { gradient, initial: title?.charAt(0).toUpperCase() || "C" };
};
      if (response.ok) {
        setFaceCaptured(true);
        setShowFaceCapture(false);
      } else {
        setError("Failed to save face profile. Please try again.");
      }
    } catch (err) {
      setError("Failed to save face profile. Please try again.");
    } finally {
      setSavingFace(false);
    }
  };

  const dropCourse = async (enrollmentId: string) => {
    if (!confirm("Are you sure you want to drop this course?")) return;

    try {
      const response = await fetch(`${API_URL}/api/enrollments/${enrollmentId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        setEnrollments((prev) => prev.filter((e) => e.id !== enrollmentId));
      } else {
        setError("Failed to drop course");
      }
    } catch (err) {
      setError("Failed to drop course");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 sm:px-0">
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-gray-900">My Courses</h1>
            <p className="text-gray-600 mt-1">Track your learning progress</p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
              {error}
            </div>
          )}

          {/* Face Capture Required Banner */}
          {showFaceCapture && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
              <div className="flex items-start gap-3">
                <span className="text-2xl">📸</span>
                <div className="flex-1">
                  <h3 className="font-semibold text-yellow-900">Face Verification Required</h3>
                  <p className="text-yellow-800 text-sm mt-1">
                    To take quizzes and exams, you need to capture your face photo for verification purposes.
                  </p>
                  {savingFace ? (
                    <div className="mt-3 flex items-center gap-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-yellow-600"></div>
                      <span className="text-yellow-800 text-sm">Saving your photo...</span>
                    </div>
                  ) : (
                    <FaceCapture
                      onCapture={handleFaceCapture}
                      onError={(err) => setError(err)}
                    />
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Enrollment Success Banner */}
          {showEnrollSuccess && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
              <div className="flex items-center gap-2">
                <span className="text-green-600">🎉</span>
                <p className="text-green-800 text-sm font-medium">
                  Successfully enrolled! Start learning now.
                </p>
                <button 
                  onClick={() => setShowEnrollSuccess(false)}
                  className="ml-auto text-green-600 hover:text-green-800"
                >
                  ✕
                </button>
              </div>
            </div>
          )}

          {/* Face Captured Success Banner */}
          {faceCaptured && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
              <div className="flex items-center gap-2">
                <span className="text-green-600">✅</span>
                <p className="text-green-800 text-sm">
                  Face profile captured! You can now take quizzes and exams.
                </p>
              </div>
            </div>
          )}

          {enrollments.length === 0 ? (
            <div className="bg-white rounded-lg shadow p-12 text-center">
              <p className="text-gray-500 text-lg mb-4">You haven't enrolled in any courses yet.</p>
              <Link
                href="/courses"
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700"
              >
                Browse Courses
              </Link>
            </div>
          ) : (
            <>
              {/* Enrolled Course Count Header */}
              <div className="mb-6 bg-white rounded-lg shadow p-4 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-semibold text-gray-900">
                    {enrollments.length} {enrollments.length === 1 ? "Course" : "Courses"} Enrolled
                  </h2>
                  <p className="text-gray-600 text-sm">Continue learning and track your progress</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={fetchMyCourses}
                    disabled={loading}
                    className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-200 transition disabled:opacity-50"
                  >
                    {loading ? "Loading..." : "Refresh"}
                  </button>
                  <Link
                    href="/courses"
                    className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition"
                  >
                    Browse More Courses
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {enrollments.map((enrollment) => {
                const { gradient, initial } = getCategoryThumbnail(enrollment.course.category, enrollment.course.title);
                return (
                <div
                  key={enrollment.id}
                  className="bg-white rounded-lg shadow overflow-hidden"
                >
                  <div className={`h-40 bg-gradient-to-br ${gradient} relative flex items-center justify-center`}>
                    <span className="text-6xl font-bold text-white/80">{initial}</span>
                  </div>

                  <div className="p-6">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs font-medium text-indigo-600 bg-indigo-50 px-2 py-1 rounded">
                        {enrollment.course.category}
                      </span>
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      {enrollment.course.title}
                    </h3>

                    <div className="mb-4">
                      <div className="flex justify-between text-sm text-gray-600 mb-1">
                        <span>Progress</span>
                        <span>{Math.round(enrollment.progress)}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-indigo-600 h-2 rounded-full transition-all"
                          style={{ width: `${enrollment.progress}%` }}
                        ></div>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Link
                        href={`/course/${enrollment.course.id}`}
                        className="flex-1 text-center bg-indigo-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-indigo-700"
                      >
                        Continue Learning
                      </Link>
                      <button
                        onClick={() => dropCourse(enrollment.id)}
                        className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
                      >
                        Drop
                      </button>
                    </div>
                  </div>
                </div>
              );
              })}
            </div>
          </>)}
        </div>
      </main>
    </div>
  );
}
