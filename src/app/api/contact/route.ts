import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/auth";

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(30).optional().default(""),
  subject: z.string().trim().max(160).optional().default("Customer Inquiry"),
  message: z.string().trim().min(5).max(3000),
});

export async function POST(req: NextRequest) {
  try {
    const ip = await getClientIp();
    const limit = checkRateLimit(`contact:${ip}`, 5, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Try again in ${limit.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please fill out all required fields validly.", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const saved = await prisma.contactMessage.create({
      data: parsed.data,
    });

    return NextResponse.json({ ok: true, id: saved.id });
  } catch (err) {
    console.error("POST /api/contact error:", err);
    return NextResponse.json({ error: "Failed to send message" }, { status: 500 });
  }
}
