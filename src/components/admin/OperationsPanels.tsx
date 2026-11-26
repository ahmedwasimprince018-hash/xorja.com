"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, Download, Upload, Save } from "lucide-react";
import { formatPrice } from "@/lib/format";

type NotifyFn = (msg: string, err?: boolean) => void;

export function CategoriesPanel({ notify }: { notify: NotifyFn }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [categories, setCategories] = useState<any[]>([]);
  const [nameEn, setNameEn] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [sortOrder, setSortOrder] = useState("10");

  const load = async () => {
    const res = await fetch("/api/admin/categories");
    if (res.ok) setCategories((await res.json()).categories || []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const fd = new FormData();
    fd.append("file", f);
    const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const d = await res.json();
    if (res.ok) {
      setImage(d.url);
      notify("Category image uploaded");
    } else notify(d.error || "Upload failed", true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nameEn, name: name || nameEn, description, image, sortOrder: Number(sortOrder) }),
    });
    const d = await res.json();
    if (!res.ok) notify(d.error || "Failed", true);
    else {
      setNameEn("");
      setName("");
      setDescription("");
      setImage("");
      notify("Category created");
      load();
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/admin/categories/${id}`, { method: "DELETE" });
    const d = await res.json();
    if (!res.ok) notify(d.error || "Delete failed", true);
    else {
      notify("Category deleted");
      load();
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12 text-xs">
      <div className="lg:col-span-7 rounded-xl border border-stone-200 bg-white overflow-x-auto">
        <table className="w-full text-left">
          <thead className="border-b border-stone-200 bg-stone-50 uppercase text-[11px] text-stone-600">
            <tr>
              <th className="p-3">Category</th>
              <th className="p-3">Slug</th>
              <th className="p-3">Products</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {categories.map((c) => (
              <tr key={c.id}>
                <td className="p-3 flex items-center gap-2.5">
                  <img
                    src={c.image || "/uploads/xorja/xorja-logo.jpg"}
                    alt=""
                    className="h-8 w-8 rounded object-cover border border-stone-200"
                  />
                  <div>
                    <p className="font-semibold">{c.nameEn}</p>
                    <p className="text-[11px] text-stone-500">{c.name}</p>
                  </div>
                </td>
                <td className="p-3 font-mono text-[11px]">{c.slug}</td>
                <td className="p-3 font-semibold">{c._count?.products || 0}</td>
                <td className="p-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleDelete(c.id)}
                    className="rounded p-1.5 text-stone-500 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form onSubmit={handleCreate} className="lg:col-span-5 rounded-xl border border-stone-200 bg-white p-5 space-y-3 h-fit">
        <h3 className="text-sm font-bold">Add Category</h3>
        <input
          required
          value={nameEn}
          onChange={(e) => setNameEn(e.target.value)}
          placeholder="Category Name (English) *"
          className="w-full rounded-lg border border-stone-300 px-3 py-2"
        />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Category Name (Bengali / Subtitle)"
          className="w-full rounded-lg border border-stone-300 px-3 py-2"
        />
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description"
          className="w-full rounded-lg border border-stone-300 px-3 py-2"
        />
        <div className="flex gap-2 items-center">
          <input
            value={image}
            onChange={(e) => setImage(e.target.value)}
            placeholder="Image URL"
            className="flex-1 rounded-lg border border-stone-300 px-3 py-2"
          />
          <label className="rounded-lg border border-stone-300 px-3 py-2 cursor-pointer hover:bg-stone-50 inline-flex items-center gap-1">
            <Upload className="h-3.5 w-3.5" /> Upload
            <input type="file" accept="image/*" className="hidden" onChange={handleUpload} />
          </label>
        </div>
        <input
          type="number"
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
          placeholder="Sort Order"
          className="w-full rounded-lg border border-stone-300 px-3 py-2"
        />
        <button
          type="submit"
          className="w-full rounded-lg bg-[#141413] px-4 py-2 font-semibold text-white hover:bg-[#8B4513]"
        >
          Create Category
        </button>
      </form>
    </div>
  );
}

export function CustomersPanel({ notify }: { notify: NotifyFn }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [customers, setCustomers] = useState<any[]>([]);
  const [q, setQ] = useState("");

  const load = async () => {
    const res = await fetch(`/api/admin/customers?q=${encodeURIComponent(q)}`);
    if (res.ok) setCustomers((await res.json()).customers || []);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleStatus = async (id: string, isActive: boolean) => {
    const res = await fetch("/api/admin/customers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive }),
    });
    if (res.ok) {
      notify("Customer status updated");
      load();
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && load()}
          placeholder="Search customer name, email, phone..."
          className="w-64 rounded-lg border border-stone-300 bg-white px-3 py-1.5"
        />
        <button
          type="button"
          onClick={load}
          className="rounded-lg bg-[#141413] px-4 py-1.5 font-semibold text-white"
        >
          Search
        </button>
      </div>

      <div className="rounded-xl border border-stone-200 bg-white overflow-x-auto">
        <table className="w-full text-left">
          <thead className="border-b border-stone-200 bg-stone-50 uppercase text-[11px] text-stone-600">
            <tr>
              <th className="p-3">Customer</th>
              <th className="p-3">Phone</th>
              <th className="p-3">Orders</th>
              <th className="p-3">Joined</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {customers.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-stone-500">
                  No registered customers yet.
                </td>
              </tr>
            ) : (
              customers.map((c) => (
                <tr key={c.id}>
                  <td className="p-3">
                    <p className="font-semibold">{c.name}</p>
                    <p className="text-[11px] text-stone-500">{c.email}</p>
                  </td>
                  <td className="p-3">{c.phone || "—"}</td>
                  <td className="p-3 font-semibold">{c.orders?.length || 0}</td>
                  <td className="p-3 text-stone-500">{new Date(c.createdAt).toLocaleDateString()}</td>
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={() => toggleStatus(c.id, !c.isActive)}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer ${
                        c.isActive ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {c.isActive ? "Active" : "Suspended"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function InventoryPanel({ notify }: { notify: NotifyFn }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [products, setProducts] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [logs, setLogs] = useState<any[]>([]);

  const load = async () => {
    const res = await fetch("/api/admin/inventory");
    if (res.ok) {
      const d = await res.json();
      setProducts(d.products || []);
      setLogs(d.logs || []);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const adjust = async (productId: string, delta: number) => {
    const res = await fetch("/api/admin/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, adjustment: delta, reason: "MANUAL_ADJUSTMENT" }),
    });
    if (res.ok) {
      notify("Stock adjusted");
      load();
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12 text-xs">
      <div className="lg:col-span-7 rounded-xl border border-stone-200 bg-white overflow-x-auto">
        <div className="border-b border-stone-200 p-4 font-bold">Stock Levels (Lowest First)</div>
        <table className="w-full text-left">
          <thead className="bg-stone-50 text-[11px] uppercase text-stone-600">
            <tr>
              <th className="p-3">Product</th>
              <th className="p-3">SKU</th>
              <th className="p-3">Stock</th>
              <th className="p-3 text-right">Quick Adjust</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {products.slice(0, 35).map((p) => (
              <tr key={p.id}>
                <td className="p-3 font-medium">{p.nameEn || p.name}</td>
                <td className="p-3 font-mono text-[11px]">{p.sku}</td>
                <td className="p-3">
                  <span
                    className={`rounded-full px-2 py-0.5 font-bold ${
                      p.stock <= 5 ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"
                    }`}
                  >
                    {p.stock}
                  </span>
                </td>
                <td className="p-3 text-right space-x-1">
                  <button
                    type="button"
                    onClick={() => adjust(p.id, -1)}
                    className="rounded border border-stone-300 px-2 py-0.5 hover:bg-stone-100"
                  >
                    -1
                  </button>
                  <button
                    type="button"
                    onClick={() => adjust(p.id, 5)}
                    className="rounded border border-stone-300 px-2 py-0.5 hover:bg-stone-100"
                  >
                    +5
                  </button>
                  <button
                    type="button"
                    onClick={() => adjust(p.id, 20)}
                    className="rounded border border-stone-300 px-2 py-0.5 hover:bg-stone-100"
                  >
                    +20
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="lg:col-span-5 rounded-xl border border-stone-200 bg-white p-4 space-y-3 h-fit">
        <h3 className="font-bold text-sm">Recent Inventory History</h3>
        {logs.length === 0 ? (
          <p className="text-stone-500">No inventory movements recorded yet.</p>
        ) : (
          <ul className="divide-y divide-stone-100 max-h-[500px] overflow-y-auto">
            {logs.map((l) => (
              <li key={l.id} className="py-2 flex justify-between gap-2">
                <div>
                  <p className="font-semibold">{l.product?.nameEn || l.product?.name}</p>
                  <p className="text-[11px] text-stone-500">
                    {l.reason} {l.referenceId ? `(${l.referenceId})` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <span className={l.changeAmount >= 0 ? "text-emerald-700 font-bold" : "text-rose-700 font-bold"}>
                    {l.changeAmount >= 0 ? `+${l.changeAmount}` : l.changeAmount}
                  </span>
                  <p className="text-[11px] text-stone-400">New: {l.newStock}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function CouponsPanel({ notify }: { notify: NotifyFn }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [coupons, setCoupons] = useState<any[]>([]);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState("PERCENTAGE");
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrderAmount, setMinOrderAmount] = useState("0");
  const [usageLimit, setUsageLimit] = useState("");
  const [expiresAt, setExpiresAt] = useState("");

  const load = async () => {
    const res = await fetch("/api/admin/coupons");
    if (res.ok) setCoupons((await res.json()).coupons || []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        discountType,
        discountValue: Number(discountValue),
        minOrderAmount: Number(minOrderAmount || 0),
        usageLimit: usageLimit ? Number(usageLimit) : null,
        expiresAt: expiresAt || null,
      }),
    });
    const d = await res.json();
    if (!res.ok) notify(d.error || "Failed", true);
    else {
      setCode("");
      notify("Coupon created");
      load();
    }
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/admin/coupons?id=${id}`, { method: "DELETE" });
    notify("Coupon deleted");
    load();
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12 text-xs">
      <div className="lg:col-span-7 rounded-xl border border-stone-200 bg-white overflow-x-auto">
        <table className="w-full text-left">
          <thead className="border-b border-stone-200 bg-stone-50 uppercase text-[11px] text-stone-600">
            <tr>
              <th className="p-3">Code</th>
              <th className="p-3">Discount</th>
              <th className="p-3">Min Order</th>
              <th className="p-3">Used</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {coupons.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-stone-500">
                  No coupons created yet.
                </td>
              </tr>
            ) : (
              coupons.map((c) => (
                <tr key={c.id}>
                  <td className="p-3 font-mono font-bold text-[#8B4513]">{c.code}</td>
                  <td className="p-3">
                    {c.discountType === "PERCENTAGE" ? `${c.discountValue}%` : formatPrice(c.discountValue)}
                  </td>
                  <td className="p-3">{formatPrice(c.minOrderAmount)}</td>
                  <td className="p-3">
                    {c.usedCount}
                    {c.usageLimit ? ` / ${c.usageLimit}` : ""}
                  </td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(c.id)}
                      className="text-stone-500 hover:text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <form onSubmit={handleCreate} className="lg:col-span-5 rounded-xl border border-stone-200 bg-white p-5 space-y-3 h-fit">
        <h3 className="text-sm font-bold flex items-center gap-1.5">
          <Plus className="h-4 w-4" /> Create Coupon
        </h3>
        <input
          required
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Code e.g. XORJA10"
          className="w-full rounded-lg border border-stone-300 px-3 py-2 uppercase"
        />
        <div className="grid grid-cols-2 gap-2">
          <select
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value)}
            className="rounded-lg border border-stone-300 bg-white px-3 py-2"
          >
            <option value="PERCENTAGE">Percentage (%)</option>
            <option value="FIXED">Fixed (BDT)</option>
          </select>
          <input
            required
            type="number"
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            placeholder="Value"
            className="rounded-lg border border-stone-300 px-3 py-2"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            value={minOrderAmount}
            onChange={(e) => setMinOrderAmount(e.target.value)}
            placeholder="Min Order (BDT)"
            className="rounded-lg border border-stone-300 px-3 py-2"
          />
          <input
            type="number"
            value={usageLimit}
            onChange={(e) => setUsageLimit(e.target.value)}
            placeholder="Usage Limit"
            className="rounded-lg border border-stone-300 px-3 py-2"
          />
        </div>
        <input
          type="date"
          value={expiresAt}
          onChange={(e) => setExpiresAt(e.target.value)}
          className="w-full rounded-lg border border-stone-300 px-3 py-2"
        />
        <button
          type="submit"
          className="w-full rounded-lg bg-[#141413] px-4 py-2 font-semibold text-white hover:bg-[#8B4513]"
        >
          Create Coupon
        </button>
      </form>
    </div>
  );
}

export function ContentPanel({ notify }: { notify: NotifyFn }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [banners, setBanners] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [pages, setPages] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [messages, setMessages] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [editingPage, setEditingPage] = useState<any | null>(null);

  const load = async () => {
    const res = await fetch("/api/admin/content");
    if (res.ok) {
      const d = await res.json();
      setBanners(d.banners || []);
      setPages(d.pages || []);
      setMessages(d.messages || []);
      if (!editingPage && d.pages?.[0]) setEditingPage(d.pages[0]);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const saveBanner = async (b: any) => {
    const res = await fetch("/api/admin/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "banner", data: b }),
    });
    if (res.ok) {
      notify("Banner saved");
      load();
    }
  };

  const savePage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPage) return;
    const res = await fetch("/api/admin/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "page", data: editingPage }),
    });
    if (res.ok) {
      notify(`Page /${editingPage.slug} saved`);
      load();
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Banners */}
      <div className="rounded-xl border border-stone-200 bg-white p-5 space-y-4">
        <h3 className="text-sm font-bold">Homepage Banners</h3>
        <div className="grid gap-4 md:grid-cols-2">
          {banners.map((b, idx) => (
            <div key={b.id} className="rounded-lg border border-stone-200 p-4 space-y-2">
              <p className="font-bold text-[#8B4513]">{b.placement}</p>
              <input
                value={b.title}
                onChange={(e) => {
                  const next = [...banners];
                  next[idx] = { ...b, title: e.target.value };
                  setBanners(next);
                }}
                className="w-full rounded border border-stone-300 px-2.5 py-1.5"
              />
              <textarea
                rows={2}
                value={b.subtitle}
                onChange={(e) => {
                  const next = [...banners];
                  next[idx] = { ...b, subtitle: e.target.value };
                  setBanners(next);
                }}
                className="w-full rounded border border-stone-300 px-2.5 py-1.5"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={b.ctaText}
                  onChange={(e) => {
                    const next = [...banners];
                    next[idx] = { ...b, ctaText: e.target.value };
                    setBanners(next);
                  }}
                  className="rounded border border-stone-300 px-2.5 py-1.5"
                />
                <input
                  value={b.ctaLink}
                  onChange={(e) => {
                    const next = [...banners];
                    next[idx] = { ...b, ctaLink: e.target.value };
                    setBanners(next);
                  }}
                  className="rounded border border-stone-300 px-2.5 py-1.5"
                />
              </div>
              <button
                type="button"
                onClick={() => saveBanner(b)}
                className="rounded bg-[#141413] px-3 py-1.5 font-semibold text-white hover:bg-[#8B4513]"
              >
                Save Banner
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Editable Pages */}
      <div className="rounded-xl border border-stone-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">Editable Store Pages</h3>
          <div className="flex flex-wrap gap-1.5">
            {pages.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setEditingPage(p)}
                className={`rounded-full px-3 py-1 font-medium cursor-pointer ${
                  editingPage?.slug === p.slug
                    ? "bg-[#141413] text-white"
                    : "border border-stone-300"
                }`}
              >
                /{p.slug}
              </button>
            ))}
          </div>
        </div>
        {editingPage && (
          <form onSubmit={savePage} className="space-y-3">
            <input
              value={editingPage.title}
              onChange={(e) => setEditingPage({ ...editingPage, title: e.target.value })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 font-semibold"
            />
            <textarea
              rows={7}
              value={editingPage.content}
              onChange={(e) => setEditingPage({ ...editingPage, content: e.target.value })}
              className="w-full rounded-lg border border-stone-300 p-3 font-mono text-[11px]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#141413] px-4 py-2 font-semibold text-white hover:bg-[#8B4513]"
            >
              <Save className="h-3.5 w-3.5" /> Save Page
            </button>
          </form>
        )}
      </div>

      {/* Contact Messages */}
      <div className="rounded-xl border border-stone-200 bg-white p-5 space-y-3">
        <h3 className="text-sm font-bold">Customer Contact Inquiries ({messages.length})</h3>
        {messages.length === 0 ? (
          <p className="text-stone-500">No contact inquiries yet.</p>
        ) : (
          <div className="divide-y divide-stone-100">
            {messages.map((m) => (
              <div key={m.id} className="py-2.5 flex justify-between gap-4">
                <div>
                  <p className="font-semibold">
                    {m.name} ({m.email}) {m.phone ? `• ${m.phone}` : ""}
                  </p>
                  <p className="text-stone-600 mt-0.5">{m.message}</p>
                </div>
                <span className="text-[11px] text-stone-400 shrink-0">
                  {new Date(m.createdAt).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function ReportsPanel() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    fetch("/api/admin/reports")
      .then((r) => r.json())
      .then(setData)
      .catch(() => {});
  }, []);

  if (!data) return <p className="text-xs text-stone-500">Loading reports...</p>;
  const s = data.summary;

  return (
    <div className="space-y-6 text-xs">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <p className="text-stone-500">Total Revenue</p>
          <p className="mt-1 text-xl font-bold">{formatPrice(s.totalRevenue)}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <p className="text-stone-500">Total Discounts</p>
          <p className="mt-1 text-xl font-bold">{formatPrice(s.totalDiscounts)}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <p className="text-stone-500">Delivered / Total Orders</p>
          <p className="mt-1 text-xl font-bold">
            {s.deliveredOrders} / {s.totalOrders}
          </p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <p className="text-stone-500">Low Stock Items</p>
          <p className="mt-1 text-xl font-bold">{s.lowStockCount}</p>
        </div>
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-5 space-y-3">
        <h3 className="text-sm font-bold">Export CSV Reports</h3>
        <div className="flex flex-wrap gap-2.5">
          {[
            { id: "sales", label: "Sales & Revenue CSV" },
            { id: "inventory", label: "Inventory CSV" },
            { id: "customers", label: "Customers CSV" },
            { id: "discounts", label: "Discounts & Coupons CSV" },
          ].map((r) => (
            <a
              key={r.id}
              href={`/api/admin/reports?type=${r.id}&format=csv`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 px-3.5 py-2 font-medium hover:bg-stone-50"
            >
              <Download className="h-3.5 w-3.5" /> {r.label}
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SettingsPanel({ notify }: { notify: NotifyFn }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [settings, setSettings] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [caps, setCaps] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d) => {
        setSettings(d.settings);
        setCaps(d.paymentCapabilities || []);
      })
      .catch(() => {});
  }, []);

  if (!settings) return <p className="text-xs text-stone-500">Loading settings...</p>;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    if (res.ok) notify("Store settings updated");
    else notify("Failed to save settings", true);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-3xl text-xs">
      <div className="rounded-xl border border-stone-200 bg-white p-6 space-y-4">
        <h3 className="text-sm font-bold">Store Identity &amp; Contact</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block font-medium mb-1">Store Name</label>
            <input
              value={settings.storeName}
              onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Tagline</label>
            <input
              value={settings.tagline}
              onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Phone / WhatsApp</label>
            <input
              value={settings.phone}
              onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Support Email</label>
            <input
              value={settings.email}
              onChange={(e) => setSettings({ ...settings, email: e.target.value })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Currency</label>
            <input
              value={settings.currency}
              onChange={(e) => setSettings({ ...settings, currency: e.target.value })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Currency Symbol</label>
            <input
              value={settings.currencySymbol}
              onChange={(e) => setSettings({ ...settings, currencySymbol: e.target.value })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Dhaka Delivery Charge (BDT)</label>
            <input
              type="number"
              value={settings.deliveryDhakaCost}
              onChange={(e) => setSettings({ ...settings, deliveryDhakaCost: Number(e.target.value) })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Outside Dhaka Delivery Charge (BDT)</label>
            <input
              type="number"
              value={settings.deliveryOutsideDhakaCost}
              onChange={(e) =>
                setSettings({ ...settings, deliveryOutsideDhakaCost: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-stone-300 px-3 py-2"
            />
          </div>
        </div>
        <div>
          <label className="block font-medium mb-1">Announcement Bar Text</label>
          <input
            value={settings.announcementText}
            onChange={(e) => setSettings({ ...settings, announcementText: e.target.value })}
            className="w-full rounded-lg border border-stone-300 px-3 py-2"
          />
          <label className="mt-2 inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.announcementActive}
              onChange={(e) => setSettings({ ...settings, announcementActive: e.target.checked })}
            />
            Show announcement bar on storefront
          </label>
        </div>
        <button
          type="submit"
          className="rounded-lg bg-[#141413] px-5 py-2 font-semibold text-white hover:bg-[#8B4513]"
        >
          Save Settings
        </button>
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-6 space-y-3">
        <h3 className="text-sm font-bold">Bangladesh Payment Gateways Status</h3>
        {caps.map((g) => (
          <div key={g.id} className="flex items-center justify-between border-b border-stone-100 pb-2">
            <div>
              <p className="font-semibold">{g.label}</p>
              {!g.configured && (
                <p className="text-[11px] text-amber-700">
                  Missing env vars: {g.missingEnvVars.join(", ")}
                </p>
              )}
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                g.configured ? "bg-emerald-100 text-emerald-800" : "bg-stone-200 text-stone-700"
              }`}
            >
              {g.configured ? "Configured" : "Pending Credentials"}
            </span>
          </div>
        ))}
      </div>
    </form>
  );
}
