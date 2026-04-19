"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "../context/AuthContext";
import Navbar from "../components/Navbar";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

interface Course {
  id: string;
  title: string;
  price: number;
  description: string;
}

interface PaymentInstructions {
  method: string;
  steps: string[];
  note: string;
  support: string;
}

export default function PaymentPage() {
  const { user, token } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const courseId = searchParams.get("courseId");

  const [course, setCourse] = useState<Course | null>(null);
  const [method, setMethod] = useState<"telebirr" | "cbe">("telebirr");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [paymentData, setPaymentData] = useState<{
    payment: any;
    instructions: PaymentInstructions;
  } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) {
      router.push("/login");
      return;
    }
    if (courseId) {
      fetchCourse();
    }
  }, [token, courseId]);

  const fetchCourse = async () => {
    try {
      const response = await fetch(`${API_URL}/api/courses/${courseId}`);
      if (response.ok) {
        const data = await response.json();
        setCourse(data);
      } else {
        setError("Course not found");
      }
    } catch (err) {
      setError("Failed to fetch course");
    } finally {
      setLoading(false);
    }
  };

  const initiatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course) return;

    setProcessing(true);
    setError("");

    try {
      const body: any = {
        courseId: course.id,
        method,
      };

      if (method === "telebirr") {
        body.phoneNumber = phoneNumber;
      } else if (method === "cbe") {
        body.accountNumber = accountNumber;
      }

      const response = await fetch(`${API_URL}/api/payments/initiate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      if (response.ok) {
        const data = await response.json();
        setPaymentData(data);
        setError(""); // Clear any previous errors
      } else {
        const data = await response.json();
        setError(data.error || "Failed to initiate payment");
      }
    } catch (err) {
      setError("Failed to initiate payment");
    } finally {
      setProcessing(false);
    }
  };

  const verifyPayment = async () => {
    if (!paymentData) return;

    setProcessing(true);
    try {
      const response = await fetch(`${API_URL}/api/payments/verify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          paymentId: paymentData.payment.id,
        }),
      });

      if (response.ok) {
        alert("Payment verified! You can now enroll in the course.");
        router.push(`/courses`);
      } else {
        const data = await response.json();
        setError(data.error || "Payment verification failed");
      }
    } catch (err) {
      setError("Failed to verify payment");
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <main className="max-w-4xl mx-auto py-6 px-4">
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
            {error || "Course not found"}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <main className="max-w-4xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 sm:px-0">
          <div className="bg-white rounded-lg shadow p-6">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              Complete Your Payment
            </h1>
            <p className="text-gray-600 mb-6">
              Pay for: <span className="font-semibold">{course.title}</span>
            </p>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
                {error}
              </div>
            )}

            {!paymentData ? (
              <form onSubmit={initiatePayment} className="space-y-6">
                {/* Amount Display */}
                <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4">
                  <p className="text-sm text-gray-600">Amount to Pay:</p>
                  <p className="text-3xl font-bold text-indigo-600">
                    {course.price === 0 ? "Free" : `${Number(course.price).toFixed(2)} ETB`}
                  </p>
                </div>

                {/* Payment Method Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-3">
                    Select Payment Method
                  </label>
                  <div className="grid grid-cols-2 gap-4">
                    <button
                      type="button"
                      onClick={() => setMethod("telebirr")}
                      className={`p-4 border-2 rounded-lg flex flex-col items-center ${
                        method === "telebirr"
                          ? "border-indigo-600 bg-indigo-50"
                          : "border-gray-300 hover:border-gray-400"
                      }`}
                    >
                      <span className="text-2xl mb-2">📱</span>
                      <span className="font-medium">Telebirr</span>
                      <span className="text-xs text-gray-500">Mobile Money</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMethod("cbe")}
                      className={`p-4 border-2 rounded-lg flex flex-col items-center ${
                        method === "cbe"
                          ? "border-indigo-600 bg-indigo-50"
                          : "border-gray-300 hover:border-gray-400"
                      }`}
                    >
                      <span className="text-2xl mb-2">🏦</span>
                      <span className="font-medium">CBE</span>
                      <span className="text-xs text-gray-500">Bank Transfer</span>
                    </button>
                  </div>
                </div>

                {/* Phone Number for Telebirr */}
                {method === "telebirr" && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Phone Number (for Telebirr)
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="09XXXXXXXX"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Enter the phone number linked to your Telebirr account
                    </p>
                  </div>
                )}

                {/* Account Number for CBE */}
                {method === "cbe" && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      CBE Account Number (optional)
                    </label>
                    <input
                      type="text"
                      placeholder="1000XXXXXXXXXX"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                )}

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={processing}
                  className="w-full bg-indigo-600 text-white py-3 rounded-md font-medium hover:bg-indigo-700 disabled:opacity-50"
                >
                  {processing ? "Processing..." : "Proceed to Payment"}
                </button>
              </form>
            ) : (
              /* Payment Instructions */
              <div className="space-y-6">
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <p className="text-green-800 font-medium">
                    ✅ Payment initiated successfully!
                  </p>
                  <p className="text-sm text-green-700 mt-1">
                    Reference: {paymentData.payment.reference}
                  </p>
                </div>

                <div className="border rounded-lg p-4">
                  <h3 className="font-semibold text-lg mb-4">
                    Payment Instructions ({paymentData.instructions.method})
                  </h3>
                  
                  <ol className="list-decimal list-inside space-y-2 text-gray-700">
                    {paymentData.instructions.steps.map((step, index) => (
                      <li key={index}>{step}</li>
                    ))}
                  </ol>

                  <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded">
                    <p className="text-sm text-yellow-800">
                      <strong>Note:</strong> {paymentData.instructions.note}
                    </p>
                  </div>

                  <p className="text-sm text-gray-500 mt-4">
                    Support: {paymentData.instructions.support}
                  </p>
                </div>

                <button
                  onClick={verifyPayment}
                  disabled={processing}
                  className="w-full bg-green-600 text-white py-3 rounded-md font-medium hover:bg-green-700 disabled:opacity-50"
                >
                  {processing ? "Verifying..." : "I Have Completed the Payment"}
                </button>

                <button
                  onClick={() => setPaymentData(null)}
                  className="w-full bg-gray-100 text-gray-700 py-2 rounded-md font-medium hover:bg-gray-200"
                >
                  Back to Payment Options
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
