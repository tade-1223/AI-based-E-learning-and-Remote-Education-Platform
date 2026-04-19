"use client";

import { useEffect, useState, use } from "react";
import { useAuth } from "../../../context/AuthContext";
import { useRouter } from "next/navigation";
import Navbar from "../../../components/Navbar";
import Link from "next/link";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

interface Course {
  id: string;
  title: string;
  description: string;
  category: string;
  price: number;
  published: boolean;
  enrollmentCount: number;
  createdAt: string;
  updatedAt: string;
  modules?: Module[];
}

interface Module {
  id: string;
  title: string;
  description?: string;
  order: number;
  lessons?: Lesson[];
}

interface Lesson {
  id: string;
  title: string;
  type: string;
  order: number;
}

export default function CourseDetailPage({ id }: { id: string }) {
  const { user, token } = useAuth();
  const router = useRouter();
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAddModule, setShowAddModule] = useState(false);
  const [newModuleTitle, setNewModuleTitle] = useState("");
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    if (!user) {
      router.push("/login");
      return;
    }
    if (user?.role !== "instructor" && user?.role !== "admin") {
      router.push("/dashboard");
      return;
    }
    if (token) {
      fetchCourse();
    }
  }, [user, router, token, id]);

  const fetchCourse = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/courses/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        setCourse(data);
      } else {
        const err = await response.json();
        setError(err.error || "Failed to fetch course");
      }
    } catch (err) {
      setError("Failed to fetch course");
    } finally {
      setLoading(false);
    }
  };

  const addModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModuleTitle.trim()) return;

    try {
      const response = await fetch(`${API_URL}/api/modules`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          courseId: id,
          title: newModuleTitle,
        }),
      });

      if (response.ok) {
        setNewModuleTitle("");
        setShowAddModule(false);
        fetchCourse();
      } else {
        const err = await response.json();
        alert(err.error || "Failed to add module");
      }
    } catch (err) {
      alert("Failed to add module");
    }
  };

  const togglePublish = async () => {
    if (!course) return;
    setPublishing(true);
    try {
      const response = await fetch(`${API_URL}/api/courses/${course.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          published: !course.published,
        }),
      });

      if (response.ok) {
        fetchCourse();
      } else {
        const err = await response.json();
        alert(err.error || "Failed to update course");
      }
    } catch (err) {
      alert("Failed to update course");
    } finally {
      setPublishing(false);
    }
  };

  const getCategoryThumbnail = (category: string) => {
    const colors: Record<string, string> = {
      programming: "from-blue-500 to-cyan-500",
      design: "from-pink-500 to-rose-500",
      business: "from-green-500 to-emerald-500",
      marketing: "from-orange-500 to-amber-500",
      photography: "from-purple-500 to-violet-500",
      music: "from-indigo-500 to-blue-500",
      writing: "from-teal-500 to-cyan-500",
      data: "from-red-500 to-pink-500",
    };
    return colors[category.toLowerCase()] || "from-gray-500 to-slate-500";
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="flex justify-center items-center h-96">
          <div className="text-gray-600">Loading course...</div>
        </div>
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="max-w-7xl mx-auto px-4 py-8">
          <div className="bg-red-50 border border-red-200 rounded-lg p-6">
            <h2 className="text-red-800 font-semibold mb-2">Error</h2>
            <p className="text-red-600">{error || "Course not found"}</p>
            <Link
              href="/instructor/courses"
              className="mt-4 inline-block text-indigo-600 hover:text-indigo-800"
            >
              ← Back to My Courses
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const gradient = getCategoryThumbnail(course.category);
  const initial = course.title.charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Back Link */}
        <Link
          href="/instructor/courses"
          className="text-indigo-600 hover:text-indigo-800 mb-4 inline-block"
        >
          ← Back to My Courses
        </Link>

        {/* Course Header */}
        <div className="bg-white rounded-lg shadow overflow-hidden mb-6">
          <div className={`h-48 bg-gradient-to-br ${gradient} relative flex items-center justify-center`}>
            <span className="text-6xl font-bold text-white/80">{initial}</span>
          </div>

          <div className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-medium text-indigo-600 bg-indigo-50 px-2 py-1 rounded uppercase">
                    {course.category}
                  </span>
                  {course.published ? (
                    <span className="text-xs font-medium text-green-600 bg-green-50 px-2 py-1 rounded">
                      Published
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-yellow-600 bg-yellow-50 px-2 py-1 rounded">
                      Draft
                    </span>
                  )}
                </div>
                <h1 className="text-2xl font-bold text-gray-900 mb-2">
                  {course.title}
                </h1>
                <p className="text-gray-600 mb-4">{course.description}</p>
                <div className="flex items-center gap-4 text-sm text-gray-500">
                  <span>{course.enrollmentCount} students enrolled</span>
                  <span>•</span>
                  <span>{course.modules?.length || 0} modules</span>
                  <span>•</span>
                  <span>${course.price > 0 ? course.price : "Free"}</span>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  onClick={togglePublish}
                  disabled={publishing}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                    course.published
                      ? "bg-yellow-100 text-yellow-700 hover:bg-yellow-200"
                      : "bg-green-100 text-green-700 hover:bg-green-200"
                  } disabled:opacity-50`}
                >
                  {publishing
                    ? "Updating..."
                    : course.published
                    ? "Unpublish"
                    : "Publish"}
                </button>
                <Link
                  href={`/instructor/courses/${course.id}/edit`}
                  className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition text-center"
                >
                  Edit Course
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Modules Section */}
        <div className="bg-white rounded-lg shadow">
          <div className="p-6 border-b flex items-center justify-between">
            <h2 className="text-xl font-semibold text-gray-900">
              Course Content
            </h2>
            <button
              onClick={() => setShowAddModule(true)}
              className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition"
            >
              + Add Module
            </button>
          </div>

          {showAddModule && (
            <div className="p-6 border-b bg-gray-50">
              <form onSubmit={addModule} className="flex gap-2">
                <input
                  type="text"
                  value={newModuleTitle}
                  onChange={(e) => setNewModuleTitle(e.target.value)}
                  placeholder="Module title"
                  className="flex-1 border rounded-lg px-4 py-2 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  required
                />
                <button
                  type="submit"
                  className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddModule(false)}
                  className="bg-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-400"
                >
                  Cancel
                </button>
              </form>
            </div>
          )}

          <div className="p-6">
            {!course.modules || course.modules.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-gray-500 mb-4">
                  No modules yet. Add your first module to start building your course.
                </p>
                <button
                  onClick={() => setShowAddModule(true)}
                  className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition"
                >
                  + Add First Module
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {course.modules
                  .sort((a, b) => a.order - b.order)
                  .map((module, index) => (
                    <div
                      key={module.id}
                      className="border rounded-lg p-4 hover:shadow-md transition"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="bg-indigo-100 text-indigo-600 w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold">
                            {index + 1}
                          </span>
                          <div>
                            <h3 className="font-semibold text-gray-900">
                              {module.title}
                            </h3>
                            <p className="text-sm text-gray-500">
                              {module.lessons?.length || 0} lessons
                            </p>
                          </div>
                        </div>
                        <Link
                          href={`/instructor/modules/${module.id}`}
                          className="text-indigo-600 hover:text-indigo-800 text-sm font-medium"
                        >
                          Manage →
                        </Link>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
