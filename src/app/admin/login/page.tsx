"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials");
        setLoading(false);
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch {
      setError("Network error");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#141413] px-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <img
            src="/uploads/xorja/xorja-logo.jpg"
            alt="XORJA"
            className="h-10 w-10 rounded-full object-cover border border-[#E6E0D8]"
          />
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B4513]">
              XORJA Admin
            </p>
            <h1 className="text-lg font-bold text-[#141413]">Administration Sign In</h1>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Admin Email</label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@xorja.com"
              className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2 text-sm focus:border-[#8B4513] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Password</label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2 text-sm focus:border-[#8B4513] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#141413] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#8B4513] transition cursor-pointer"
          >
            <Lock className="h-4 w-4" />
            {loading ? "Signing In..." : "Sign In to Dashboard"}
          </button>
        </form>

        <div className="mt-6 border-t border-[#E6E0D8] pt-4 text-center">
          <Link href="/" className="text-xs text-[#68635D] hover:text-[#141413]">
            ← Return to XORJA Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
