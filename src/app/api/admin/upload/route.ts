import { NextRequest, NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getCurrentAdmin, recordAuditLog, verifySameOriginRequest } from "@/lib/auth";
import {
  CloudinaryEnvironment,
  CloudinaryUploadError,
  resolveCloudinaryCredentials,
  uploadToCloudinary,
} from "@/lib/cloudinary";

const ALLOWED_MIME = new Map<string, string>([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/gif", "gif"],
]);

function detectImageSignature(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47)
    return "image/png";
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return "image/gif";
  if (
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export async function POST(req: NextRequest) {
  if (!(await verifySameOriginRequest())) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "File exceeds 5MB limit" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const detectedMime = detectImageSignature(buffer);
    if (!detectedMime || !ALLOWED_MIME.has(detectedMime)) {
      return NextResponse.json(
        { error: "Invalid image file. Only JPEG, PNG, WebP, and GIF images are allowed." },
        { status: 400 }
      );
    }

    const ext = ALLOWED_MIME.get(detectedMime)!;
    const baseName = `xorja-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
    const filename = `${baseName}.${ext}`;

    let cloudflareEnv: CloudinaryEnvironment | undefined;
    try {
      cloudflareEnv = getCloudflareContext().env as CloudinaryEnvironment;
    } catch {
      // Standard local Next.js development does not always have a Cloudflare context.
    }

    const isLocalDevelopment = process.env.NODE_ENV === "development";
    const credentials = resolveCloudinaryCredentials(
      cloudflareEnv,
      isLocalDevelopment ? (process.env as CloudinaryEnvironment) : undefined,
      isLocalDevelopment
    );

    if (!credentials && !isLocalDevelopment) {
      console.error("POST /api/admin/upload failed", { code: "CLOUDINARY_CONFIG_MISSING" });
      return NextResponse.json(
        { error: "Image upload is unavailable because Cloudinary runtime configuration is missing." },
        { status: 503 }
      );
    }

    let url: string | null = null;
    if (credentials) {
      try {
        url = await uploadToCloudinary(buffer, detectedMime, baseName, credentials);
      } catch (error) {
        const code = error instanceof CloudinaryUploadError ? error.code : "UPLOAD_ERROR";
        const status = error instanceof CloudinaryUploadError ? error.status : undefined;
        console.error("POST /api/admin/upload failed", { code, ...(status ? { status } : {}) });
        return NextResponse.json({ error: "Cloudinary image upload failed." }, { status: 502 });
      }
    }

    if (!url) {
      try {
        const uploadDir = path.join(process.cwd(), "public", "uploads", "custom");
        await fs.mkdir(uploadDir, { recursive: true });
        await fs.writeFile(path.join(uploadDir, filename), buffer);
        url = `/uploads/custom/${filename}`;
      } catch {
        return NextResponse.json(
          {
            error:
              "Local disk uploads are unavailable in serverless runtime. Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in Cloudflare environment variables.",
          },
          { status: 503 }
        );
      }
    }

    await recordAuditLog({
      actorType: "ADMIN",
      actorId: admin.id,
      actorEmail: admin.email,
      action: "IMAGE_UPLOADED",
      entityType: "Upload",
      details: { url, mime: detectedMime, bytes: buffer.length },
    });

    return NextResponse.json({ url }, { status: 201 });
  } catch {
    console.error("POST /api/admin/upload failed", { code: "UPLOAD_ERROR" });
    return NextResponse.json({ error: "Failed to upload image" }, { status: 500 });
  }
}
