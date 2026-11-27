import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin, recordAuditLog, verifySameOriginRequest } from "@/lib/auth";
import { slugify } from "@/lib/format";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await verifySameOriginRequest())) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const product = await prisma.product.findUnique({
    where: { id },
    include: { category: true, images: { orderBy: { sortOrder: "asc" } }, variants: true },
  });
  if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });
  return NextResponse.json({ product });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await verifySameOriginRequest())) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Product not found" }, { status: 404 });

    const body = await req.json();

    const updated = await prisma.$transaction(async (tx) => {
      if (Array.isArray(body.images)) {
        await tx.productImage.deleteMany({ where: { productId: id } });
        if (body.images.length > 0) {
          await tx.productImage.createMany({
            data: body.images.map((url: string, idx: number) => ({
              productId: id,
              url,
              alt: body.nameEn || body.name || existing.nameEn || existing.name,
              sortOrder: idx,
              isPrimary: idx === 0,
            })),
          });
        }
      }

      if (Array.isArray(body.variants)) {
        await tx.productVariant.deleteMany({ where: { productId: id } });
        for (const v of body.variants) {
          await tx.productVariant.create({
            data: {
              productId: id,
              name: v.name,
              sku: v.sku,
              color: v.color || null,
              size: v.size || null,
              weight: v.weight || null,
              price: v.price ?? null,
              stock: Number(v.stock || 0),
              image: v.image || null,
            },
          });
        }
      }

      const nextStock =
        body.stock !== undefined ? Number(body.stock) : existing.stock;

      const prod = await tx.product.update({
        where: { id },
        data: {
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.nameEn !== undefined ? { nameEn: body.nameEn } : {}),
          ...(body.slug !== undefined ? { slug: slugify(body.slug) } : {}),
          ...(body.sku !== undefined ? { sku: body.sku } : {}),
          ...(body.brand !== undefined ? { brand: body.brand } : {}),
          ...(body.categoryId !== undefined ? { categoryId: body.categoryId } : {}),
          ...(body.shortDescription !== undefined
            ? { shortDescription: body.shortDescription }
            : {}),
          ...(body.description !== undefined ? { description: body.description } : {}),
          ...(body.specifications !== undefined ? { specifications: body.specifications } : {}),
          ...(body.regularPrice !== undefined
            ? { regularPrice: Number(body.regularPrice) }
            : {}),
          ...(body.salePrice !== undefined
            ? { salePrice: body.salePrice === null || body.salePrice === "" ? null : Number(body.salePrice) }
            : {}),
          ...(body.priceAvailable !== undefined
            ? { priceAvailable: Boolean(body.priceAvailable) }
            : {}),
          ...(body.stock !== undefined
            ? {
                stock: nextStock,
                availability: nextStock > 0 ? "IN_STOCK" : "OUT_OF_STOCK",
              }
            : {}),
          ...(body.lowStockThreshold !== undefined
            ? { lowStockThreshold: Number(body.lowStockThreshold) }
            : {}),
          ...(body.weight !== undefined ? { weight: body.weight } : {}),
          ...(body.weightUnit !== undefined ? { weightUnit: body.weightUnit } : {}),
          ...(body.isFeatured !== undefined ? { isFeatured: Boolean(body.isFeatured) } : {}),
          ...(body.isNewArrival !== undefined
            ? { isNewArrival: Boolean(body.isNewArrival) }
            : {}),
          ...(body.isBestSeller !== undefined
            ? { isBestSeller: Boolean(body.isBestSeller) }
            : {}),
          ...(body.isPublished !== undefined
            ? { isPublished: Boolean(body.isPublished) }
            : {}),
          ...(body.freeDelivery !== undefined
            ? { freeDelivery: Boolean(body.freeDelivery) }
            : {}),
          ...(body.seoTitle !== undefined ? { seoTitle: body.seoTitle } : {}),
          ...(body.seoDescription !== undefined
            ? { seoDescription: body.seoDescription }
            : {}),
        },
        include: { category: true, images: { orderBy: { sortOrder: "asc" } }, variants: true },
      });

      if (nextStock !== existing.stock) {
        await tx.inventoryLog.create({
          data: {
            productId: id,
            changeAmount: nextStock - existing.stock,
            previousStock: existing.stock,
            newStock: nextStock,
            reason: "MANUAL_ADJUSTMENT",
            createdBy: admin.email,
          },
        });
      }

      return prod;
    });

    await recordAuditLog({
      actorType: "ADMIN",
      actorId: admin.id,
      actorEmail: admin.email,
      action: "PRODUCT_UPDATED",
      entityType: "Product",
      entityId: id,
      details: { slug: updated.slug },
    });

    return NextResponse.json({ product: updated });
  } catch (err) {
    console.error("PATCH /api/admin/products/[id] error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update product" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await verifySameOriginRequest())) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Product not found" }, { status: 404 });

  await prisma.product.delete({ where: { id } });
  await recordAuditLog({
    actorType: "ADMIN",
    actorId: admin.id,
    actorEmail: admin.email,
    action: "PRODUCT_DELETED",
    entityType: "Product",
    entityId: id,
    details: { slug: existing.slug, sku: existing.sku },
  });

  return NextResponse.json({ ok: true });
}
