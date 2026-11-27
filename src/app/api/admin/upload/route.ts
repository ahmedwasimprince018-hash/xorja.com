import { NextRequest, NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { getCurrentAdmin, recordAuditLog, verifySameOriginRequest } from "@/lib/auth";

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

async function uploadToCloudinary(
  buffer: Buffer,
  mime: string,
  publicId: string
): Promise<string | null> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (!cloudName || !apiKey || !apiSecret) return null;

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const folder = "xorja";
  const signPayload = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash("sha1").update(signPayload).digest("hex");

  const body = new FormData();
  const blob = new Blob([new Uint8Array(buffer)], { type: mime });
  body.append("file", blob, publicId);
  body.append("api_key", apiKey);
  body.append("timestamp", timestamp);
  body.append("folder", folder);
  body.append("public_id", publicId);
  body.append("signature", signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: "POST",
    body,
  });
  const data = (await res.json()) as { secure_url?: string; error?: { message?: string } };
  if (!res.ok || !data.secure_url) {
    throw new Error(data.error?.message || "Cloudinary upload failed");
  }
  return data.secure_url;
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

    // Use Cloudinary when configured (recommended for Cloudflare Workers production)
    let url = await uploadToCloudinary(buffer, detectedMime, baseName);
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
  } catch (err) {
    console.error("POST /api/admin/upload error:", err);
    return NextResponse.json({ error: "Failed to upload image" }, { status: 500 });
  }
}
