"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../context/AuthContext";
import Navbar from "../components/Navbar";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

// Generate attractive placeholder thumbnails based on category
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
  
  const gradient = colors[category.toLowerCase()] || colors.default;
  const initial = title.charAt(0).toUpperCase();
  
  return { gradient, initial };
};

interface Course {
  id: string;
  title: string;
  description: string;
  category: string;
  difficulty: string;
  price: number;
  thumbnailUrl?: string;
  instructor: {
    name: string;
    avatarUrl?: string;
  };
  enrollmentCount: number;
  averageRating?: number;
}

export default function CoursesPage() {
  const { user, token } = useAuth();
  const router = useRouter();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  useEffect(() => {
    fetchCourses();
  }, []);

  const fetchCourses = async () => {
    try {
      const response = await fetch(`${API_URL}/api/courses`);
      if (response.ok) {
        const data = await response.json();
        setCourses(data);
      } else {
        setError("Failed to fetch courses");
      }
    } catch (err) {
      setError("Failed to fetch courses");
    } finally {
      setLoading(false);
    }
  };

  const enroll = async (courseId: string, price: number) => {
    if (!token) {
      router.push("/login");
      return;
    }

    if (price > 0) {
      router.push(`/payment?courseId=${courseId}`);
      return;
    }

    console.log(`Enrolling in course: ${courseId}, price: ${price}`);
    try {
      const response = await fetch(`${API_URL}/api/enrollments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ courseId }),
      });

      console.log(`Enrollment response status: ${response.status}`);
      if (response.ok) {
        const data = await response.json();
        console.log(`Enrollment successful:`, data);
        // Navigate with query param to show success message
        router.push("/my-courses?enrolled=true");
      } else {
        const err = await response.json();
        console.error(`Enrollment failed:`, err);
        setError(err.error || `Failed to enroll: ${response.status}`);
      }
    } catch (err) {
      console.error(`Enrollment error:`, err);
      setError("Failed to enroll - check console");
    }
  };

  const categories = ["all", ...new Set(courses.map(c => c.category))];
  
  const filteredCourses = courses.filter(course => {
    const matchesSearch = course.title.toLowerCase().includes(search.toLowerCase()) ||
                         course.description?.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = selectedCategory === "all" || course.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="flex justify-center py-20">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      
      {/* Hero Section */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-4xl font-bold mb-4">Explore Courses</h1>
          <p className="text-xl text-indigo-100 mb-8">
            Discover new skills and advance your career
          </p>
          
          {/* Search Bar */}
          <div className="max-w-2xl relative">
            <input
              type="text"
              placeholder="Search courses..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full px-6 py-4 rounded-full text-gray-900 focus:outline-none focus:ring-4 focus:ring-indigo-300 shadow-lg"
            />
            <button className="absolute right-2 top-2 bg-indigo-600 text-white px-6 py-2 rounded-full hover:bg-indigo-700 transition">
              Search
            </button>
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Category Filter */}
        <div className="flex flex-wrap gap-2 mb-8">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition ${
                selectedCategory === cat
                  ? "bg-indigo-600 text-white"
                  : "bg-white text-gray-700 hover:bg-gray-100 border"
              }`}
            >
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
            {error}
          </div>
        )}

        {/* Course Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map((course) => {
            const { gradient, initial } = getCategoryThumbnail(course.category, course.title);
            
            return (
              <div
                key={course.id}
                className="bg-white rounded-xl shadow-md hover:shadow-xl transition-shadow overflow-hidden group"
              >
                {/* Thumbnail */}
                <div className={`h-48 bg-gradient-to-br ${gradient} relative flex items-center justify-center`}>
                  <div className="text-center">
                    <span className="text-6xl font-bold text-white/80">{initial}</span>
                    <p className="text-white/60 text-sm mt-2 uppercase tracking-wider">
                      {course.category}
                    </p>
                  </div>
                  
                  {/* Price Badge */}
                  <div className="absolute top-4 right-4 bg-white/90 backdrop-blur px-3 py-1 rounded-full">
                    <span className="font-bold text-gray-900">
                      {course.price === 0 ? "Free" : `$${course.price}`}
                    </span>
                  </div>
                  
                  {/* Difficulty Badge */}
                  <div className="absolute bottom-4 left-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                      course.difficulty === 'beginner' ? 'bg-green-100 text-green-800' :
                      course.difficulty === 'intermediate' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {course.difficulty}
                    </span>
                  </div>
                </div>

                <div className="p-6">
                  <h3 className="text-xl font-bold text-gray-900 mb-2 group-hover:text-indigo-600 transition">
                    {course.title}
                  </h3>
                  
                  <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                    {course.description || "No description available"}
                  </p>

                  {/* Instructor & Rating */}
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold text-sm">
                        {course.instructor.name.charAt(0)}
                      </div>
                      <span className="text-sm text-gray-600">{course.instructor.name}</span>
                    </div>
                    
                    {course.averageRating && (
                      <div className="flex items-center gap-1 text-yellow-500">
                        <span>★</span>
                        <span className="text-sm font-medium">{Number(course.averageRating).toFixed(1)}</span>
                      </div>
                    )}
                  </div>

                  {/* Enrollment Count */}
                  <p className="text-sm text-gray-500 mb-4">
                    {course.enrollmentCount} students enrolled
                  </p>

                  {/* Action Button - Instructors can't enroll */}
                  {user?.role === "instructor" || user?.role === "admin" ? (
                    <button
                      disabled
                      className="w-full bg-gray-400 text-white py-3 rounded-lg font-medium cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      <span>Instructor Course</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => enroll(course.id, course.price)}
                      className="w-full bg-indigo-600 text-white py-3 rounded-lg font-medium hover:bg-indigo-700 transition flex items-center justify-center gap-2"
                    >
                      <span>{course.price === 0 ? "Enroll Free" : "Enroll Now"}</span>
                      <span>→</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {filteredCourses.length === 0 && (
          <div className="text-center py-16">
            <p className="text-gray-500 text-lg">No courses found matching your criteria</p>
          </div>
        )}
      </main>
    </div>
  );
}