import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin, recordAuditLog, verifySameOriginRequest } from "@/lib/auth";
import { slugify } from "@/lib/format";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }],
    include: {
      parent: { select: { id: true, nameEn: true } },
      _count: { select: { products: true } },
    },
  });
  return NextResponse.json({ categories });
}

export async function POST(req: NextRequest) {
  if (!(await verifySameOriginRequest())) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    if (!body.nameEn && !body.name) {
      return NextResponse.json({ error: "Category name is required" }, { status: 400 });
    }
    const nameEn = String(body.nameEn || body.name).trim();
    const name = String(body.name || nameEn).trim();
    const slug = slugify(body.slug || nameEn);

    const category = await prisma.category.create({
      data: {
        name,
        nameEn,
        slug,
        description: String(body.description || ""),
        image: body.image || null,
        parentId: body.parentId || null,
        sortOrder: Number(body.sortOrder || 0),
        isActive: body.isActive !== false,
      },
    });

    await recordAuditLog({
      actorType: "ADMIN",
      actorId: admin.id,
      actorEmail: admin.email,
      action: "CATEGORY_CREATED",
      entityType: "Category",
      entityId: category.id,
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/categories error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create category" },
      { status: 400 }
    );
  }
}
