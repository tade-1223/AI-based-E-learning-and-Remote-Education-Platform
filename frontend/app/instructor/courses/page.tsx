"use client";

import { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "../../components/Navbar";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

interface Course {
  id: string;
  title: string;
  description: string;
  category: string;
  difficulty: string;
  price: number;
  thumbnailUrl?: string;
  status: string;
  _count: {
    enrollments: number;
  };
}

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

export default function InstructorCoursesPage() {
  const { user, token } = useAuth();
  const router = useRouter();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user || (user.role !== "instructor" && user.role !== "admin")) {
      return;
    }
    fetchMyCourses();
  }, [user, token]);

  const fetchMyCourses = async () => {
    try {
      const response = await fetch(`${API_URL}/api/courses/instructor`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setCourses(data);
      } else {
        setError("Failed to load courses");
      }
    } catch (err) {
      setError("Failed to load courses");
    } finally {
      setLoading(false);
    }
  };

  const deleteCourse = async (courseId: string) => {
    if (!confirm("Are you sure you want to delete this course?")) return;

    try {
      const response = await fetch(`${API_URL}/api/courses/${courseId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        setCourses(courses.filter((c) => c.id !== courseId));
      } else {
        alert("Failed to delete course");
      }
    } catch (err) {
      alert("Failed to delete course");
    }
  };

  if (!user || (user.role !== "instructor" && user.role !== "admin")) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
          <div className="px-4 sm:px-0">
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
              Only instructors can access this page.
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 sm:px-0">
          {/* Header */}
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">My Courses</h1>
              <p className="text-gray-600 mt-1">Manage and publish your courses</p>
            </div>
            <Link
              href="/instructor/courses/create"
              className="bg-indigo-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-indigo-700 transition flex items-center gap-2"
            >
              <span>+</span>
              <span>Create Course</span>
            </Link>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
              {error}
            </div>
          )}

          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
              <p className="mt-4 text-gray-600">Loading courses...</p>
            </div>
          ) : courses.length === 0 ? (
            <div className="bg-white rounded-lg shadow p-12 text-center">
              <p className="text-gray-500 text-lg mb-4">You haven't created any courses yet</p>
              <Link
                href="/instructor/courses/create"
                className="inline-block bg-indigo-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-indigo-700 transition"
              >
                Create Your First Course
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {courses.map((course) => {
                const { gradient, initial } = getCategoryThumbnail(course.category, course.title);
                return (
                  <div
                    key={course.id}
                    className="bg-white rounded-lg shadow overflow-hidden hover:shadow-lg transition"
                  >
                    {/* Thumbnail */}
                    <div className={`h-40 bg-gradient-to-br ${gradient} relative flex items-center justify-center`}>
                      <span className="text-6xl font-bold text-white/80">{initial}</span>
                      <div className="absolute top-2 right-2">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                          course.status === "published"
                            ? "bg-green-100 text-green-800"
                            : "bg-yellow-100 text-yellow-800"
                        }`}>
                          {course.status}
                        </span>
                      </div>
                    </div>

                    <div className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <span className="text-xs font-medium text-indigo-600 bg-indigo-50 px-2 py-1 rounded">
                          {course.category}
                        </span>
                        <span className="text-sm font-medium text-gray-900">
                          ${course.price === 0 ? "Free" : course.price}
                        </span>
                      </div>

                      <h3 className="text-lg font-semibold text-gray-900 mb-2">{course.title}</h3>
                      <p className="text-gray-600 text-sm mb-4 line-clamp-2">{course.description}</p>

                      <div className="flex items-center gap-4 text-sm text-gray-500 mb-4">
                        <span>{course._count?.enrollments || 0} students</span>
                        <span>•</span>
                        <span className="capitalize">{course.difficulty}</span>
                      </div>

                      <div className="flex gap-2">
                        <Link
                          href={`/instructor/courses/${course.id}`}
                          className="flex-1 bg-indigo-600 text-white py-2 px-4 rounded font-medium hover:bg-indigo-700 transition text-center"
                        >
                          Manage
                        </Link>
                        <button
                          onClick={() => deleteCourse(course.id)}
                          className="px-4 py-2 border border-red-300 text-red-600 rounded font-medium hover:bg-red-50 transition"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
