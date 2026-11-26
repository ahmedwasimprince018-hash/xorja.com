import { NextResponse } from "next/server";
import { clearCustomerSession, getCurrentCustomer } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentCustomer();
  return NextResponse.json({ user });
}

export async function POST() {
  await clearCustomerSession();
  return NextResponse.json({ ok: true });
}
