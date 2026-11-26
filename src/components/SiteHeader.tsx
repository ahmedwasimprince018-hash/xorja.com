"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  ShoppingBag,
  User,
  Heart,
  Menu,
  X,
  ChevronDown,
} from "lucide-react";
import { useStore } from "./StoreProvider";

export interface NavCategory {
  id: string;
  name: string;
  nameEn: string;
  slug: string;
}

export function SiteHeader({ categories }: { categories: NavCategory[] }) {
  const { settings, cart, customer, wishlistIds, setCartOpen } = useStore();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const [searchOpenMobile, setSearchOpenMobile] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    router.push(trimmed ? `/products?q=${encodeURIComponent(trimmed)}` : "/products");
    setMobileOpen(false);
    setSearchOpenMobile(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E6E0D8] bg-white/95 backdrop-blur-md">
      {settings.announcementActive && settings.announcementText && (
        <div className="bg-[#141413] px-4 py-1.5 text-center text-[11px] sm:text-xs font-medium tracking-wide text-[#FAF9F6]">
          {settings.announcementText}
        </div>
      )}

      <div className="container-xorja flex h-16 items-center justify-between gap-4">
        {/* Left: Mobile menu + Brand Logo */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="lg:hidden rounded-md p-1.5 text-[#141413] hover:bg-[#F3EFE9]"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <img
              src={settings.logoUrl || "/uploads/xorja/xorja-logo.jpg"}
              alt={settings.storeName}
              className="h-10 w-10 rounded-full object-cover border border-[#E6E0D8]"
            />
            <div className="leading-none">
              <span className="block text-lg font-bold tracking-tight text-[#141413]">
                {settings.storeName}
              </span>
              <span className="hidden sm:block text-[10px] font-medium uppercase tracking-[0.18em] text-[#8B4513]">
                {settings.brandSubtitle}
              </span>
            </div>
          </Link>
        </div>

        {/* Center: Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#141413]">
          <Link href="/" className="hover:text-[#8B4513] transition">
            Home
          </Link>
          <Link href="/products" className="hover:text-[#8B4513] transition">
            Shop
          </Link>

          <div
            className="relative"
            onMouseEnter={() => setCatMenuOpen(true)}
            onMouseLeave={() => setCatMenuOpen(false)}
          >
            <button
              type="button"
              onClick={() => setCatMenuOpen((v) => !v)}
              className="flex items-center gap-1 hover:text-[#8B4513] transition py-2"
            >
              Categories <ChevronDown className="h-3.5 w-3.5" />
            </button>
            {catMenuOpen && (
              <div className="absolute left-0 top-full w-60 rounded-xl border border-[#E6E0D8] bg-white p-2 shadow-xl">
                <Link
                  href="/products"
                  onClick={() => setCatMenuOpen(false)}
                  className="block rounded-lg px-3 py-2 text-xs font-semibold text-[#8B4513] hover:bg-[#F3EFE9]"
                >
                  All Products
                </Link>
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/products?category=${cat.slug}`}
                    onClick={() => setCatMenuOpen(false)}
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-xs text-[#141413] hover:bg-[#F3EFE9]"
                  >
                    <span>{cat.nameEn}</span>
                    <span className="text-[11px] text-[#68635D]">{cat.name}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <Link href="/products?newArrival=true" className="hover:text-[#8B4513] transition">
            New Arrivals
          </Link>
          <Link href="/about" className="hover:text-[#8B4513] transition">
            About Us
          </Link>
          <Link href="/contact" className="hover:text-[#8B4513] transition">
            Contact
          </Link>
        </nav>

        {/* Right: Search + Account + Wishlist + Cart */}
        <div className="flex items-center gap-2 sm:gap-3">
          <form onSubmit={handleSearch} className="hidden md:flex items-center relative">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products..."
              aria-label="Search products"
              className="w-48 xl:w-64 rounded-full border border-[#E6E0D8] bg-[#FAF9F6] py-1.5 pl-3.5 pr-9 text-xs text-[#141413] placeholder:text-[#68635D] focus:border-[#8B4513] focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Submit search"
              className="absolute right-2.5 text-[#68635D] hover:text-[#141413]"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>

          <button
            type="button"
            onClick={() => setSearchOpenMobile((v) => !v)}
            className="md:hidden rounded-full p-2 text-[#141413] hover:bg-[#F3EFE9]"
            aria-label="Toggle search"
          >
            <Search className="h-5 w-5" />
          </button>

          <Link
            href={customer ? "/account" : "/account/login"}
            className="flex items-center gap-1.5 rounded-full p-2 text-[#141413] hover:bg-[#F3EFE9] transition"
            aria-label="Customer account"
            title={customer ? customer.name : "Sign in"}
          >
            <User className="h-5 w-5" />
            {customer && (
              <span className="hidden xl:inline text-xs font-medium max-w-[90px] truncate">
                {customer.name.split(" ")[0]}
              </span>
            )}
          </Link>

          <Link
            href="/account?tab=wishlist"
            className="relative rounded-full p-2 text-[#141413] hover:bg-[#F3EFE9] transition"
            aria-label="Wishlist"
          >
            <Heart className="h-5 w-5" />
            {wishlistIds.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#8B4513] px-1 text-[10px] font-bold text-white">
                {wishlistIds.length}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="relative flex items-center gap-1.5 rounded-full bg-[#141413] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#8B4513] transition cursor-pointer"
            aria-label="Shopping cart"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">Bag</span>
            <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[11px]">
              {cart.itemCount}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Search Bar */}
      {searchOpenMobile && (
        <div className="border-t border-[#E6E0D8] bg-white px-4 py-2.5 md:hidden">
          <form onSubmit={handleSearch} className="flex gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search wallets, shirts, dates, nuts..."
              className="flex-1 rounded-full border border-[#E6E0D8] bg-[#FAF9F6] px-4 py-2 text-sm focus:border-[#8B4513] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-full bg-[#141413] px-4 py-2 text-xs font-semibold text-white"
            >
              Search
            </button>
          </form>
        </div>
      )}

      {/* Mobile Slide-Over Menu */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col bg-white p-5 shadow-2xl overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E6E0D8] pb-4">
              <span className="text-base font-bold tracking-tight">{settings.storeName}</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-full p-1.5 hover:bg-[#F3EFE9]"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="mt-4 flex flex-col gap-1 text-sm font-medium">
              <Link href="/" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-[#F3EFE9]">
                Home
              </Link>
              <Link href="/products" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-[#F3EFE9]">
                Shop All Products
              </Link>
              <Link href="/products?newArrival=true" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-[#F3EFE9]">
                New Arrivals
              </Link>
              <Link href="/track-order" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-[#F3EFE9]">
                Track Order
              </Link>
              <Link href="/about" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-[#F3EFE9]">
                About Us
              </Link>
              <Link href="/contact" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-[#F3EFE9]">
                Contact Us
              </Link>
            </nav>

            <div className="mt-5 border-t border-[#E6E0D8] pt-4">
              <p className="px-3 text-xs font-semibold uppercase tracking-wider text-[#8B4513]">
                Categories
              </p>
              <div className="mt-2 flex flex-col gap-1">
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/products?category=${cat.slug}`}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm text-[#141413] hover:bg-[#F3EFE9]"
                  >
                    {cat.nameEn}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
