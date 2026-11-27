import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  clearAdminSession,
  createAdminSession,
  getClientIp,
  getCurrentAdmin,
  recordAuditLog,
  verifyPassword,
  verifySameOriginRequest,
} from "@/lib/auth";

const adminLoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ admin: null }, { status: 401 });
  return NextResponse.json({ admin });
}

export async function POST(req: NextRequest) {
  if (!(await verifySameOriginRequest())) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  try {
    const ip = await getClientIp();
    const limit = checkRateLimit(`admin-login:${ip}`, 8, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Too many login attempts. Wait ${limit.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = adminLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Email and password required" }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase();
    const admin = await prisma.adminUser.findUnique({ where: { email } });
    if (!admin || !(await verifyPassword(parsed.data.password, admin.passwordHash))) {
      return NextResponse.json({ error: "Invalid administrator credentials" }, { status: 401 });
    }
    if (!admin.isActive) {
      return NextResponse.json({ error: "Admin account disabled" }, { status: 403 });
    }

    await prisma.adminUser.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date() },
    });

    await createAdminSession(admin.id);
    await recordAuditLog({
      actorType: "ADMIN",
      actorId: admin.id,
      actorEmail: admin.email,
      action: "ADMIN_LOGIN",
      entityType: "AdminUser",
      entityId: admin.id,
    });

    return NextResponse.json({
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      },
    });
  } catch (err) {
    const code = err instanceof Error && err.name === "PrismaClientKnownRequestError"
      ? "DATABASE_ERROR"
      : "AUTH_ERROR";
    console.error(`POST /api/admin/auth failed: ${code}`);
    return NextResponse.json({ error: "Admin login failed" }, { status: 500 });
  }
}

export async function DELETE() {
  if (!(await verifySameOriginRequest())) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  await clearAdminSession();
  return NextResponse.json({ ok: true });
}
