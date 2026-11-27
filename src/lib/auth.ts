import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { prisma } from "./prisma";

export const CUSTOMER_COOKIE = "xorja_customer_session";
export const ADMIN_COOKIE = "xorja_admin_session";
export const CART_COOKIE = "xorja_cart_token";

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days
const ADMIN_SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

// In-memory sliding-window rate limiter per IP + bucket
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
  key: string,
  maxRequests = 20,
  windowMs = 60_000
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = rateLimitStore.get(key);
  if (!entry || entry.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((entry.resetAt - now) / 1000),
    };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export async function getClientIp(): Promise<string> {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return hdrs.get("x-real-ip") || "127.0.0.1";
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

function hashSessionToken(token: string, actorType: "CUSTOMER" | "ADMIN"): string {
  let secret: string;
  if (actorType === "ADMIN") {
    const configuredSecret = process.env.ADMIN_SESSION_SECRET || process.env.SESSION_SECRET;
    if (process.env.NODE_ENV === "production") {
      if (!configuredSecret || Buffer.byteLength(configuredSecret, "utf8") < 32) {
        throw new Error("ADMIN_SESSION_SECRET or SESSION_SECRET must contain at least 32 bytes in production.");
      }
      secret = configuredSecret;
    } else {
      secret = configuredSecret || "xorja-dev-admin-secret";
    }
  } else {
    secret = process.env.SESSION_SECRET || "xorja-dev-customer-secret";
  }
  return crypto.createHmac("sha256", secret).update(token).digest("hex");
}

export async function createCustomerSession(userId: string) {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken, "CUSTOMER");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.session.create({
    data: {
      tokenHash,
      actorType: "CUSTOMER",
      userId,
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(CUSTOMER_COOKIE, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function createAdminSession(adminUserId: string) {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken, "ADMIN");
  const expiresAt = new Date(Date.now() + ADMIN_SESSION_TTL_MS);

  await prisma.session.create({
    data: {
      tokenHash,
      actorType: "ADMIN",
      adminUserId,
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function getCurrentCustomer() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(CUSTOMER_COOKIE)?.value;
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken, "CUSTOMER");
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          isActive: true,
          createdAt: true,
        },
      },
    },
  });

  if (
    !session ||
    session.actorType !== "CUSTOMER" ||
    session.expiresAt < new Date() ||
    !session.user ||
    !session.user.isActive
  ) {
    return null;
  }

  return session.user;
}

export async function getCurrentAdmin() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(ADMIN_COOKIE)?.value;
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken, "ADMIN");
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      adminUser: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          lastLoginAt: true,
        },
      },
    },
  });

  if (
    !session ||
    session.actorType !== "ADMIN" ||
    session.expiresAt < new Date() ||
    !session.adminUser ||
    !session.adminUser.isActive
  ) {
    return null;
  }

  return session.adminUser;
}

export async function clearCustomerSession() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(CUSTOMER_COOKIE)?.value;
  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken, "CUSTOMER");
    await prisma.session.deleteMany({ where: { tokenHash } });
  }
  cookieStore.delete(CUSTOMER_COOKIE);
}

export async function clearAdminSession() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(ADMIN_COOKIE)?.value;
  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken, "ADMIN");
    await prisma.session.deleteMany({ where: { tokenHash } });
  }
  cookieStore.delete(ADMIN_COOKIE);
}

export async function recordAuditLog(params: {
  actorType: "ADMIN" | "CUSTOMER" | "SYSTEM";
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown> | string | null;
}) {
  try {
    const ipAddress = await getClientIp();
    await prisma.auditLog.create({
      data: {
        actorType: params.actorType,
        actorId: params.actorId ?? null,
        actorEmail: params.actorEmail ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        details:
          typeof params.details === "string"
            ? params.details
            : params.details
            ? JSON.stringify(params.details)
            : null,
        ipAddress,
      },
    });
  } catch {
    // Non-blocking audit logging
  }
}

export async function verifySameOriginRequest(): Promise<boolean> {
  try {
    const hdrs = await headers();
    const origin = hdrs.get("origin");
    const host = hdrs.get("host");
    if (!origin || !host) return false;
    const parsedOrigin = new URL(origin);
    if (parsedOrigin.origin !== origin || !["http:", "https:"].includes(parsedOrigin.protocol)) {
      return false;
    }
    if (process.env.NODE_ENV === "production" && parsedOrigin.protocol !== "https:") {
      return false;
    }
    return parsedOrigin.host.toLowerCase() === host.trim().toLowerCase();
  } catch {
    return false;
  }
}
