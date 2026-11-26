import React from "react";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { StoreShell } from "@/components/StoreShell";
import { CatalogClient } from "@/components/CatalogClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop All Products",
  description:
    "Browse XORJA quality wallets, minimalist clothing, dates, nuts & seeds, pure ghee, and daily essentials with Cash on Delivery across Bangladesh.",
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const category = typeof sp.category === "string" ? sp.category.trim() : "all";
  const sort = typeof sp.sort === "string" ? sp.sort : "newest";
  const featured = sp.featured === "true";
  const newArrival = sp.newArrival === "true";
  const page = Math.max(1, Number(typeof sp.page === "string" ? sp.page : "1"));
  const limit = 24;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = { isPublished: true };
  if (q) {
    where.OR = [
      { name: { contains: q } },
      { nameEn: { contains: q } },
      { slug: { contains: q } },
      { sku: { contains: q } },
      { shortDescription: { contains: q } },
    ];
  }
  if (category && category !== "all") {
    where.category = {
      OR: [{ slug: category }, { nameEn: category }],
    };
  }
  if (featured) where.isFeatured = true;
  if (newArrival) where.isNewArrival = true;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let orderBy: any = [{ createdAt: "desc" }];
  if (sort === "price-asc") orderBy = [{ priceAvailable: "desc" }, { regularPrice: "asc" }];
  else if (sort === "price-desc") orderBy = [{ priceAvailable: "desc" }, { regularPrice: "desc" }];
  else if (sort === "bestseller") orderBy = [{ salesCount: "desc" }, { isBestSeller: "desc" }];
  else if (sort === "featured") orderBy = [{ isFeatured: "desc" }, { createdAt: "desc" }];

  const [categories, total, products] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }],
      select: { id: true, name: true, nameEn: true, slug: true },
    }),
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      include: {
        category: { select: { nameEn: true, slug: true } },
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
        variants: { where: { isActive: true }, select: { id: true, name: true } },
      },
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return (
    <StoreShell>
      <CatalogClient
        categories={categories}
        products={products}
        total={total}
        page={page}
        totalPages={Math.max(1, Math.ceil(total / limit))}
        initialQuery={q}
        initialCategory={category}
        initialSort={sort}
        initialFeatured={featured}
        initialNewArrival={newArrival}
      />
    </StoreShell>
  );
}
