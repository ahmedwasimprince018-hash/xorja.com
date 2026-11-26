"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PackageSearch, Truck } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { CartDrawer } from "@/components/CartDrawer";
import { formatPrice } from "@/lib/format";

interface TrackedOrder {
  orderNumber: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  trackingNumber: string | null;
  courierName: string | null;
  totalAmount: number;
  city: string;
  district: string;
  createdAt: string;
  items: Array<{
    id: string;
    productName: string;
    variantLabel: string | null;
    quantity: number;
    lineTotal: number;
  }>;
  statusHistory: Array<{
    toStatus: string;
    note: string | null;
    createdAt: string;
  }>;
}

function TrackOrderInner() {
  const sp = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(sp.get("order") || "");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [categories, setCategories] = useState<
    Array<{ id: string; name: string; nameEn: string; slug: string }>
  >([]);

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => setCategories(d.categories || []))
      .catch(() => {});
  }, []);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setOrder(null);
    setLoading(true);
    try {
      const res = await fetch(
        `/api/orders/track?orderNumber=${encodeURIComponent(
          orderNumber.trim()
        )}&phone=${encodeURIComponent(phone.trim())}`
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Order not found");
      } else {
        setOrder(data.order);
      }
    } catch {
      setError("Failed to look up order");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <SiteHeader categories={categories} />
      <main className="flex-1 container-xorja py-12 max-w-2xl">
        <div className="text-center">
          <PackageSearch className="mx-auto h-9 w-9 text-[#8B4513]" />
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#141413]">
            Track Your Order
          </h1>
          <p className="mt-1 text-xs text-[#68635D]">
            Enter your XORJA order number and phone number used at checkout.
          </p>
        </div>

        <form
          onSubmit={handleTrack}
          className="mt-8 rounded-2xl border border-[#E6E0D8] bg-white p-6 space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium mb-1">Order Number *</label>
              <input
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="e.g. XRJ-2026-A1B2C3"
                className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm uppercase focus:border-[#8B4513] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Phone Number *</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full rounded-lg border border-[#E6E0D8] px-3.5 py-2.5 text-sm focus:border-[#8B4513] focus:outline-none"
              />
            </div>
          </div>
          {error && <p className="text-xs text-rose-700 font-medium">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#141413] px-6 py-3 text-sm font-semibold text-white hover:bg-[#8B4513] transition cursor-pointer"
          >
            {loading ? "Checking Status..." : "Track Order"}
          </button>
        </form>

        {order && (
          <div className="mt-8 rounded-2xl border border-[#E6E0D8] bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E0D8] pb-4">
              <div>
                <p className="text-xs text-[#68635D]">Order {order.orderNumber}</p>
                <p className="text-lg font-bold text-[#141413]">{order.status}</p>
              </div>
              <span className="rounded-full bg-[#F3EFE9] px-3.5 py-1 text-xs font-semibold text-[#8B4513]">
                {order.paymentMethod} • {order.paymentStatus}
              </span>
            </div>

            {order.trackingNumber && (
              <div className="flex items-center gap-2 rounded-xl bg-[#FAF9F6] p-3 text-xs">
                <Truck className="h-4 w-4 text-[#8B4513]" />
                <span>
                  Courier: <strong>{order.courierName || "Partner Courier"}</strong> • Tracking:{" "}
                  <strong>{order.trackingNumber}</strong>
                </span>
              </div>
            )}

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#68635D] mb-3">
                Status Timeline
              </h3>
              <ul className="space-y-3 border-l-2 border-[#E6E0D8] pl-4">
                {order.statusHistory.map((h, i) => (
                  <li key={i} className="text-xs">
                    <p className="font-semibold text-[#141413]">{h.toStatus}</p>
                    {h.note && <p className="text-[#68635D]">{h.note}</p>}
                    <p className="text-[11px] text-stone-400">
                      {new Date(h.createdAt).toLocaleString()}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-[#E6E0D8] pt-4 text-xs space-y-1.5">
              {order.items.map((i) => (
                <div key={i.id} className="flex justify-between">
                  <span>
                    {i.productName} × {i.quantity}
                  </span>
                  <span className="font-semibold">{formatPrice(i.lineTotal)}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 font-bold text-sm text-[#141413]">
                <span>Total</span>
                <span>{formatPrice(order.totalAmount)}</span>
              </div>
            </div>
          </div>
        )}
      </main>
      <SiteFooter />
      <CartDrawer />
    </>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm">Loading tracker...</div>}>
      <TrackOrderInner />
    </Suspense>
  );
}
