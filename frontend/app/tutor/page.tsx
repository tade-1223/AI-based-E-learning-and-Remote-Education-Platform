"use client";

import { useState, useEffect, useRef } from "react";
import { useAuth } from "../context/AuthContext";
import Navbar from "../components/Navbar";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

interface ChatMessage {
  id: string;
  message: string;
  response: string;
  createdAt: string;
}

export default function TutorPage() {
  const { user, token } = useAuth();
  const [message, setMessage] = useState("");
  const [chats, setChats] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (token) {
      fetchChatHistory();
    }
  }, [token]);

  useEffect(() => {
    scrollToBottom();
  }, [chats]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const fetchChatHistory = async () => {
    try {
      const response = await fetch(`${API_URL}/api/ai/chat-history`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setChats(data);
      }
    } catch (err) {
      console.error("Failed to fetch chat history");
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !token) return;

    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/api/ai/tutor`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message }),
      });

      if (response.ok) {
        const data = await response.json();
        setChats((prev) => [
          ...prev,
          {
            id: Date.now().toString(),
            message: message,
            response: data.response,
            createdAt: new Date().toISOString(),
          },
        ]);
        setMessage("");
      } else {
        const data = await response.json();
        setError(data.error || "Failed to get response");
      }
    } catch (err) {
      setError("Failed to send message");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <main className="max-w-4xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 sm:px-0">
          <div className="bg-white rounded-lg shadow h-[calc(100vh-200px)] flex flex-col">
            {/* Header */}
            <div className="px-6 py-4 border-b border-gray-200">
              <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                <span>🤖</span> AI Tutor
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                Ask anything about your courses. I'm here to help 24/7!
              </p>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {chats.length === 0 && (
                <div className="text-center text-gray-500 py-12">
                  <p className="text-lg mb-2">Welcome to AI Tutor!</p>
                  <p>Ask me anything about your studies.</p>
                  <div className="mt-6 flex flex-wrap gap-2 justify-center">
                    {[
                      "Explain the Pythagorean theorem",
                      "Help me understand recursion",
                      "What is machine learning?",
                      "Explain database normalization",
                    ].map((suggestion) => (
                      <button
                        key={suggestion}
                        onClick={() => setMessage(suggestion)}
                        className="px-3 py-1 bg-gray-100 hover:bg-gray-200 rounded-full text-sm text-gray-700"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {chats.map((chat) => (
                <div key={chat.id} className="space-y-3">
                  {/* User message */}
                  <div className="flex justify-end">
                    <div className="bg-indigo-600 text-white rounded-lg px-4 py-2 max-w-[80%]">
                      {chat.message}
                    </div>
                  </div>
                  {/* AI response */}
                  <div className="flex justify-start">
                    <div className="bg-gray-100 text-gray-900 rounded-lg px-4 py-2 max-w-[80%]">
                      <span className="text-xs text-gray-500 block mb-1">AI Tutor</span>
                      {chat.response}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            {error && (
              <div className="mx-6 mb-2 bg-red-50 border border-red-200 text-red-700 px-4 py-2 rounded text-sm">
                {error}
              </div>
            )}

            <form onSubmit={sendMessage} className="p-4 border-t border-gray-200">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Type your question..."
                  disabled={loading}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  disabled={loading || !message.trim()}
                  className="bg-indigo-600 text-white px-6 py-2 rounded-md font-medium hover:bg-indigo-700 disabled:opacity-50"
                >
                  {loading ? "..." : "Send"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
