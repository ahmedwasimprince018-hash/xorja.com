import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { StoreShell } from "@/components/StoreShell";
import { ProductDetailClient } from "@/components/ProductDetailClient";
import { getStoreSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await prisma.product.findUnique({
    where: { slug },
    include: { images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 } },
  });
  if (!product || !product.isPublished) {
    return { title: "Product Not Found" };
  }
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://xorja.com";
  const title = product.seoTitle || `${product.nameEn || product.name} | XORJA`;
  const description = product.seoDescription || product.shortDescription || product.name;
  const img = product.images[0]?.url || "/uploads/xorja/xorja-logo.jpg";

  return {
    title,
    description,
    alternates: { canonical: `${baseUrl}/products/${product.slug}` },
    openGraph: {
      title,
      description,
      url: `${baseUrl}/products/${product.slug}`,
      images: [{ url: img }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [img],
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [product, settings] = await Promise.all([
    prisma.product.findUnique({
      where: { slug },
      include: {
        category: true,
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
        variants: { where: { isActive: true }, orderBy: { createdAt: "asc" } },
        reviews: { where: { isApproved: true }, orderBy: { createdAt: "desc" }, take: 20 },
      },
    }),
    getStoreSettings(),
  ]);

  if (!product || !product.isPublished) {
    notFound();
  }

  const related = await prisma.product.findMany({
    where: {
      isPublished: true,
      categoryId: product.categoryId,
      id: { not: product.id },
    },
    include: {
      category: { select: { nameEn: true, slug: true } },
      images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
      variants: { where: { isActive: true }, select: { id: true, name: true } },
    },
    take: 4,
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
  });

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://xorja.com";
  const activePrice =
    product.salePrice !== null && product.salePrice > 0
      ? product.salePrice
      : product.regularPrice;

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.nameEn || product.name,
    sku: product.sku,
    brand: { "@type": "Brand", name: product.brand },
    description: product.shortDescription || product.name,
    image: product.images.map((i) =>
      i.url.startsWith("http") ? i.url : `${baseUrl}${i.url}`
    ),
    ...(product.priceAvailable
      ? {
          offers: {
            "@type": "Offer",
            priceCurrency: settings.currency,
            price: activePrice,
            availability:
              product.stock > 0
                ? "https://schema.org/InStock"
                : "https://schema.org/OutOfStock",
            url: `${baseUrl}/products/${product.slug}`,
          },
        }
      : {}),
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: baseUrl },
      { "@type": "ListItem", position: 2, name: "Shop", item: `${baseUrl}/products` },
      {
        "@type": "ListItem",
        position: 3,
        name: product.category.nameEn,
        item: `${baseUrl}/products?category=${product.category.slug}`,
      },
      {
        "@type": "ListItem",
        position: 4,
        name: product.nameEn || product.name,
        item: `${baseUrl}/products/${product.slug}`,
      },
    ],
  };

  return (
    <StoreShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <ProductDetailClient product={product} related={related} />
    </StoreShell>
  );
}
