import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin, recordAuditLog, verifySameOriginRequest } from "@/lib/auth";
import { slugify } from "@/lib/format";

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const format = req.nextUrl.searchParams.get("format") || "csv";
  const products = await prisma.product.findMany({
    include: { category: true, images: { orderBy: { sortOrder: "asc" } } },
    orderBy: { createdAt: "desc" },
  });

  if (format === "json") {
    return new NextResponse(JSON.stringify(products, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": 'attachment; filename="xorja-products.json"',
      },
    });
  }

  const header = [
    "SKU",
    "Name",
    "NameEn",
    "Slug",
    "Category",
    "RegularPrice",
    "SalePrice",
    "PriceAvailable",
    "Stock",
    "Published",
  ];
  const rows = products.map((p) => [
    p.sku,
    `"${(p.name || "").replace(/"/g, '""')}"`,
    `"${(p.nameEn || "").replace(/"/g, '""')}"`,
    p.slug,
    `"${p.category.nameEn}"`,
    p.regularPrice,
    p.salePrice ?? "",
    p.priceAvailable,
    p.stock,
    p.isPublished,
  ]);
  const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="xorja-products.csv"',
    },
  });
}

export async function POST(req: NextRequest) {
  if (!(await verifySameOriginRequest())) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const items = Array.isArray(body?.products) ? body.products : [];
    if (items.length === 0) {
      return NextResponse.json({ error: "No products provided to import" }, { status: 400 });
    }

    const categories = await prisma.category.findMany();
    const defaultCat = categories[0];
    let imported = 0;

    for (const item of items) {
      if (!item.name || !item.sku) continue;
      const cat =
        categories.find(
          (c) =>
            c.id === item.categoryId ||
            c.slug === item.categorySlug ||
            c.nameEn.toLowerCase() === String(item.category || "").toLowerCase()
        ) || defaultCat;
      if (!cat) continue;

      const slug = slugify(item.slug || item.nameEn || item.name);
      await prisma.product.upsert({
        where: { sku: String(item.sku) },
        update: {
          name: String(item.name),
          nameEn: item.nameEn ? String(item.nameEn) : String(item.name),
          regularPrice: Number(item.regularPrice || 0),
          salePrice: item.salePrice ? Number(item.salePrice) : null,
          stock: Number(item.stock || 0),
        },
        create: {
          name: String(item.name),
          nameEn: item.nameEn ? String(item.nameEn) : String(item.name),
          slug: `${slug}-${Date.now().toString().slice(-4)}`,
          sku: String(item.sku),
          categoryId: cat.id,
          regularPrice: Number(item.regularPrice || 0),
          salePrice: item.salePrice ? Number(item.salePrice) : null,
          priceAvailable: Number(item.regularPrice || 0) > 0,
          stock: Number(item.stock || 0),
          isPublished: item.isPublished !== false,
        },
      });
      imported += 1;
    }

    await recordAuditLog({
      actorType: "ADMIN",
      actorId: admin.id,
      actorEmail: admin.email,
      action: "PRODUCTS_IMPORTED",
      entityType: "Product",
      details: { count: imported },
    });

    return NextResponse.json({ ok: true, imported });
  } catch (err) {
    console.error("POST /api/admin/products/import-export error:", err);
    return NextResponse.json({ error: "Failed to import products" }, { status: 400 });
  }
}
