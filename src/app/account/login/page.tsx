"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/StoreProvider";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { CartDrawer } from "@/components/CartDrawer";

export default function LoginPage() {
  const router = useRouter();
  const { refreshCustomer, refreshCart, showToast } = useStore();
  const [categories, setCategories] = useState<
    Array<{ id: string; name: string; nameEn: string; slug: string }>
  >([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => setCategories(d.categories || []))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed");
        setLoading(false);
        return;
      }
      await refreshCustomer();
      await refreshCart();
      showToast("Signed in to XORJA");
      router.push("/account");
    } catch {
      setError("Network error");
      setLoading(false);
    }
  };

  return (
    <>
      <SiteHeader categories={categories} />
      <main className="flex-1 container-xorja py-14 max-w-md">
        <div className="rounded-2xl border border-[#E6E0D8] bg-white p-8 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B4513]">
            XORJA Account
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#141413]">Sign In</h1>
          <p className="mt-1 text-xs text-[#68635D]">
            Access your orders, wishlist, and saved addresses.
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1">Email Address</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm focus:border-[#8B4513] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Password</label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm focus:border-[#8B4513] focus:outline-none"
              />
            </div>
            <div className="text-right">
              <Link href="/account/reset-password" className="text-xs text-[#8B4513] hover:underline">
                Forgot password?
              </Link>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-[#141413] px-6 py-3 text-sm font-semibold text-white hover:bg-[#8B4513] transition cursor-pointer"
            >
              {loading ? "Signing In..." : "Sign In"}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#68635D]">
            New to XORJA?{" "}
            <Link href="/account/register" className="font-semibold text-[#8B4513] hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </main>
      <SiteFooter />
      <CartDrawer />
    </>
  );
}
