"use client";

import React, { useEffect, useState } from "react";
import { Plus, Copy, Edit, Trash2, Upload, Download, Search, X } from "lucide-react";
import { formatPrice } from "@/lib/format";

export function ProductsPanel({ notify }: { notify: (msg: string, err?: boolean) => void }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [products, setProducts] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [categories, setCategories] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [editing, setEditing] = useState<any | null>(null);

  // Form state
  const [name, setName] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [sku, setSku] = useState("");
  const [slug, setSlug] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [regularPrice, setRegularPrice] = useState("0");
  const [salePrice, setSalePrice] = useState("");
  const [priceAvailable, setPriceAvailable] = useState(true);
  const [stock, setStock] = useState("10");
  const [shortDescription, setShortDescription] = useState("");
  const [description, setDescription] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [newImageUrl, setNewImageUrl] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [isNewArrival, setIsNewArrival] = useState(false);
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [isPublished, setIsPublished] = useState(true);
  const [freeDelivery, setFreeDelivery] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (catFilter) params.set("categoryId", catFilter);
    const [pRes, cRes] = await Promise.all([
      fetch(`/api/admin/products?${params.toString()}`),
      fetch("/api/admin/categories"),
    ]);
    if (pRes.ok) setProducts((await pRes.json()).products || []);
    if (cRes.ok) {
      const cats = (await cRes.json()).categories || [];
      setCategories(cats);
      if (!categoryId && cats[0]) setCategoryId(cats[0].id);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catFilter]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setNameEn("");
    setSku(`XRJ-${Date.now().toString().slice(-5)}`);
    setSlug("");
    setCategoryId(categories[0]?.id || "");
    setRegularPrice("0");
    setSalePrice("");
    setPriceAvailable(true);
    setStock("10");
    setShortDescription("");
    setDescription("");
    setSeoTitle("");
    setSeoDescription("");
    setImages([]);
    setIsFeatured(false);
    setIsNewArrival(true);
    setIsBestSeller(false);
    setIsPublished(true);
    setFreeDelivery(false);
    setModalOpen(true);
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const openEdit = (p: any) => {
    setEditing(p);
    setName(p.name || "");
    setNameEn(p.nameEn || "");
    setSku(p.sku || "");
    setSlug(p.slug || "");
    setCategoryId(p.categoryId || "");
    setRegularPrice(String(p.regularPrice ?? 0));
    setSalePrice(p.salePrice !== null && p.salePrice !== undefined ? String(p.salePrice) : "");
    setPriceAvailable(Boolean(p.priceAvailable));
    setStock(String(p.stock ?? 0));
    setShortDescription(p.shortDescription || "");
    setDescription(p.description || "");
    setSeoTitle(p.seoTitle || "");
    setSeoDescription(p.seoDescription || "");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    setImages((p.images || []).map((i: any) => i.url));
    setIsFeatured(Boolean(p.isFeatured));
    setIsNewArrival(Boolean(p.isNewArrival));
    setIsBestSeller(Boolean(p.isBestSeller));
    setIsPublished(Boolean(p.isPublished));
    setFreeDelivery(Boolean(p.freeDelivery));
    setModalOpen(true);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const data = await res.json();
    setUploading(false);
    if (!res.ok) {
      notify(data.error || "Upload failed", true);
    } else {
      setImages((prev) => [...prev, data.url]);
      notify("Image uploaded");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name,
      nameEn: nameEn || name,
      sku,
      slug: slug || undefined,
      categoryId,
      regularPrice: Number(regularPrice || 0),
      salePrice: salePrice ? Number(salePrice) : null,
      priceAvailable,
      stock: Number(stock || 0),
      shortDescription,
      description,
      seoTitle: seoTitle || undefined,
      seoDescription: seoDescription || undefined,
      images,
      isFeatured,
      isNewArrival,
      isBestSeller,
      isPublished,
      freeDelivery,
    };

    const res = await fetch(
      editing ? `/api/admin/products/${editing.id}` : "/api/admin/products",
      {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Failed to save product", true);
      return;
    }
    notify(editing ? "Product updated" : "Product created");
    setModalOpen(false);
    loadData();
  };

  const handleDuplicate = async (id: string) => {
    const res = await fetch(`/api/admin/products/${id}/duplicate`, { method: "POST" });
    if (res.ok) {
      notify("Product duplicated");
      loadData();
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this product permanently?")) return;
    const res = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Product deleted");
      loadData();
    }
  };

  const handleTogglePublish = async (id: string, nextVal: boolean) => {
    const res = await fetch(`/api/admin/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: nextVal }),
    });
    if (res.ok) {
      notify(nextVal ? "Product published" : "Product unpublished");
      loadData();
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed.products || [];
      const res = await fetch("/api/admin/products/import-export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ products: list }),
      });
      const data = await res.json();
      if (res.ok) {
        notify(`Imported ${data.imported} products`);
        loadData();
      } else {
        notify(data.error || "Import failed", true);
      }
    } catch {
      notify("Invalid JSON import file", true);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadData()}
              placeholder="Search name, SKU..."
              className="rounded-lg border border-stone-300 bg-white py-1.5 pl-3 pr-8 text-xs focus:border-[#8B4513] focus:outline-none"
            />
            <button
              type="button"
              onClick={loadData}
              className="absolute right-2 top-2 text-stone-500"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameEn}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/admin/products/import-export?format=csv"
            download="xorja-products.csv"
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-stone-50"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </a>
          <label className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-stone-50 cursor-pointer">
            <Upload className="h-3.5 w-3.5" /> Import JSON
            <input type="file" accept=".json" className="hidden" onChange={handleImportJson} />
          </label>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#141413] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#8B4513] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add Product
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-stone-200 bg-stone-50 text-stone-600 uppercase text-[11px]">
            <tr>
              <th className="p-3">Product</th>
              <th className="p-3">SKU</th>
              <th className="p-3">Category</th>
              <th className="p-3">Price</th>
              <th className="p-3">Stock</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-stone-500">
                  Loading products...
                </td>
              </tr>
            ) : (
              products.map((p) => (
                <tr key={p.id} className="hover:bg-stone-50/70">
                  <td className="p-3">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={p.images?.[0]?.url || "/uploads/xorja/xorja-logo.jpg"}
                        alt=""
                        className="h-9 w-9 rounded-md object-cover border border-stone-200"
                      />
                      <div className="max-w-[220px]">
                        <p className="font-semibold text-[#141413] truncate">
                          {p.nameEn || p.name}
                        </p>
                        <p className="text-[11px] text-stone-500 truncate">/{p.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-3 font-mono text-[11px]">{p.sku}</td>
                  <td className="p-3">{p.category?.nameEn}</td>
                  <td className="p-3 font-semibold">
                    {p.priceAvailable
                      ? formatPrice(p.salePrice || p.regularPrice)
                      : "Unset"}
                  </td>
                  <td className="p-3">
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        p.stock <= 0
                          ? "bg-rose-100 text-rose-700"
                          : p.stock <= 5
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-700"
                      }`}
                    >
                      {p.stock}
                    </span>
                  </td>
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={() => handleTogglePublish(p.id, !p.isPublished)}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer ${
                        p.isPublished
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-stone-200 text-stone-700"
                      }`}
                    >
                      {p.isPublished ? "Published" : "Draft"}
                    </button>
                  </td>
                  <td className="p-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        title="Edit"
                        className="rounded p-1.5 text-stone-600 hover:bg-stone-100 hover:text-[#141413]"
                      >
                        <Edit className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(p.id)}
                        title="Duplicate"
                        className="rounded p-1.5 text-stone-600 hover:bg-stone-100 hover:text-[#141413]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p.id)}
                        title="Delete"
                        className="rounded p-1.5 text-stone-600 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3 mb-4">
              <h3 className="text-base font-bold">
                {editing ? "Edit Product" : "Add New Product"}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5 text-stone-500" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-medium mb-1">Title (English) *</label>
                  <input
                    required
                    value={nameEn}
                    onChange={(e) => setNameEn(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Title (Display / Bengali) *</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block font-medium mb-1">SKU *</label>
                  <input
                    required
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Slug</label>
                  <input
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="auto-generated"
                    className="w-full rounded-lg border border-stone-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Category *</label>
                  <select
                    required
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block font-medium mb-1">Regular Price (BDT)</label>
                  <input
                    type="number"
                    min="0"
                    value={regularPrice}
                    onChange={(e) => setRegularPrice(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Sale Price (BDT)</label>
                  <input
                    type="number"
                    min="0"
                    value={salePrice}
                    onChange={(e) => setSalePrice(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-lg border border-stone-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Stock Quantity</label>
                  <input
                    type="number"
                    min="0"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium mb-1">Short Description</label>
                <textarea
                  rows={2}
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-medium mb-1">Full Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2"
                />
              </div>

              {/* Images */}
              <div className="space-y-2 border-t border-stone-200 pt-3">
                <label className="block font-medium">Product Gallery</label>
                <div className="flex flex-wrap gap-2">
                  {images.map((url, idx) => (
                    <div key={idx} className="relative h-16 w-16 rounded-lg overflow-hidden border border-stone-200">
                      <img src={url} alt="" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-0.5 right-0.5 rounded-full bg-black/70 p-0.5 text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  <label className="flex h-16 w-24 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-stone-300 hover:border-[#8B4513]">
                    <Upload className="h-4 w-4 text-stone-500" />
                    <span className="mt-1 text-[10px]">{uploading ? "Uploading..." : "Upload"}</span>
                    <input type="file" accept="image/*" className="hidden" onChange={handleUpload} />
                  </label>
                </div>
                <div className="flex gap-2">
                  <input
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    placeholder="Or paste image URL..."
                    className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newImageUrl.trim()) {
                        setImages((prev) => [...prev, newImageUrl.trim()]);
                        setNewImageUrl("");
                      }
                    }}
                    className="rounded-lg border border-stone-300 px-3 py-1.5 font-medium"
                  >
                    Add URL
                  </button>
                </div>
              </div>

              {/* SEO */}
              <div className="grid gap-3 sm:grid-cols-2 border-t border-stone-200 pt-3">
                <div>
                  <label className="block font-medium mb-1">SEO Title</label>
                  <input
                    value={seoTitle}
                    onChange={(e) => setSeoTitle(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">SEO Description</label>
                  <input
                    value={seoDescription}
                    onChange={(e) => setSeoDescription(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2"
                  />
                </div>
              </div>

              {/* Toggles */}
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={priceAvailable} onChange={(e) => setPriceAvailable(e.target.checked)} />
                  Price Active
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
                  Published
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
                  Featured
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={isNewArrival} onChange={(e) => setIsNewArrival(e.target.checked)} />
                  New Arrival
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={isBestSeller} onChange={(e) => setIsBestSeller(e.target.checked)} />
                  Best Seller
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={freeDelivery} onChange={(e) => setFreeDelivery(e.target.checked)} />
                  Free Delivery
                </label>
              </div>

              <div className="flex justify-end gap-2 border-t border-stone-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-stone-300 px-4 py-2 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#141413] px-5 py-2 font-semibold text-white hover:bg-[#8B4513]"
                >
                  {editing ? "Save Changes" : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
