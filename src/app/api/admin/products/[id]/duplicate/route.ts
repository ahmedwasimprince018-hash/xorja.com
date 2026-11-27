import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin, recordAuditLog, verifySameOriginRequest } from "@/lib/auth";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await verifySameOriginRequest())) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const orig = await prisma.product.findUnique({
    where: { id },
    include: { images: true, variants: true },
  });
  if (!orig) return NextResponse.json({ error: "Product not found" }, { status: 404 });

  const suffix = Date.now().toString().slice(-5);
  const copy = await prisma.product.create({
    data: {
      name: `${orig.name} (Copy)`,
      nameEn: orig.nameEn ? `${orig.nameEn} (Copy)` : null,
      slug: `${orig.slug}-copy-${suffix}`,
      sku: `${orig.sku}-${suffix}`,
      brand: orig.brand,
      categoryId: orig.categoryId,
      shortDescription: orig.shortDescription,
      description: orig.description,
      specifications: orig.specifications,
      regularPrice: orig.regularPrice,
      salePrice: orig.salePrice,
      priceAvailable: orig.priceAvailable,
      stock: orig.stock,
      lowStockThreshold: orig.lowStockThreshold,
      availability: orig.availability,
      weight: orig.weight,
      weightUnit: orig.weightUnit,
      isFeatured: false,
      isNewArrival: false,
      isBestSeller: false,
      isPublished: false,
      freeDelivery: orig.freeDelivery,
      seoTitle: orig.seoTitle,
      seoDescription: orig.seoDescription,
      images: {
        create: orig.images.map((img) => ({
          url: img.url,
          alt: img.alt,
          sortOrder: img.sortOrder,
          isPrimary: img.isPrimary,
        })),
      },
    },
    include: { category: true, images: true, variants: true },
  });

  await recordAuditLog({
    actorType: "ADMIN",
    actorId: admin.id,
    actorEmail: admin.email,
    action: "PRODUCT_DUPLICATED",
    entityType: "Product",
    entityId: copy.id,
    details: { sourceId: id },
  });

  return NextResponse.json({ product: copy }, { status: 201 });
}
