"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { User, MapPin, Package, Heart, LogOut, Trash2, ShoppingBag } from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { CartDrawer } from "@/components/CartDrawer";
import { formatPrice } from "@/lib/format";

function AccountInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const initialTab = sp.get("tab") || "orders";
  const [tab, setTab] = useState(initialTab);
  const { customer, refreshCustomer, addToCart, toggleWishlist, settings, showToast } = useStore();

  const [categories, setCategories] = useState<
    Array<{ id: string; name: string; nameEn: string; slug: string }>
  >([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [orders, setOrders] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [addresses, setAddresses] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [wishlist, setWishlist] = useState<any[]>([]);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrFullName, setAddrFullName] = useState("");
  const [addrPhone, setAddrPhone] = useState("");
  const [addrLine, setAddrLine] = useState("");
  const [addrCity, setAddrCity] = useState("Dhaka");
  const [addrDistrict, setAddrDistrict] = useState("Dhaka");

  useEffect(() => {
    setTab(sp.get("tab") || "orders");
  }, [sp]);

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => setCategories(d.categories || []))
      .catch(() => {});
  }, []);

  const loadAccountData = async () => {
    const [ordRes, addrRes, wishRes] = await Promise.all([
      fetch("/api/account/orders"),
      fetch("/api/account/addresses"),
      fetch("/api/account/wishlist"),
    ]);
    if (ordRes.ok) setOrders((await ordRes.json()).orders || []);
    if (addrRes.ok) setAddresses((await addrRes.json()).addresses || []);
    if (wishRes.ok) setWishlist((await wishRes.json()).items || []);
  };

  useEffect(() => {
    if (customer) {
      setName(customer.name);
      setPhone(customer.phone || "");
      loadAccountData();
    }
  }, [customer]);

  const handleLogout = async () => {
    await fetch("/api/auth/me", { method: "POST" });
    await refreshCustomer();
    router.push("/");
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/account/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        phone,
        ...(newPassword ? { currentPassword, newPassword } : {}),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Update failed", "error");
    } else {
      await refreshCustomer();
      setCurrentPassword("");
      setNewPassword("");
      showToast("Profile updated");
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/account/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: addrLabel,
        fullName: addrFullName,
        phone: addrPhone,
        addressLine: addrLine,
        city: addrCity,
        district: addrDistrict,
        isDefault: addresses.length === 0,
      }),
    });
    if (res.ok) {
      setAddrFullName("");
      setAddrPhone("");
      setAddrLine("");
      loadAccountData();
      showToast("Address saved");
    }
  };

  const handleDeleteAddress = async (id: string) => {
    await fetch(`/api/account/addresses?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    loadAccountData();
    showToast("Address deleted");
  };

  if (!customer) {
    return (
      <>
        <SiteHeader categories={categories} />
        <main className="flex-1 container-xorja py-16 text-center max-w-md">
          <User className="mx-auto h-10 w-10 text-[#8B4513]" />
          <h1 className="mt-3 text-2xl font-bold text-[#141413]">Customer Account</h1>
          <p className="mt-2 text-xs text-[#68635D]">
            Sign in to view your orders, saved addresses, and wishlist.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/account/login"
              className="rounded-full bg-[#141413] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#8B4513]"
            >
              Sign In
            </Link>
            <Link
              href="/account/register"
              className="rounded-full border border-[#E6E0D8] bg-white px-6 py-2.5 text-xs font-semibold text-[#141413]"
            >
              Create Account
            </Link>
          </div>
        </main>
        <SiteFooter />
        <CartDrawer />
      </>
    );
  }

  return (
    <>
      <SiteHeader categories={categories} />
      <main className="flex-1 container-xorja py-10">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E0D8] pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B4513]">
              My Account
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-[#141413]">
              Welcome, {customer.name}
            </h1>
            <p className="text-xs text-[#68635D]">{customer.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-full border border-[#E6E0D8] bg-white px-4 py-2 text-xs font-semibold text-[#141413] hover:border-rose-600 hover:text-rose-700 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <aside className="lg:col-span-3 space-y-1.5">
            {[
              { id: "orders", label: "Order History", icon: Package },
              { id: "wishlist", label: "Wishlist", icon: Heart },
              { id: "addresses", label: "Addresses", icon: MapPin },
              { id: "profile", label: "Profile & Security", icon: User },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition cursor-pointer ${
                    tab === item.id
                      ? "bg-[#141413] text-white"
                      : "bg-white border border-[#E6E0D8] text-[#141413] hover:border-[#8B4513]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </aside>

          <div className="lg:col-span-9">
            {tab === "orders" && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold text-[#141413]">Your Orders</h2>
                {orders.length === 0 ? (
                  <div className="rounded-2xl border border-[#E6E0D8] bg-white p-8 text-center text-xs text-[#68635D]">
                    You have not placed any orders yet.{" "}
                    <Link href="/products" className="text-[#8B4513] font-semibold underline">
                      Browse products
                    </Link>
                  </div>
                ) : (
                  orders.map((o) => (
                    <div key={o.id} className="rounded-2xl border border-[#E6E0D8] bg-white p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3EFE9] pb-3">
                        <div>
                          <p className="text-sm font-bold text-[#141413]">{o.orderNumber}</p>
                          <p className="text-[11px] text-[#68635D]">
                            {new Date(o.createdAt).toLocaleString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-[#F3EFE9] px-3 py-1 text-[11px] font-semibold text-[#8B4513]">
                            {o.status}
                          </span>
                          <span className="text-sm font-bold text-[#141413]">
                            {formatPrice(o.totalAmount, settings.currency, settings.currencySymbol)}
                          </span>
                        </div>
                      </div>
                      <div className="space-y-1 text-xs text-[#68635D]">
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        {o.items.map((it: any) => (
                          <div key={it.id} className="flex justify-between">
                            <span>
                              {it.productName} × {it.quantity}
                            </span>
                            <span>{formatPrice(it.lineTotal)}</span>
                          </div>
                        ))}
                      </div>
                      {o.trackingNumber && (
                        <p className="text-xs text-emerald-700 font-medium">
                          Tracking: {o.courierName || "Courier"} — {o.trackingNumber}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "wishlist" && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold text-[#141413]">Saved Wishlist</h2>
                {wishlist.length === 0 ? (
                  <div className="rounded-2xl border border-[#E6E0D8] bg-white p-8 text-center text-xs text-[#68635D]">
                    No saved items in your wishlist.
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {wishlist.map((w) => {
                      const p = w.product;
                      const img = p.images?.[0]?.url || "/uploads/xorja/xorja-logo.jpg";
                      return (
                        <div key={w.id} className="flex gap-3 rounded-xl border border-[#E6E0D8] bg-white p-3">
                          <img src={img} alt={p.nameEn || p.name} className="h-20 w-20 rounded-lg object-cover" />
                          <div className="flex-1 min-w-0 flex flex-col justify-between">
                            <div>
                              <Link href={`/products/${p.slug}`} className="text-xs font-semibold text-[#141413] hover:text-[#8B4513] line-clamp-2">
                                {p.nameEn || p.name}
                              </Link>
                              <p className="text-xs font-bold text-[#8B4513] mt-1">
                                {p.priceAvailable ? formatPrice(p.salePrice || p.regularPrice) : "Price on Inquiry"}
                              </p>
                            </div>
                            <div className="flex gap-2 mt-2">
                              {p.priceAvailable && p.stock > 0 && (
                                <button
                                  type="button"
                                  onClick={() => addToCart(p.id, null, 1)}
                                  className="inline-flex items-center gap-1 rounded-full bg-[#141413] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#8B4513]"
                                >
                                  <ShoppingBag className="h-3 w-3" /> Add
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={async () => {
                                  await toggleWishlist(p.id);
                                  loadAccountData();
                                }}
                                className="rounded-full border border-[#E6E0D8] px-3 py-1 text-[11px] text-[#68635D] hover:text-rose-700"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {tab === "addresses" && (
              <div className="space-y-6">
                <h2 className="text-lg font-bold text-[#141413]">Saved Delivery Addresses</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {addresses.map((a) => (
                    <div key={a.id} className="rounded-xl border border-[#E6E0D8] bg-white p-4 text-xs space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-[#8B4513] uppercase">{a.label}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteAddress(a.id)}
                          className="text-stone-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="font-semibold text-[#141413]">{a.fullName}</p>
                      <p className="text-[#68635D]">{a.phone}</p>
                      <p className="text-[#68635D]">
                        {a.addressLine}, {a.city}, {a.district}
                      </p>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAddAddress} className="rounded-2xl border border-[#E6E0D8] bg-white p-6 space-y-4">
                  <h3 className="text-sm font-bold text-[#141413]">Add New Address</h3>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <input
                      value={addrLabel}
                      onChange={(e) => setAddrLabel(e.target.value)}
                      placeholder="Label (Home/Office)"
                      className="rounded-lg border border-[#E6E0D8] px-3 py-2 text-xs"
                    />
                    <input
                      required
                      value={addrFullName}
                      onChange={(e) => setAddrFullName(e.target.value)}
                      placeholder="Recipient Name *"
                      className="rounded-lg border border-[#E6E0D8] px-3 py-2 text-xs"
                    />
                    <input
                      required
                      value={addrPhone}
                      onChange={(e) => setAddrPhone(e.target.value)}
                      placeholder="Phone *"
                      className="rounded-lg border border-[#E6E0D8] px-3 py-2 text-xs"
                    />
                  </div>
                  <input
                    required
                    value={addrLine}
                    onChange={(e) => setAddrLine(e.target.value)}
                    placeholder="Street Address, House, Road *"
                    className="w-full rounded-lg border border-[#E6E0D8] px-3 py-2 text-xs"
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      required
                      value={addrCity}
                      onChange={(e) => setAddrCity(e.target.value)}
                      placeholder="City / Thana *"
                      className="rounded-lg border border-[#E6E0D8] px-3 py-2 text-xs"
                    />
                    <input
                      required
                      value={addrDistrict}
                      onChange={(e) => setAddrDistrict(e.target.value)}
                      placeholder="District *"
                      className="rounded-lg border border-[#E6E0D8] px-3 py-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-full bg-[#141413] px-5 py-2 text-xs font-semibold text-white hover:bg-[#8B4513]"
                  >
                    Save Address
                  </button>
                </form>
              </div>
            )}

            {tab === "profile" && (
              <form
                onSubmit={handleProfileSave}
                className="rounded-2xl border border-[#E6E0D8] bg-white p-6 space-y-4 max-w-lg"
              >
                <h2 className="text-lg font-bold text-[#141413]">Profile &amp; Password</h2>
                <div>
                  <label className="block text-xs font-medium mb-1">Full Name</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-[#E6E0D8] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Phone</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-lg border border-[#E6E0D8] px-3 py-2 text-sm"
                  />
                </div>
                <div className="border-t border-[#E6E0D8] pt-4 space-y-3">
                  <p className="text-xs font-semibold text-[#68635D]">Change Password (Optional)</p>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Current Password"
                    className="w-full rounded-lg border border-[#E6E0D8] px-3 py-2 text-sm"
                  />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New Password (min 8 chars)"
                    className="w-full rounded-lg border border-[#E6E0D8] px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-full bg-[#141413] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#8B4513]"
                >
                  Save Changes
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
      <SiteFooter />
      <CartDrawer />
    </>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm">Loading account...</div>}>
      <AccountInner />
    </Suspense>
  );
}
