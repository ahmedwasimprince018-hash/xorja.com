import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp, hashPassword } from "@/lib/auth";

const forgotSchema = z.object({
  email: z.string().trim().email(),
});

const resetSchema = z.object({
  token: z.string().min(16),
  password: z.string().min(8).max(128),
});

export async function POST(req: NextRequest) {
  try {
    const ip = await getClientIp();
    const limit = checkRateLimit(`reset:${ip}`, 6, 60_000);
    if (!limit.allowed) {
      return NextResponse.json({ error: "Too many attempts" }, { status: 429 });
    }

    const body = await req.json();

    if ("token" in body && "password" in body) {
      const parsed = resetSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid token or password (min 8 chars)" }, { status: 400 });
      }
      const tokenHash = crypto.createHash("sha256").update(parsed.data.token).digest("hex");
      const user = await prisma.user.findFirst({
        where: {
          resetToken: tokenHash,
          resetTokenExpiry: { gt: new Date() },
        },
      });
      if (!user) {
        return NextResponse.json({ error: "Invalid or expired reset token" }, { status: 400 });
      }
      const passwordHash = await hashPassword(parsed.data.password);
      await prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          resetToken: null,
          resetTokenExpiry: null,
        },
      });
      return NextResponse.json({ ok: true, message: "Password updated successfully." });
    }

    const parsed = forgotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid email required" }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      const rawToken = crypto.randomBytes(24).toString("hex");
      const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
      await prisma.user.update({
        where: { id: user.id },
        data: {
          resetToken: tokenHash,
          resetTokenExpiry: new Date(Date.now() + 1000 * 60 * 30),
        },
      });
      // When SMTP is configured, send reset email; never expose raw reset tokens in API responses
      if (process.env.NODE_ENV === "development") {
        console.info(`[XORJA Password Reset] Reset link token generated for ${email}: /account/reset-password?token=${rawToken}`);
      }
    }

    return NextResponse.json({
      ok: true,
      message:
        "If an account exists for that email, password reset instructions have been processed.",
    });
  } catch (err) {
    console.error("POST /api/auth/reset-password error:", err);
    return NextResponse.json({ error: "Password reset request failed" }, { status: 500 });
  }
}
