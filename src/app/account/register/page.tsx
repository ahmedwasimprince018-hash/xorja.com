"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/StoreProvider";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { CartDrawer } from "@/components/CartDrawer";

export default function RegisterPage() {
  const router = useRouter();
  const { refreshCustomer, refreshCart, showToast } = useStore();
  const [categories, setCategories] = useState<
    Array<{ id: string; name: string; nameEn: string; slug: string }>
  >([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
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
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed");
        setLoading(false);
        return;
      }
      await refreshCustomer();
      await refreshCart();
      showToast("Welcome to XORJA!");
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
            Join XORJA
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#141413]">Create Account</h1>
          <p className="mt-1 text-xs text-[#68635D]">
            Save addresses, track orders, and manage your wishlist.
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1">Full Name *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm focus:border-[#8B4513] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Email Address *</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm focus:border-[#8B4513] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Phone Number</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm focus:border-[#8B4513] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Password (min 8 characters) *</label>
              <input
                required
                minLength={8}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm focus:border-[#8B4513] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-[#141413] px-6 py-3 text-sm font-semibold text-white hover:bg-[#8B4513] transition cursor-pointer"
            >
              {loading ? "Creating Account..." : "Create Account"}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#68635D]">
            Already have an account?{" "}
            <Link href="/account/login" className="font-semibold text-[#8B4513] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </main>
      <SiteFooter />
      <CartDrawer />
    </>
  );
}
