"use client";

import React, { useEffect, useState } from "react";
import { Download, Eye, Printer, Search, X } from "lucide-react";
import { formatPrice } from "@/lib/format";

const ORDER_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "RETURNED",
  "REFUNDED",
];

const PAYMENT_STATUSES = ["UNPAID", "PENDING", "PAID", "FAILED", "REFUNDED"];

export function OrdersPanel({ notify }: { notify: (msg: string, err?: boolean) => void }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [orders, setOrders] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [selected, setSelected] = useState<any | null>(null);

  const [nextStatus, setNextStatus] = useState("PENDING");
  const [nextPaymentStatus, setNextPaymentStatus] = useState("UNPAID");
  const [courierName, setCourierName] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [note, setNote] = useState("");

  const loadOrders = async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    const res = await fetch(`/api/admin/orders?${params.toString()}`);
    if (res.ok) setOrders((await res.json()).orders || []);
  };

  useEffect(() => {
    loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const openOrder = (o: any) => {
    setSelected(o);
    setNextStatus(o.status);
    setNextPaymentStatus(o.paymentStatus);
    setCourierName(o.courierName || "");
    setTrackingNumber(o.trackingNumber || "");
    setNote("");
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const res = await fetch(`/api/admin/orders/${selected.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: nextStatus,
        paymentStatus: nextPaymentStatus,
        courierName,
        trackingNumber,
        note,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Failed to update order", true);
      return;
    }
    notify(`Order ${selected.orderNumber} updated`);
    setSelected(data.order);
    loadOrders();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadOrders()}
              placeholder="Order #, customer, phone..."
              className="rounded-lg border border-stone-300 bg-white py-1.5 pl-3 pr-8 text-xs focus:border-[#8B4513] focus:outline-none"
            />
            <button type="button" onClick={loadOrders} className="absolute right-2 top-2 text-stone-500">
              <Search className="h-3.5 w-3.5" />
            </button>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="ALL">All Statuses</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <a
          href="/api/admin/orders?export=csv"
          download="xorja-orders.csv"
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-stone-50"
        >
          <Download className="h-3.5 w-3.5" /> Export Orders CSV
        </a>
      </div>

      <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-stone-200 bg-stone-50 text-stone-600 uppercase text-[11px]">
            <tr>
              <th className="p-3">Order #</th>
              <th className="p-3">Customer</th>
              <th className="p-3">District</th>
              <th className="p-3">Payment</th>
              <th className="p-3">Status</th>
              <th className="p-3">Total</th>
              <th className="p-3">Date</th>
              <th className="p-3 text-right">Manage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {orders.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-6 text-center text-stone-500">
                  No orders found.
                </td>
              </tr>
            ) : (
              orders.map((o) => (
                <tr key={o.id} className="hover:bg-stone-50/70">
                  <td className="p-3 font-mono font-semibold">{o.orderNumber}</td>
                  <td className="p-3">
                    <p className="font-semibold text-[#141413]">{o.customerName}</p>
                    <p className="text-[11px] text-stone-500">{o.customerPhone}</p>
                  </td>
                  <td className="p-3">{o.district}</td>
                  <td className="p-3">
                    {o.paymentMethod} •{" "}
                    <span className="font-semibold">{o.paymentStatus}</span>
                  </td>
                  <td className="p-3">
                    <span className="rounded-full bg-[#F3EFE9] px-2.5 py-0.5 text-[11px] font-semibold text-[#8B4513]">
                      {o.status}
                    </span>
                  </td>
                  <td className="p-3 font-bold">{formatPrice(o.totalAmount)}</td>
                  <td className="p-3 text-stone-500">
                    {new Date(o.createdAt).toLocaleDateString()}
                  </td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      onClick={() => openOrder(o)}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1 text-[11px] font-semibold hover:bg-stone-100 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" /> View
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Order Detail & Invoice Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5 text-xs">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h3 className="text-base font-bold">Invoice &amp; Order {selected.orderNumber}</h3>
                <p className="text-stone-500">{new Date(selected.createdAt).toLocaleString()}</p>
              </div>
              <div className="flex items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-3 py-1.5 font-medium"
                >
                  <Printer className="h-3.5 w-3.5" /> Print Invoice
                </button>
                <button type="button" onClick={() => setSelected(null)}>
                  <X className="h-5 w-5 text-stone-500" />
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 rounded-xl bg-stone-50 p-4">
              <div>
                <p className="font-semibold text-[#141413]">Customer</p>
                <p>{selected.customerName}</p>
                <p>{selected.customerPhone}</p>
                {selected.customerEmail && <p>{selected.customerEmail}</p>}
              </div>
              <div>
                <p className="font-semibold text-[#141413]">Delivery Address</p>
                <p>{selected.deliveryAddress}</p>
                <p>
                  {selected.city}, {selected.district} {selected.postalCode || ""}
                </p>
                {selected.orderNotes && (
                  <p className="mt-1 italic text-stone-600">Note: {selected.orderNotes}</p>
                )}
              </div>
            </div>

            <div>
              <p className="font-bold mb-2">Line Items</p>
              <table className="w-full border border-stone-200">
                <thead className="bg-stone-50">
                  <tr>
                    <th className="p-2 text-left">Item</th>
                    <th className="p-2 text-right">Qty</th>
                    <th className="p-2 text-right">Price</th>
                    <th className="p-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {selected.items.map((it: any) => (
                    <tr key={it.id}>
                      <td className="p-2">
                        {it.productName} {it.variantLabel ? `(${it.variantLabel})` : ""}
                      </td>
                      <td className="p-2 text-right">{it.quantity}</td>
                      <td className="p-2 text-right">{formatPrice(it.unitPrice)}</td>
                      <td className="p-2 text-right font-semibold">{formatPrice(it.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-3 space-y-1 text-right">
                <p>Subtotal: <strong>{formatPrice(selected.subtotal)}</strong></p>
                {selected.discountAmount > 0 && (
                  <p>Discount: -{formatPrice(selected.discountAmount)}</p>
                )}
                <p>Shipping: <strong>{formatPrice(selected.shippingCost)}</strong></p>
                <p className="text-sm font-bold">Grand Total: {formatPrice(selected.totalAmount)}</p>
              </div>
            </div>

            <form onSubmit={handleUpdate} className="border-t border-stone-200 pt-4 space-y-3 no-print">
              <p className="font-bold">Update Order &amp; Fulfillment</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-medium mb-1">Order Status</label>
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2"
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Payment Status</label>
                  <select
                    value={nextPaymentStatus}
                    onChange={(e) => setNextPaymentStatus(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2"
                  >
                    {PAYMENT_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Courier Name</label>
                  <input
                    value={courierName}
                    onChange={(e) => setCourierName(e.target.value)}
                    placeholder="Steadfast / Pathao / RedX"
                    className="w-full rounded-lg border border-stone-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Tracking Number</label>
                  <input
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2"
                  />
                </div>
              </div>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Status history note (optional)"
                className="w-full rounded-lg border border-stone-300 px-3 py-2"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-lg bg-[#141413] px-5 py-2 font-semibold text-white hover:bg-[#8B4513]"
                >
                  Save Order Update
                </button>
              </div>
            </form>

            {/* Status History */}
            <div className="border-t border-stone-200 pt-3">
              <p className="font-bold mb-2">Status History</p>
              <ul className="space-y-1.5 text-[11px] text-stone-600">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(selected.statusHistory || []).map((h: any) => (
                  <li key={h.id}>
                    <strong>{h.toStatus}</strong> — {h.note} ({h.changedBy},{" "}
                    {new Date(h.createdAt).toLocaleString()})
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
