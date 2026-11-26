import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  createCustomerSession,
  getClientIp,
  hashPassword,
  recordAuditLog,
} from "@/lib/auth";
import { mergeGuestCartIntoUser } from "@/lib/cart";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().email("Valid email required").max(160),
  phone: z.string().trim().min(6).max(25).optional().or(z.literal("")),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

export async function POST(req: NextRequest) {
  try {
    const ip = await getClientIp();
    const limit = checkRateLimit(`register:${ip}`, 8, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Try again in ${limit.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration input" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
        phone: parsed.data.phone || null,
        passwordHash,
      },
      select: { id: true, name: true, email: true, phone: true, createdAt: true },
    });

    await createCustomerSession(user.id);
    await mergeGuestCartIntoUser(user.id);
    await recordAuditLog({
      actorType: "CUSTOMER",
      actorId: user.id,
      actorEmail: user.email,
      action: "CUSTOMER_REGISTERED",
      entityType: "User",
      entityId: user.id,
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    console.error("POST /api/auth/register error:", err);
    return NextResponse.json({ error: "Registration failed" }, { status: 500 });
  }
}
