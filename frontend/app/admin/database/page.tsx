"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthContext";
import Navbar from "../../components/Navbar";
import Link from "next/link";

// Database models from schema.prisma
const models = [
  {
    name: "User",
    fields: [
      { name: "id", type: "String", isId: true },
      { name: "email", type: "String", isUnique: true },
      { name: "password", type: "String" },
      { name: "name", type: "String" },
      { name: "role", type: "UserRole" },
      { name: "verified", type: "Boolean", default: "false" },
      { name: "avatarUrl", type: "String?" },
      { name: "bio", type: "String?" },
      { name: "createdAt", type: "DateTime" },
      { name: "updatedAt", type: "DateTime" },
    ],
    relations: ["courses", "enrollments", "payments", "liveClasses"],
    color: "bg-blue-500",
  },
  {
    name: "Course",
    fields: [
      { name: "id", type: "String", isId: true },
      { name: "title", type: "String" },
      { name: "description", type: "String?" },
      { name: "category", type: "String" },
      { name: "difficulty", type: "CourseDifficulty" },
      { name: "price", type: "Decimal", default: "0" },
      { name: "published", type: "Boolean", default: "false" },
      { name: "enrollmentCount", type: "Int", default: "0" },
      { name: "instructorId", type: "String" },
      { name: "createdAt", type: "DateTime" },
    ],
    relations: ["instructor", "modules", "enrollments", "liveClasses"],
    color: "bg-green-500",
  },
  {
    name: "Module",
    fields: [
      { name: "id", type: "String", isId: true },
      { name: "title", type: "String" },
      { name: "description", type: "String?" },
      { name: "orderIndex", type: "Int", default: "0" },
      { name: "courseId", type: "String" },
      { name: "createdAt", type: "DateTime" },
    ],
    relations: ["course", "lessons"],
    color: "bg-yellow-500",
  },
  {
    name: "Lesson",
    fields: [
      { name: "id", type: "String", isId: true },
      { name: "title", type: "String" },
      { name: "contentType", type: "String" },
      { name: "contentUrl", type: "String?" },
      { name: "duration", type: "Int?" },
      { name: "orderIndex", type: "Int", default: "0" },
      { name: "moduleId", type: "String" },
      { name: "createdAt", type: "DateTime" },
    ],
    relations: ["module", "progress"],
    color: "bg-orange-500",
  },
  {
    name: "Enrollment",
    fields: [
      { name: "id", type: "String", isId: true },
      { name: "status", type: "EnrollmentStatus", default: "active" },
      { name: "progress", type: "Decimal", default: "0" },
      { name: "studentId", type: "String" },
      { name: "courseId", type: "String" },
      { name: "createdAt", type: "DateTime" },
    ],
    relations: ["student", "course", "payments"],
    color: "bg-purple-500",
  },
  {
    name: "Payment",
    fields: [
      { name: "id", type: "String", isId: true },
      { name: "amount", type: "Decimal" },
      { name: "status", type: "PaymentStatus", default: "pending" },
      { name: "method", type: "PaymentMethod", default: "telebirr" },
      { name: "userId", type: "String" },
      { name: "courseId", type: "String" },
      { name: "createdAt", type: "DateTime" },
    ],
    relations: ["user", "course", "enrollment"],
    color: "bg-pink-500",
  },
  {
    name: "Quiz",
    fields: [
      { name: "id", type: "String", isId: true },
      { name: "title", type: "String" },
      { name: "maxAttempts", type: "Int", default: "1" },
      { name: "passingScore", type: "Decimal", default: "60" },
      { name: "proctored", type: "Boolean", default: "false" },
      { name: "timeLimit", type: "Int?" },
      { name: "courseId", type: "String" },
      { name: "createdAt", type: "DateTime" },
    ],
    relations: ["course", "questions", "attempts"],
    color: "bg-red-500",
  },
  {
    name: "Question",
    fields: [
      { name: "id", type: "String", isId: true },
      { name: "type", type: "QuestionType" },
      { name: "question", type: "String" },
      { name: "options", type: "String[]" },
      { name: "correctAnswer", type: "String" },
      { name: "points", type: "Int", default: "1" },
      { name: "quizId", type: "String" },
    ],
    relations: ["quiz", "answers"],
    color: "bg-indigo-500",
  },
  {
    name: "LiveClass",
    fields: [
      { name: "id", type: "String", isId: true },
      { name: "title", type: "String" },
      { name: "description", type: "String?" },
      { name: "roomId", type: "String", isUnique: true },
      { name: "status", type: "LiveClassStatus", default: "scheduled" },
      { name: "scheduledAt", type: "DateTime?" },
      { name: "maxParticipants", type: "Int", default: "100" },
      { name: "allowChat", type: "Boolean", default: "true" },
      { name: "recordSession", type: "Boolean", default: "false" },
      { name: "instructorId", type: "String" },
      { name: "courseId", type: "String?" },
      { name: "createdAt", type: "DateTime" },
    ],
    relations: ["instructor", "course", "participants", "chats"],
    color: "bg-cyan-500",
  },
  {
    name: "Certificate",
    fields: [
      { name: "id", type: "String", isId: true },
      { name: "userId", type: "String" },
      { name: "courseId", type: "String" },
      { name: "issuedAt", type: "DateTime" },
      { name: "pdfUrl", type: "String" },
      { name: "template", type: "String", default: "default" },
    ],
    relations: ["user", "course"],
    color: "bg-emerald-500",
  },
];

const enums = [
  { name: "UserRole", values: ["student", "instructor", "admin"] },
  { name: "CourseDifficulty", values: ["beginner", "intermediate", "advanced"] },
  { name: "EnrollmentStatus", values: ["active", "completed", "dropped"] },
  { name: "PaymentStatus", values: ["pending", "completed", "failed", "refunded"] },
  { name: "PaymentMethod", values: ["telebirr", "cbe", "card"] },
  { name: "QuestionType", values: ["multiple_choice", "true_false", "short_answer", "essay"] },
  { name: "LiveClassStatus", values: ["scheduled", "live", "ended", "cancelled"] },
];

export default function DatabaseSchemaPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedModel, setSelectedModel] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!user || user.role !== "admin") {
    router.push("/login");
    return null;
  }

  const filteredModels = models.filter(
    (model) =>
      model.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      model.fields.some((f) =>
        f.name.toLowerCase().includes(searchQuery.toLowerCase())
      )
  );

  const selectedModelData = models.find((m) => m.name === selectedModel);

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Header */}
        <div className="mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
                Database Schema
              </h1>
              <p className="text-gray-600 mt-1 text-sm sm:text-base">
                View all Prisma models and their relationships
              </p>
            </div>
            <div className="flex gap-2">
              <Link
                href="/admin"
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition text-sm font-medium"
              >
                ← Back to Admin
              </Link>
            </div>
          </div>

          {/* Search */}
          <div className="mt-6">
            <div className="relative max-w-md">
              <input
                type="text"
                placeholder="Search models or fields..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-4 py-2 pl-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
              <svg
                className="absolute left-3 top-2.5 h-5 w-5 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-lg shadow p-4">
            <p className="text-sm text-gray-600">Total Models</p>
            <p className="text-2xl font-bold text-gray-900">{models.length}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <p className="text-sm text-gray-600">Enums</p>
            <p className="text-2xl font-bold text-gray-900">{enums.length}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <p className="text-sm text-gray-600">Total Fields</p>
            <p className="text-2xl font-bold text-gray-900">
              {models.reduce((acc, m) => acc + m.fields.length, 0)}
            </p>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <p className="text-sm text-gray-600">Relations</p>
            <p className="text-2xl font-bold text-gray-900">
              {models.reduce((acc, m) => acc + m.relations.length, 0)}
            </p>
          </div>
        </div>

        {/* Models Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredModels.map((model) => (
            <div
              key={model.name}
              onClick={() => setSelectedModel(model.name)}
              className="bg-white rounded-lg shadow hover:shadow-lg transition cursor-pointer overflow-hidden"
            >
              {/* Header */}
              <div className={`${model.color} px-4 py-3`}>
                <h3 className="text-white font-semibold text-lg">{model.name}</h3>
                <p className="text-white/80 text-xs">
                  {model.fields.length} fields • {model.relations.length} relations
                </p>
              </div>

              {/* Fields Preview */}
              <div className="p-4">
                <div className="space-y-1">
                  {model.fields.slice(0, 5).map((field) => (
                    <div
                      key={field.name}
                      className="flex items-center justify-between text-sm"
                    >
                      <span className="text-gray-700 font-medium">
                        {field.name}
                      </span>
                      <span className="text-gray-500 text-xs">{field.type}</span>
                    </div>
                  ))}
                  {model.fields.length > 5 && (
                    <p className="text-xs text-gray-400 text-center mt-2">
                      +{model.fields.length - 5} more fields
                    </p>
                  )}
                </div>

                {/* Relations Tags */}
                <div className="mt-3 flex flex-wrap gap-1">
                  {model.relations.slice(0, 3).map((rel) => (
                    <span
                      key={rel}
                      className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full"
                    >
                      {rel}
                    </span>
                  ))}
                  {model.relations.length > 3 && (
                    <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full">
                      +{model.relations.length - 3}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Enums Section */}
        <div className="mt-12">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Enums</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {enums.map((enumItem) => (
              <div
                key={enumItem.name}
                className="bg-white rounded-lg shadow p-4 border-l-4 border-indigo-500"
              >
                <h3 className="font-semibold text-gray-900 mb-2">
                  {enumItem.name}
                </h3>
                <div className="flex flex-wrap gap-1">
                  {enumItem.values.map((val) => (
                    <span
                      key={val}
                      className="px-2 py-1 bg-indigo-50 text-indigo-700 text-xs rounded"
                    >
                      {val}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Model Detail Modal */}
        {selectedModelData && (
          <div
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
            onClick={() => setSelectedModel(null)}
          >
            <div
              className="bg-white rounded-lg max-w-2xl w-full max-h-[80vh] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className={`${selectedModelData.color} px-6 py-4`}>
                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-bold text-white">
                    {selectedModelData.name}
                  </h2>
                  <button
                    onClick={() => setSelectedModel(null)}
                    className="text-white/80 hover:text-white"
                  >
                    ✕
                  </button>
                </div>
                <p className="text-white/80 text-sm mt-1">
                  model {selectedModelData.name} {"{"}...{"}"}
                </p>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto max-h-[60vh]">
                {/* All Fields */}
                <h3 className="font-semibold text-gray-900 mb-3">Fields</h3>
                <div className="space-y-2">
                  {selectedModelData.fields.map((field) => (
                    <div
                      key={field.name}
                      className="flex items-center justify-between p-2 bg-gray-50 rounded"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-gray-900">
                          {field.name}
                        </span>
                        {field.isId && (
                          <span className="px-2 py-0.5 bg-yellow-100 text-yellow-700 text-xs rounded">
                            @id
                          </span>
                        )}
                        {field.isUnique && (
                          <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded">
                            @unique
                          </span>
                        )}
                        {field.default && (
                          <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded">
                            @default({field.default})
                          </span>
                        )}
                      </div>
                      <span className="text-gray-600 text-sm">{field.type}</span>
                    </div>
                  ))}
                </div>

                {/* Relations */}
                {selectedModelData.relations.length > 0 && (
                  <>
                    <h3 className="font-semibold text-gray-900 mt-6 mb-3">
                      Relations
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {selectedModelData.relations.map((rel) => (
                        <span
                          key={rel}
                          className="px-3 py-1 bg-indigo-100 text-indigo-700 rounded-full text-sm"
                        >
                          {rel}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
