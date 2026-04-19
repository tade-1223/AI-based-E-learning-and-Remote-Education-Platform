"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "../context/AuthContext";
import Navbar from "../components/Navbar";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

interface Stats {
  totalUsers: number;
  totalCourses: number;
  totalEnrollments: number;
  instructors: number;
  students: number;
  admins: number;
  publishedCourses: number;
  draftCourses: number;
}

interface RecentUser {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
}

interface RecentCourse {
  id: string;
  title: string;
  instructor: { name: string };
  enrollmentCount: number;
  createdAt: string;
}

export default function AdminDashboard() {
  const { user, token, loading } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentUsers, setRecentUsers] = useState<RecentUser[]>([]);
  const [recentCourses, setRecentCourses] = useState<RecentCourse[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!loading && (!user || user.role !== "admin")) {
      router.push("/login");
      return;
    }
    if (user?.role === "admin") {
      fetchDashboardData();
    }
  }, [user, loading, router]);

  const fetchDashboardData = async () => {
    try {
      // Fetch stats
      const statsRes = await fetch(`${API_URL}/api/analytics/admin`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      // Fetch recent users
      const usersRes = await fetch(`${API_URL}/api/users?limit=5`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      // Fetch recent courses
      const coursesRes = await fetch(`${API_URL}/api/courses?limit=5`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData);
      }
      
      if (usersRes.ok) {
        const usersData = await usersRes.json();
        setRecentUsers(usersData.slice(0, 5));
      }
      
      if (coursesRes.ok) {
        const coursesData = await coursesRes.json();
        setRecentCourses(coursesData.courses?.slice(0, 5) || []);
      }
    } catch (error) {
      console.error("Failed to fetch dashboard data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  if (loading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!user || user.role !== "admin") {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 sm:px-0">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
            <p className="text-gray-600 mt-1">
              Welcome back, {user.name}! Manage your e-learning platform.
            </p>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
            <QuickActionCard
              title="User Management"
              description="Manage users"
              href="/admin/users"
              icon="👥"
              color="bg-blue-500"
            />
            <QuickActionCard
              title="All Courses"
              description="Manage courses"
              href="/admin/courses"
              icon="📚"
              color="bg-green-500"
            />
            <QuickActionCard
              title="Analytics"
              description="View reports"
              href="/admin/analytics"
              icon="📊"
              color="bg-purple-500"
            />
            <QuickActionCard
              title="Database"
              description="View schema"
              href="/admin/database"
              icon="🗄️"
              color="bg-pink-500"
            />
            <QuickActionCard
              title="AI Config"
              description="AI tutor settings"
              href="/admin/ai-config"
              icon="🤖"
              color="bg-cyan-500"
            />
            <QuickActionCard
              title="Settings"
              description="Configure"
              href="#"
              icon="⚙️"
              color="bg-orange-500"
            />
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <StatCard
              title="Total Users"
              value={stats?.totalUsers || 0}
              icon="👥"
              trend="+12%"
              trendUp={true}
            />
            <StatCard
              title="Total Courses"
              value={stats?.totalCourses || 0}
              icon="📚"
              trend="+5%"
              trendUp={true}
            />
            <StatCard
              title="Enrollments"
              value={stats?.totalEnrollments || 0}
              icon="🎓"
              trend="+18%"
              trendUp={true}
            />
            <StatCard
              title="Instructors"
              value={stats?.instructors || 0}
              icon="👨‍🏫"
              trend="+8%"
              trendUp={true}
            />
          </div>

          {/* Secondary Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <MiniStat label="Students" value={stats?.students || 0} />
            <MiniStat label="Admins" value={stats?.admins || 0} />
            <MiniStat label="Published" value={stats?.publishedCourses || 0} />
            <MiniStat label="Drafts" value={stats?.draftCourses || 0} />
          </div>

          {/* Recent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Recent Users */}
            <div className="bg-white rounded-lg shadow">
              <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                <h3 className="text-lg font-semibold text-gray-900">Recent Users</h3>
                <Link
                  href="/admin/users"
                  className="text-indigo-600 hover:text-indigo-900 text-sm font-medium"
                >
                  View All →
                </Link>
              </div>
              <div className="divide-y divide-gray-200">
                {recentUsers.length === 0 ? (
                  <p className="px-6 py-4 text-gray-500">No users found</p>
                ) : (
                  recentUsers.map((user) => (
                    <div key={user.id} className="px-6 py-4 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{user.name}</p>
                        <p className="text-sm text-gray-500">{user.email}</p>
                      </div>
                      <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                        user.role === "admin"
                          ? "bg-red-100 text-red-800"
                          : user.role === "instructor"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-green-100 text-green-800"
                      }`}>
                        {user.role}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Recent Courses */}
            <div className="bg-white rounded-lg shadow">
              <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                <h3 className="text-lg font-semibold text-gray-900">Recent Courses</h3>
                <Link
                  href="/admin/courses"
                  className="text-indigo-600 hover:text-indigo-900 text-sm font-medium"
                >
                  View All →
                </Link>
              </div>
              <div className="divide-y divide-gray-200">
                {recentCourses.length === 0 ? (
                  <p className="px-6 py-4 text-gray-500">No courses found</p>
                ) : (
                  recentCourses.map((course) => (
                    <div key={course.id} className="px-6 py-4">
                      <p className="text-sm font-medium text-gray-900">{course.title}</p>
                      <div className="flex justify-between items-center mt-1">
                        <p className="text-sm text-gray-500">
                          By {course.instructor?.name || "Unknown"}
                        </p>
                        <span className="text-sm text-gray-500">
                          {course.enrollmentCount || 0} students
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function QuickActionCard({
  title,
  description,
  href,
  icon,
  color,
}: {
  title: string;
  description: string;
  href: string;
  icon: string;
  color: string;
}) {
  return (
    <Link
      href={href}
      className="block bg-white rounded-lg shadow hover:shadow-md transition-shadow overflow-hidden"
    >
      <div className={`${color} h-2`}></div>
      <div className="p-4">
        <div className="text-2xl mb-2">{icon}</div>
        <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
        <p className="text-xs text-gray-500 mt-1">{description}</p>
      </div>
    </Link>
  );
}

function StatCard({
  title,
  value,
  icon,
  trend,
  trendUp,
}: {
  title: string;
  value: number;
  icon: string;
  trend: string;
  trendUp: boolean;
}) {
  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">{value.toLocaleString()}</p>
        </div>
        <div className="text-3xl">{icon}</div>
      </div>
      <div className="mt-4 flex items-center">
        <span className={`text-sm font-medium ${trendUp ? "text-green-600" : "text-red-600"}`}>
          {trend}
        </span>
        <span className="text-sm text-gray-500 ml-2">vs last month</span>
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-white rounded-lg shadow p-4 text-center">
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-sm text-gray-500">{label}</p>
    </div>
  );
}
