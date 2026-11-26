import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const q = searchParams.get("q")?.trim() || "";
    const category = searchParams.get("category")?.trim() || "";
    const sort = searchParams.get("sort") || "newest";
    const featured = searchParams.get("featured") === "true";
    const newArrival = searchParams.get("newArrival") === "true";
    const bestSeller = searchParams.get("bestSeller") === "true";
    const inStockOnly = searchParams.get("inStock") === "true";
    const page = Math.max(1, Number(searchParams.get("page") || "1"));
    const limit = Math.min(48, Math.max(1, Number(searchParams.get("limit") || "24")));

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
        OR: [{ slug: category }, { nameEn: category }, { id: category }],
      };
    }

    if (featured) where.isFeatured = true;
    if (newArrival) where.isNewArrival = true;
    if (bestSeller) where.isBestSeller = true;
    if (inStockOnly) where.stock = { gt: 0 };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let orderBy: any = [{ createdAt: "desc" }];
    if (sort === "price-asc") orderBy = [{ priceAvailable: "desc" }, { regularPrice: "asc" }];
    else if (sort === "price-desc") orderBy = [{ priceAvailable: "desc" }, { regularPrice: "desc" }];
    else if (sort === "bestseller") orderBy = [{ salesCount: "desc" }, { isBestSeller: "desc" }];
    else if (sort === "featured") orderBy = [{ isFeatured: "desc" }, { createdAt: "desc" }];

    const [total, products] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        include: {
          category: { select: { id: true, name: true, nameEn: true, slug: true } },
          images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
          variants: { where: { isActive: true } },
        },
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return NextResponse.json({
      products,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    console.error("GET /api/products error:", err);
    return NextResponse.json({ error: "Failed to load products" }, { status: 500 });
  }
}
