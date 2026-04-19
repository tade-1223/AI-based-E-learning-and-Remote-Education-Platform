"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "../context/AuthContext";
import Navbar from "../components/Navbar";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

interface LiveClass {
  id: string;
  title: string;
  status: "scheduled" | "live" | "ended";
  scheduledAt: string | null;
  instructor: { name: string };
  course: { title: string } | null;
}

export default function DashboardPage() {
  const { user, token, loading } = useAuth();
  const router = useRouter();
  const [canAccessAI, setCanAccessAI] = useState(true);
  const [upcomingClasses, setUpcomingClasses] = useState<LiveClass[]>([]);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
    if (user && user.role !== "admin") {
      checkAIAccess();
    }
    if (user?.role === "student" && token) {
      fetchUpcomingClasses();
    }
  }, [user, loading, router, token]);

  const fetchUpcomingClasses = async () => {
    try {
      const response = await fetch(`${API_URL}/api/live-classes?status=scheduled`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        // Get only scheduled classes in the future
        const upcoming = data.filter((c: LiveClass) => 
          c.status === "scheduled" && 
          (!c.scheduledAt || new Date(c.scheduledAt) > new Date())
        ).slice(0, 3); // Show top 3
        setUpcomingClasses(upcoming);
      }
    } catch (error) {
      console.error("Failed to fetch upcoming classes:", error);
    }
  };

  const checkAIAccess = async () => {
    try {
      const response = await fetch(`${API_URL}/api/settings/ai-access`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setCanAccessAI(data.canAccess);
      }
    } catch (error) {
      console.error("Failed to check AI access:", error);
    }
  };

  if (loading || !user) {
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
        <div className="px-4 py-6 sm:px-0">
          <div className="border-4 border-dashed border-gray-200 rounded-lg h-96 p-6">
            <h1 className="text-3xl font-bold text-gray-900 mb-4">
              Welcome, {user.name}!
            </h1>
            <p className="text-gray-600 mb-6">
              You are logged in as a <span className="font-semibold capitalize">{user.role}</span>
            </p>

            {/* Upcoming Live Classes for Students */}
            {user.role === "student" && upcomingClasses.length > 0 && (
              <div className="mb-6 bg-white rounded-lg shadow p-4">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-lg font-semibold text-gray-900">
                    📅 Upcoming Live Classes
                  </h2>
                  <Link 
                    href="/live-classes"
                    className="text-sm text-indigo-600 hover:text-indigo-800"
                  >
                    View All →
                  </Link>
                </div>
                <div className="space-y-3">
                  {upcomingClasses.map((liveClass) => (
                    <div 
                      key={liveClass.id}
                      className="flex items-center justify-between p-3 bg-yellow-50 rounded-lg border border-yellow-200"
                    >
                      <div>
                        <p className="font-medium text-gray-900">{liveClass.title}</p>
                        <p className="text-sm text-gray-600">
                          {liveClass.course?.title} • {liveClass.instructor.name}
                        </p>
                        <p className="text-sm text-yellow-700">
                          📅 {liveClass.scheduledAt 
                            ? new Date(liveClass.scheduledAt).toLocaleString() 
                            : "Not scheduled"}
                        </p>
                      </div>
                      <span className="px-2 py-1 bg-yellow-100 text-yellow-800 text-xs rounded-full">
                        Scheduled
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <DashboardCard
                title="Browse Courses"
                description="Explore available courses and enroll"
                href="/courses"
                icon="📚"
              />
              
              {user.role === "student" && (
                <>
                  <DashboardCard
                    title="My Learning"
                    description="View your enrolled courses and progress"
                    href="/my-courses"
                    icon="🎓"
                  />
                  <DashboardCard
                    title="Live Classes"
                    description="Join real-time sessions with instructors"
                    href="/live-classes"
                    icon="🎥"
                  />
                </>
              )}
              
              {user.role === "instructor" && (
                <>
                  <DashboardCard
                    title="My Courses"
                    description="Manage your courses and students"
                    href="/instructor/courses"
                    icon="👨‍🏫"
                  />
                  <DashboardCard
                    title="Live Classes"
                    description="Host and manage live teaching sessions"
                    href="/instructor/live-classes"
                    icon="🎥"
                  />
                </>
              )}
              
              {user.role === "admin" && (
                <>
                  <DashboardCard
                    title="Admin Dashboard"
                    description="Full admin control panel with analytics"
                    href="/admin"
                    icon="🛡️"
                  />
                  <DashboardCard
                    title="User Management"
                    description="Manage all users, students and instructors"
                    href="/admin/users"
                    icon="👥"
                  />
                  <DashboardCard
                    title="System Analytics"
                    description="View platform statistics and reports"
                    href="/admin/analytics"
                    icon="📊"
                  />
                  <DashboardCard
                    title="All Courses"
                    description="Manage all courses on the platform"
                    href="/admin/courses"
                    icon="📖"
                  />
                  <DashboardCard
                    title="AI Configuration"
                    description="Configure AI tutor settings and responses"
                    href="/admin/ai-config"
                    icon="⚙️"
                  />
                </>
              )}
              
              {user.role !== "admin" && canAccessAI && (
                <DashboardCard
                  title="AI Tutor"
                  description="Get help from our AI-powered tutor"
                  href="/tutor"
                  icon="🤖"
                />
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function DashboardCard({
  title,
  description,
  href,
  icon,
}: {
  title: string;
  description: string;
  href: string;
  icon: string;
}) {
  return (
    <Link
      href={href}
      className="block p-6 bg-white rounded-lg shadow hover:shadow-md transition-shadow"
    >
      <div className="text-3xl mb-3">{icon}</div>
      <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
      <p className="text-sm text-gray-500 mt-1">{description}</p>
    </Link>
  );
}
