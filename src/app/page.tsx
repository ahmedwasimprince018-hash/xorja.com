import React from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck, Truck, Clock, RotateCcw } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { StoreShell } from "@/components/StoreShell";
import { ProductCard } from "@/components/ProductCard";
import { getStoreSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, banners, categories, featured, newArrivals, bestSellers, recommended] =
    await Promise.all([
      getStoreSettings(),
      prisma.banner.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
      prisma.category.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }],
        include: { _count: { select: { products: { where: { isPublished: true } } } } },
      }),
      prisma.product.findMany({
        where: { isPublished: true, isFeatured: true },
        include: {
          category: { select: { nameEn: true, slug: true } },
          images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
          variants: { where: { isActive: true }, select: { id: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      prisma.product.findMany({
        where: { isPublished: true, isNewArrival: true },
        include: {
          category: { select: { nameEn: true, slug: true } },
          images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
          variants: { where: { isActive: true }, select: { id: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      prisma.product.findMany({
        where: { isPublished: true, isBestSeller: true },
        include: {
          category: { select: { nameEn: true, slug: true } },
          images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
          variants: { where: { isActive: true }, select: { id: true, name: true } },
        },
        orderBy: [{ salesCount: "desc" }, { createdAt: "desc" }],
        take: 8,
      }),
      prisma.product.findMany({
        where: { isPublished: true, priceAvailable: true },
        include: {
          category: { select: { nameEn: true, slug: true } },
          images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
          variants: { where: { isActive: true }, select: { id: true, name: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 8,
      }),
    ]);

  const heroBanner = banners.find((b) => b.placement === "HERO");
  const promoMid = banners.find((b) => b.placement === "PROMO_MID");

  return (
    <StoreShell>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[#E6E0D8] bg-[#F3EFE9]">
        <div className="container-xorja grid items-center gap-8 py-10 lg:grid-cols-12 lg:py-16">
          <div className="lg:col-span-5 space-y-5">
            <span className="inline-block rounded-full border border-[#8B4513]/30 bg-white px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8B4513]">
              {heroBanner?.badgeText || "DHAKA, BANGLADESH • EST. XORJA"}
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#141413] leading-[1.12]">
              {heroBanner?.title || "Welcome to XORJA — Hold Your Style"}
            </h1>
            <p className="text-sm sm:text-base text-[#68635D] leading-relaxed">
              {heroBanner?.subtitle ||
                "Premium Clothing & Quality Wallets alongside curated daily essentials. Built for customers who want lasting quality without overpaying."}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href={heroBanner?.ctaLink || "/products"}
                className="inline-flex items-center gap-2 rounded-full bg-[#141413] px-6 py-3 text-sm font-semibold text-white hover:bg-[#8B4513] transition"
              >
                {heroBanner?.ctaText || "Shop Collection"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/products?category=quality-wallets"
                className="inline-flex items-center gap-2 rounded-full border border-[#141413] bg-white px-6 py-3 text-sm font-semibold text-[#141413] hover:bg-[#141413] hover:text-white transition"
              >
                Explore Wallets
              </Link>
            </div>
            <p className="text-xs font-medium text-[#68635D]">
              {settings.tagline} • {settings.facebookFollowers}
            </p>
          </div>

          <div className="lg:col-span-7">
            <div className="relative overflow-hidden rounded-2xl border border-[#E6E0D8] bg-white shadow-sm aspect-[16/9]">
              <img
                src={heroBanner?.imageUrl || "/uploads/xorja/cover-page.jpg"}
                alt="XORJA Flagship Collection"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Value Pillars */}
      <section className="border-b border-[#E6E0D8] bg-white">
        <div className="container-xorja grid grid-cols-2 gap-4 py-6 lg:grid-cols-4">
          <div className="flex items-center gap-3">
            <Truck className="h-5 w-5 shrink-0 text-[#8B4513]" />
            <div>
              <p className="text-xs font-semibold text-[#141413]">Cash on Delivery</p>
              <p className="text-[11px] text-[#68635D]">
                Dhaka ৳{settings.deliveryDhakaCost} • Outside ৳{settings.deliveryOutsideDhakaCost}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 shrink-0 text-[#8B4513]" />
            <div>
              <p className="text-xs font-semibold text-[#141413]">Verified Quality</p>
              <p className="text-[11px] text-[#68635D]">Smart value without overpaying</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <RotateCcw className="h-5 w-5 shrink-0 text-[#8B4513]" />
            <div>
              <p className="text-xs font-semibold text-[#141413]">Return Policy Available</p>
              <p className="text-[11px] text-[#68635D]">Easy exchange on eligible orders</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Clock className="h-5 w-5 shrink-0 text-[#8B4513]" />
            <div>
              <p className="text-xs font-semibold text-[#141413]">24/7 Customer Support</p>
              <p className="text-[11px] text-[#68635D]">WhatsApp &amp; Call: {settings.phone}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Category Collections */}
      <section className="container-xorja py-12">
        <div className="flex items-end justify-between mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B4513]">
              Collections
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#141413]">
              Shop by Category
            </h2>
          </div>
          <Link
            href="/products"
            className="text-xs font-semibold text-[#8B4513] hover:underline inline-flex items-center gap-1"
          >
            View All <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-4">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/products?category=${cat.slug}`}
              className="group relative overflow-hidden rounded-xl border border-[#E6E0D8] bg-white p-3 transition hover:border-[#8B4513] hover:shadow-sm"
            >
              <div className="aspect-[4/3] overflow-hidden rounded-lg bg-[#F3EFE9]">
                <img
                  src={cat.image || "/uploads/xorja/xorja-logo.jpg"}
                  alt={cat.nameEn}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-[#141413] truncate">
                    {cat.nameEn}
                  </h3>
                  <p className="text-xs text-[#68635D] truncate">{cat.name}</p>
                </div>
                <span className="shrink-0 rounded-full bg-[#F3EFE9] px-2 py-0.5 text-[11px] font-semibold text-[#8B4513]">
                  {cat._count.products}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Products */}
      <section className="container-xorja py-10">
        <div className="flex items-end justify-between mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B4513]">
              Curated Picks
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#141413]">
              Featured Products
            </h2>
          </div>
          <Link
            href="/products?featured=true"
            className="text-xs font-semibold text-[#8B4513] hover:underline inline-flex items-center gap-1"
          >
            All Featured <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {featured.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Promotional Banner */}
      {promoMid && (
        <section className="container-xorja py-6">
          <div className="grid items-center overflow-hidden rounded-2xl border border-[#E6E0D8] bg-[#141413] text-white lg:grid-cols-2">
            <div className="p-8 sm:p-12 space-y-4">
              <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D6B89C]">
                {promoMid.badgeText || "XORJA SIGNATURE"}
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                {promoMid.title}
              </h2>
              <p className="text-sm text-stone-300 leading-relaxed">
                {promoMid.subtitle}
              </p>
              <Link
                href={promoMid.ctaLink || "/products?category=quality-wallets"}
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-xs font-semibold text-[#141413] hover:bg-[#D6B89C] transition"
              >
                {promoMid.ctaText || "Shop Now"} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="aspect-[16/10] lg:aspect-auto lg:h-full bg-stone-900">
              <img
                src={promoMid.imageUrl}
                alt={promoMid.title}
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </section>
      )}

      {/* New Arrivals */}
      <section className="container-xorja py-10">
        <div className="flex items-end justify-between mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B4513]">
              Just Landed
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#141413]">
              New Arrivals
            </h2>
          </div>
          <Link
            href="/products?newArrival=true"
            className="text-xs font-semibold text-[#8B4513] hover:underline inline-flex items-center gap-1"
          >
            View All <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {newArrivals.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Best Sellers */}
      {bestSellers.length > 0 && (
        <section className="container-xorja py-10">
          <div className="flex items-end justify-between mb-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B4513]">
                Customer Favorites
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#141413]">
                Best Sellers
              </h2>
            </div>
            <Link
              href="/products?sort=bestseller"
              className="text-xs font-semibold text-[#8B4513] hover:underline inline-flex items-center gap-1"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {bestSellers.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Recommended For You */}
      <section className="container-xorja py-10 pb-16">
        <div className="flex items-end justify-between mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B4513]">
              Everyday Value
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#141413]">
              Recommended Products
            </h2>
          </div>
          <Link
            href="/products"
            className="text-xs font-semibold text-[#8B4513] hover:underline inline-flex items-center gap-1"
          >
            Browse Full Catalog <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {recommended.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>
    </StoreShell>
  );
}
