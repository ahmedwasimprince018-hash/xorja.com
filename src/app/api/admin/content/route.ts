import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin, recordAuditLog, verifySameOriginRequest } from "@/lib/auth";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [banners, pages, shippingMethods, messages, subscribers] = await Promise.all([
    prisma.banner.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.page.findMany({ orderBy: { slug: "asc" } }),
    prisma.shippingMethod.findMany({ orderBy: { cost: "asc" } }),
    prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.newsletterSubscriber.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
  ]);

  return NextResponse.json({ banners, pages, shippingMethods, messages, subscribers });
}

export async function POST(req: NextRequest) {
  if (!(await verifySameOriginRequest())) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { type, data } = body;

  if (type === "banner") {
    const banner = data.id
      ? await prisma.banner.update({
          where: { id: data.id },
          data: {
            title: data.title,
            subtitle: data.subtitle || "",
            badgeText: data.badgeText || "",
            ctaText: data.ctaText || "Shop Now",
            ctaLink: data.ctaLink || "/products",
            imageUrl: data.imageUrl,
            placement: data.placement || "HERO",
            sortOrder: Number(data.sortOrder || 0),
            isActive: data.isActive !== false,
          },
        })
      : await prisma.banner.create({
          data: {
            title: data.title,
            subtitle: data.subtitle || "",
            badgeText: data.badgeText || "",
            ctaText: data.ctaText || "Shop Now",
            ctaLink: data.ctaLink || "/products",
            imageUrl: data.imageUrl,
            placement: data.placement || "HERO",
            sortOrder: Number(data.sortOrder || 0),
            isActive: data.isActive !== false,
          },
        });
    await recordAuditLog({
      actorType: "ADMIN",
      actorId: admin.id,
      actorEmail: admin.email,
      action: "BANNER_SAVED",
      entityType: "Banner",
      entityId: banner.id,
    });
    return NextResponse.json({ banner });
  }

  if (type === "page") {
    const page = await prisma.page.upsert({
      where: { slug: data.slug },
      update: {
        title: data.title,
        content: data.content,
        seoTitle: data.seoTitle || null,
        seoDescription: data.seoDescription || null,
        isPublished: data.isPublished !== false,
      },
      create: {
        slug: data.slug,
        title: data.title,
        content: data.content,
        seoTitle: data.seoTitle || null,
        seoDescription: data.seoDescription || null,
        isPublished: data.isPublished !== false,
      },
    });
    await recordAuditLog({
      actorType: "ADMIN",
      actorId: admin.id,
      actorEmail: admin.email,
      action: "PAGE_UPDATED",
      entityType: "Page",
      entityId: page.id,
      details: { slug: page.slug },
    });
    return NextResponse.json({ page });
  }

  if (type === "shipping") {
    const shipping = data.id
      ? await prisma.shippingMethod.update({
          where: { id: data.id },
          data: {
            name: data.name,
            region: data.region,
            cost: Number(data.cost),
            estimatedDays: data.estimatedDays || "1-3 business days",
            isActive: data.isActive !== false,
          },
        })
      : await prisma.shippingMethod.create({
          data: {
            name: data.name,
            region: data.region,
            cost: Number(data.cost),
            estimatedDays: data.estimatedDays || "1-3 business days",
            isActive: data.isActive !== false,
          },
        });
    return NextResponse.json({ shipping });
  }

  if (type === "message_status") {
    const msg = await prisma.contactMessage.update({
      where: { id: data.id },
      data: { status: data.status },
    });
    return NextResponse.json({ message: msg });
  }

  return NextResponse.json({ error: "Unsupported content operation" }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  if (!(await verifySameOriginRequest())) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const type = req.nextUrl.searchParams.get("type");
  const id = req.nextUrl.searchParams.get("id");
  if (!type || !id) return NextResponse.json({ error: "type and id required" }, { status: 400 });

  if (type === "banner") {
    await prisma.banner.delete({ where: { id } });
  } else if (type === "shipping") {
    await prisma.shippingMethod.delete({ where: { id } });
  }
  return NextResponse.json({ ok: true });
}
