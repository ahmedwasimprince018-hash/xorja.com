"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { CartDrawer } from "@/components/CartDrawer";

function ResetInner() {
  const sp = useSearchParams();
  const token = sp.get("token") || "";
  const [categories, setCategories] = useState<
    Array<{ id: string; name: string; nameEn: string; slug: string }>
  >([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => setCategories(d.categories || []))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(token ? { token, password } : { email }),
    });
    const data = await res.json();
    if (!res.ok) setErr(data.error || "Request failed");
    else setMsg(data.message || "Processed successfully.");
  };

  return (
    <>
      <SiteHeader categories={categories} />
      <main className="flex-1 container-xorja py-14 max-w-md">
        <div className="rounded-2xl border border-[#E6E0D8] bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-[#141413]">
            {token ? "Set New Password" : "Reset Password"}
          </h1>
          <p className="mt-1 text-xs text-[#68635D]">
            {token
              ? "Enter your new password below."
              : "Enter your registered email address to receive password reset instructions."}
          </p>

          {msg && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
              {msg}
            </div>
          )}
          {err && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              {err}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {token ? (
              <input
                required
                minLength={8}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="New password (min 8 chars)"
                className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm"
              />
            ) : (
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm"
              />
            )}
            <button
              type="submit"
              className="w-full rounded-full bg-[#141413] px-6 py-3 text-sm font-semibold text-white hover:bg-[#8B4513]"
            >
              {token ? "Update Password" : "Request Reset"}
            </button>
          </form>

          <p className="mt-5 text-center text-xs">
            <Link href="/account/login" className="text-[#8B4513] hover:underline">
              Back to Sign In
            </Link>
          </p>
        </div>
      </main>
      <SiteFooter />
      <CartDrawer />
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm">Loading...</div>}>
      <ResetInner />
    </Suspense>
  );
}
