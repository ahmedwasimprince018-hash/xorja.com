"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, SlidersHorizontal } from "lucide-react";
import { ProductCard, type ProductCardData } from "./ProductCard";

interface CategoryOption {
  id: string;
  name: string;
  nameEn: string;
  slug: string;
}

export function CatalogClient({
  categories,
  products,
  total,
  page,
  totalPages,
  initialQuery,
  initialCategory,
  initialSort,
  initialFeatured,
  initialNewArrival,
}: {
  categories: CategoryOption[];
  products: ProductCardData[];
  total: number;
  page: number;
  totalPages: number;
  initialQuery: string;
  initialCategory: string;
  initialSort: string;
  initialFeatured: boolean;
  initialNewArrival: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = useState(initialQuery);

  const navigate = (overrides: Record<string, string | boolean | number>) => {
    const params = new URLSearchParams();
    const nextQ = overrides.q !== undefined ? String(overrides.q) : search;
    const nextCat = overrides.category !== undefined ? String(overrides.category) : initialCategory;
    const nextSort = overrides.sort !== undefined ? String(overrides.sort) : initialSort;
    const nextFeat = overrides.featured !== undefined ? Boolean(overrides.featured) : initialFeatured;
    const nextNew = overrides.newArrival !== undefined ? Boolean(overrides.newArrival) : initialNewArrival;
    const nextPage = overrides.page !== undefined ? Number(overrides.page) : 1;

    if (nextQ.trim()) params.set("q", nextQ.trim());
    if (nextCat && nextCat !== "all") params.set("category", nextCat);
    if (nextSort && nextSort !== "newest") params.set("sort", nextSort);
    if (nextFeat) params.set("featured", "true");
    if (nextNew) params.set("newArrival", "true");
    if (nextPage > 1) params.set("page", String(nextPage));

    const qs = params.toString();
    router.push(qs ? `/products?${qs}` : "/products");
  };

  return (
    <div className="container-xorja py-10">
      <div className="flex flex-col gap-4 border-b border-[#E6E0D8] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B4513]">
            XORJA Catalog
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#141413]">
            {initialCategory !== "all"
              ? categories.find((c) => c.slug === initialCategory)?.nameEn || "Collection"
              : initialNewArrival
              ? "New Arrivals"
              : initialFeatured
              ? "Featured Products"
              : "All Products"}
          </h1>
          <p className="mt-1 text-xs text-[#68635D]">
            Showing {products.length} of {total} product{total === 1 ? "" : "s"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigate({ q: search, page: 1 });
            }}
            className="relative"
          >
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search catalog..."
              className="w-56 rounded-full border border-[#E6E0D8] bg-white py-2 pl-4 pr-9 text-xs focus:border-[#8B4513] focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Search"
              className="absolute right-3 top-2.5 text-[#68635D] hover:text-[#141413]"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#68635D]" />
            <select
              value={initialSort}
              onChange={(e) => navigate({ sort: e.target.value, page: 1 })}
              aria-label="Sort products"
              className="rounded-full border border-[#E6E0D8] bg-white px-3.5 py-2 text-xs font-medium text-[#141413] focus:border-[#8B4513] focus:outline-none"
            >
              <option value="newest">Newest</option>
              <option value="featured">Featured</option>
              <option value="bestseller">Best Sellers</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto py-4">
        <button
          type="button"
          onClick={() => navigate({ category: "all", featured: false, newArrival: false, page: 1 })}
          className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-medium transition cursor-pointer ${
            initialCategory === "all" && !initialFeatured && !initialNewArrival
              ? "bg-[#141413] text-white"
              : "border border-[#E6E0D8] bg-white text-[#141413] hover:border-[#8B4513]"
          }`}
        >
          All
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => navigate({ category: cat.slug, featured: false, newArrival: false, page: 1 })}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-medium transition cursor-pointer ${
              initialCategory === cat.slug
                ? "bg-[#141413] text-white"
                : "border border-[#E6E0D8] bg-white text-[#141413] hover:border-[#8B4513]"
            }`}
          >
            {cat.nameEn}
          </button>
        ))}
      </div>

      {/* Grid */}
      {products.length === 0 ? (
        <div className="my-12 rounded-2xl border border-dashed border-[#E6E0D8] bg-white p-12 text-center">
          <p className="text-base font-semibold text-[#141413]">No matching products found</p>
          <p className="mt-1 text-xs text-[#68635D]">
            Try clearing your search or choosing another category.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              router.push("/products");
            }}
            className="mt-4 rounded-full bg-[#141413] px-5 py-2 text-xs font-semibold text-white hover:bg-[#8B4513]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 pt-2">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-10 flex items-center justify-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => navigate({ page: page - 1 })}
            className="rounded-full border border-[#E6E0D8] bg-white px-4 py-1.5 text-xs font-medium disabled:opacity-40 cursor-pointer"
          >
            Previous
          </button>
          <span className="px-3 text-xs text-[#68635D]">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => navigate({ page: page + 1 })}
            className="rounded-full border border-[#E6E0D8] bg-white px-4 py-1.5 text-xs font-medium disabled:opacity-40 cursor-pointer"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
