"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthContext";
import Navbar from "../../components/Navbar";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

export default function AIConfigPage() {
  const { user, token, loading } = useAuth();
  const router = useRouter();
  const [aiStatus, setAiStatus] = useState({ status: "unknown", message: "" });
  const [isLoading, setIsLoading] = useState(false);
  const [config, setConfig] = useState({
    responseStyle: "educational",
    enableQuizzes: true,
    enableCodeHelp: true,
    maxResponseLength: "medium",
    enableForStudents: true,
    enableForInstructors: true,
  });

  useEffect(() => {
    if (!loading && (!user || user.role !== "admin")) {
      router.push("/login");
      return;
    }
    if (user?.role === "admin") {
      checkAIStatus();
      loadConfig();
    }
  }, [user, loading, router]);

  const loadConfig = async () => {
    try {
      const response = await fetch(`${API_URL}/api/settings/ai-config`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        if (data.config) {
          setConfig((prev) => ({ ...prev, ...data.config }));
        }
      }
    } catch (error) {
      console.error("Failed to load config:", error);
    }
  };

  const checkAIStatus = async () => {
    try {
      const response = await fetch(`${API_URL}/api/ai/status`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setAiStatus(data);
      }
    } catch (error) {
      setAiStatus({ status: "offline", message: "AI service is offline" });
    }
  };

  const handleSave = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/settings/ai-config`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(config),
      });
      if (response.ok) {
        alert("AI configuration saved successfully!");
      } else {
        alert("Failed to save configuration");
      }
    } catch (error) {
      alert("Error saving configuration");
    } finally {
      setIsLoading(false);
    }
  };

  const testAI = async () => {
    try {
      const response = await fetch(`${API_URL}/api/ai/test`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message: "What is an algorithm?" }),
      });
      if (response.ok) {
        const data = await response.json();
        alert(`AI Test Response:\n\n${data.response?.substring(0, 200)}...`);
      } else {
        alert("AI test failed");
      }
    } catch (error) {
      alert("Cannot connect to AI service");
    }
  };

  if (loading) {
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

      <main className="max-w-4xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 sm:px-0">
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-gray-900">AI Configuration</h1>
            <p className="text-gray-600 mt-1">
              Configure and manage AI tutor settings
            </p>
          </div>

          {/* AI Service Status */}
          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              🤖 AI Service Status
            </h2>
            <div className="flex items-center space-x-4">
              <div
                className={`w-4 h-4 rounded-full ${
                  aiStatus.status === "online"
                    ? "bg-green-500"
                    : aiStatus.status === "offline"
                    ? "bg-red-500"
                    : "bg-yellow-500"
                }`}
              ></div>
              <span className="text-gray-700">
                Status: <span className="font-semibold capitalize">{aiStatus.status}</span>
              </span>
              <button
                onClick={checkAIStatus}
                className="text-indigo-600 hover:text-indigo-900 text-sm font-medium"
              >
                Refresh
              </button>
              <button
                onClick={testAI}
                className="bg-indigo-600 text-white px-4 py-2 rounded text-sm hover:bg-indigo-700"
              >
                Test AI
              </button>
            </div>
            {aiStatus.message && (
              <p className="text-sm text-gray-500 mt-2">{aiStatus.message}</p>
            )}
          </div>

          {/* Configuration Settings */}
          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              ⚙️ Response Settings
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Response Style
                </label>
                <select
                  value={config.responseStyle}
                  onChange={(e) =>
                    setConfig({ ...config, responseStyle: e.target.value })
                  }
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="educational">Educational (Detailed)</option>
                  <option value="concise">Concise (Brief)</option>
                  <option value="conversational">Conversational (Friendly)</option>
                  <option value="technical">Technical (Advanced)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Max Response Length
                </label>
                <select
                  value={config.maxResponseLength}
                  onChange={(e) =>
                    setConfig({ ...config, maxResponseLength: e.target.value })
                  }
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="short">Short (1-2 paragraphs)</option>
                  <option value="medium">Medium (3-4 paragraphs)</option>
                  <option value="long">Long (5+ paragraphs)</option>
                </select>
              </div>

              <div className="flex items-center space-x-4">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={config.enableQuizzes}
                    onChange={(e) =>
                      setConfig({ ...config, enableQuizzes: e.target.checked })
                    }
                    className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                  />
                  <span className="ml-2 text-sm text-gray-700">
                    Enable Quiz Generation
                  </span>
                </label>
              </div>

              <div className="flex items-center space-x-4">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={config.enableCodeHelp}
                    onChange={(e) =>
                      setConfig({ ...config, enableCodeHelp: e.target.checked })
                    }
                    className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                  />
                  <span className="ml-2 text-sm text-gray-700">
                    Enable Code Help & Examples
                  </span>
                </label>
              </div>
            </div>

            <hr className="my-6 border-gray-200" />

            <h3 className="text-md font-semibold text-gray-900 mb-4">
              👥 Role-Based Access Control
            </h3>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900">Students</p>
                  <p className="text-sm text-gray-500">Allow students to access AI Tutor</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.enableForStudents}
                    onChange={(e) =>
                      setConfig({ ...config, enableForStudents: e.target.checked })
                    }
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                </label>
              </div>

              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900">Instructors</p>
                  <p className="text-sm text-gray-500">Allow instructors to access AI Tutor</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.enableForInstructors}
                    onChange={(e) =>
                      setConfig({ ...config, enableForInstructors: e.target.checked })
                    }
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                </label>
              </div>
            </div>

            <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <p className="text-sm text-yellow-800">
                <span className="font-semibold">Note:</span> Disabling access will hide the AI Tutor from the dashboard for that role. Admins always have access to AI Configuration.
              </p>
            </div>

            <div className="mt-6">
              <button
                onClick={handleSave}
                disabled={isLoading}
                className="bg-indigo-600 text-white px-6 py-2 rounded-md hover:bg-indigo-700 disabled:opacity-50"
              >
                {isLoading ? "Saving..." : "Save Configuration"}
              </button>
            </div>
          </div>

          {/* AI Service Info */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              ℹ️ AI Service Information
            </h2>
            <div className="space-y-2 text-sm text-gray-600">
              <p>
                <span className="font-medium">Service URL:</span>{" "}
                http://localhost:8000
              </p>
              <p>
                <span className="font-medium">Backend:</span> Python FastAPI
              </p>
              <p>
                <span className="font-medium">Features:</span> Tutoring, Quiz
                Generation, Code Help, Study Guides
              </p>
              <p className="mt-4 text-gray-500">
                To restart the AI service, run: <code className="bg-gray-100 px-2 py-1 rounded">python main.py</code> in the ai-service directory
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
