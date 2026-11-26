import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentCustomer, hashPassword, verifyPassword } from "@/lib/auth";

const profileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(25).optional().default(""),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).max(128).optional(),
});

export async function GET() {
  const customer = await getCurrentCustomer();
  if (!customer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ user: customer });
}

export async function PATCH(req: NextRequest) {
  try {
    const customer = await getCurrentCustomer();
    if (!customer) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = profileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid profile details" },
        { status: 400 }
      );
    }

    let passwordHash: string | undefined;
    if (parsed.data.newPassword) {
      if (!parsed.data.currentPassword) {
        return NextResponse.json(
          { error: "Current password is required to set a new password." },
          { status: 400 }
        );
      }
      const fullUser = await prisma.user.findUnique({ where: { id: customer.id } });
      if (!fullUser || !(await verifyPassword(parsed.data.currentPassword, fullUser.passwordHash))) {
        return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
      }
      passwordHash = await hashPassword(parsed.data.newPassword);
    }

    const updated = await prisma.user.update({
      where: { id: customer.id },
      data: {
        name: parsed.data.name,
        phone: parsed.data.phone || null,
        ...(passwordHash ? { passwordHash } : {}),
      },
      select: { id: true, name: true, email: true, phone: true, createdAt: true },
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    console.error("PATCH /api/account/profile error:", err);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
