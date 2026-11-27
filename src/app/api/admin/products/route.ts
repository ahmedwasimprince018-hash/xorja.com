import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin, recordAuditLog, verifySameOriginRequest } from "@/lib/auth";
import { slugify } from "@/lib/format";

const productInputSchema = z.object({
  name: z.string().trim().min(1),
  nameEn: z.string().trim().optional().nullable(),
  slug: z.string().trim().optional(),
  sku: z.string().trim().min(1),
  brand: z.string().trim().default("XORJA"),
  categoryId: z.string().min(1),
  shortDescription: z.string().optional().default(""),
  description: z.string().optional().default(""),
  specifications: z.string().optional().default("[]"),
  regularPrice: z.number().nonnegative().default(0),
  salePrice: z.number().nonnegative().nullable().optional(),
  priceAvailable: z.boolean().default(true),
  stock: z.number().int().nonnegative().default(0),
  lowStockThreshold: z.number().int().nonnegative().default(5),
  weight: z.string().optional().nullable(),
  weightUnit: z.string().optional().nullable(),
  isFeatured: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  isBestSeller: z.boolean().default(false),
  isPublished: z.boolean().default(true),
  freeDelivery: z.boolean().default(false),
  seoTitle: z.string().optional().nullable(),
  seoDescription: z.string().optional().nullable(),
  images: z.array(z.string()).default([]),
  variants: z
    .array(
      z.object({
        name: z.string().min(1),
        sku: z.string().min(1),
        color: z.string().optional().nullable(),
        size: z.string().optional().nullable(),
        weight: z.string().optional().nullable(),
        price: z.number().nonnegative().optional().nullable(),
        stock: z.number().int().nonnegative().default(0),
        image: z.string().optional().nullable(),
      })
    )
    .default([]),
});

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  const categoryId = req.nextUrl.searchParams.get("categoryId") || "";
  const status = req.nextUrl.searchParams.get("status") || "";

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = {};
  if (q) {
    where.OR = [
      { name: { contains: q } },
      { nameEn: { contains: q } },
      { sku: { contains: q } },
      { slug: { contains: q } },
    ];
  }
  if (categoryId) where.categoryId = categoryId;
  if (status === "published") where.isPublished = true;
  if (status === "draft") where.isPublished = false;
  if (status === "low-stock") where.stock = { lte: 5 };
  if (status === "out-of-stock") where.stock = { lte: 0 };

  const products = await prisma.product.findMany({
    where,
    include: {
      category: { select: { id: true, nameEn: true, slug: true } },
      images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
      variants: true,
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ products });
}

export async function POST(req: NextRequest) {
  if (!(await verifySameOriginRequest())) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = productInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid product data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const finalSlug = d.slug ? slugify(d.slug) : slugify(d.nameEn || d.name);

    const product = await prisma.product.create({
      data: {
        name: d.name,
        nameEn: d.nameEn || d.name,
        slug: finalSlug,
        sku: d.sku,
        brand: d.brand,
        categoryId: d.categoryId,
        shortDescription: d.shortDescription,
        description: d.description,
        specifications: d.specifications,
        regularPrice: d.regularPrice,
        salePrice: d.salePrice ?? null,
        priceAvailable: d.priceAvailable,
        stock: d.stock,
        lowStockThreshold: d.lowStockThreshold,
        availability: d.stock > 0 ? "IN_STOCK" : "OUT_OF_STOCK",
        weight: d.weight ?? null,
        weightUnit: d.weightUnit ?? null,
        isFeatured: d.isFeatured,
        isNewArrival: d.isNewArrival,
        isBestSeller: d.isBestSeller,
        isPublished: d.isPublished,
        freeDelivery: d.freeDelivery,
        seoTitle: d.seoTitle || `${d.nameEn || d.name} | XORJA`,
        seoDescription: d.seoDescription || d.shortDescription,
        images: {
          create: d.images.map((url, idx) => ({
            url,
            alt: d.nameEn || d.name,
            sortOrder: idx,
            isPrimary: idx === 0,
          })),
        },
        variants: {
          create: d.variants.map((v) => ({
            name: v.name,
            sku: v.sku,
            color: v.color ?? null,
            size: v.size ?? null,
            weight: v.weight ?? null,
            price: v.price ?? null,
            stock: v.stock,
            image: v.image ?? null,
          })),
        },
      },
      include: { category: true, images: true, variants: true },
    });

    await prisma.inventoryLog.create({
      data: {
        productId: product.id,
        changeAmount: product.stock,
        previousStock: 0,
        newStock: product.stock,
        reason: "MANUAL_ADJUSTMENT",
        createdBy: admin.email,
      },
    });

    await recordAuditLog({
      actorType: "ADMIN",
      actorId: admin.id,
      actorEmail: admin.email,
      action: "PRODUCT_CREATED",
      entityType: "Product",
      entityId: product.id,
      details: { slug: product.slug, sku: product.sku },
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/products error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create product" },
      { status: 400 }
    );
  }
}
