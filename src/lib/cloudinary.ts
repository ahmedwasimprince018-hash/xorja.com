import crypto from "crypto";

export interface CloudinaryEnvironment {
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;
}

export interface CloudinaryCredentials {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

export class CloudinaryUploadError extends Error {
  constructor(
    readonly code: "UPSTREAM_NETWORK_ERROR" | "UPSTREAM_INVALID_JSON" | "UPSTREAM_HTTP_ERROR" | "UPSTREAM_INVALID_RESPONSE",
    readonly status?: number
  ) {
    super(code);
    this.name = "CloudinaryUploadError";
  }
}

export function resolveCloudinaryCredentials(
  runtimeEnv?: CloudinaryEnvironment,
  localEnv?: CloudinaryEnvironment,
  allowLocalFallback = false
): CloudinaryCredentials | null {
  const read = (key: keyof CloudinaryEnvironment) =>
    runtimeEnv?.[key]?.trim() ||
    (allowLocalFallback ? localEnv?.[key]?.trim() : undefined);

  const cloudName = read("CLOUDINARY_CLOUD_NAME");
  const apiKey = read("CLOUDINARY_API_KEY");
  const apiSecret = read("CLOUDINARY_API_SECRET");
  if (!cloudName || !apiKey || !apiSecret) return null;

  return { cloudName, apiKey, apiSecret };
}

export async function uploadToCloudinary(
  buffer: Uint8Array,
  mime: string,
  publicId: string,
  credentials: CloudinaryCredentials,
  fetcher: typeof fetch = fetch
): Promise<string> {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const folder = "xorja";
  const signPayload = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${credentials.apiSecret}`;
  const signature = crypto.createHash("sha1").update(signPayload).digest("hex");

  const body = new FormData();
  body.append("file", new Blob([new Uint8Array(buffer)], { type: mime }), publicId);
  body.append("api_key", credentials.apiKey);
  body.append("timestamp", timestamp);
  body.append("folder", folder);
  body.append("public_id", publicId);
  body.append("signature", signature);

  let response: Response;
  try {
    response = await fetcher(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(credentials.cloudName)}/image/upload`,
      { method: "POST", body }
    );
  } catch {
    throw new CloudinaryUploadError("UPSTREAM_NETWORK_ERROR");
  }

  let payload: { secure_url?: unknown };
  try {
    payload = (await response.json()) as { secure_url?: unknown };
  } catch {
    throw new CloudinaryUploadError("UPSTREAM_INVALID_JSON", response.status);
  }

  if (!response.ok) {
    throw new CloudinaryUploadError("UPSTREAM_HTTP_ERROR", response.status);
  }
  if (typeof payload.secure_url !== "string") {
    throw new CloudinaryUploadError("UPSTREAM_INVALID_RESPONSE", response.status);
  }

  let secureUrl: URL;
  try {
    secureUrl = new URL(payload.secure_url);
  } catch {
    throw new CloudinaryUploadError("UPSTREAM_INVALID_RESPONSE", response.status);
  }

  if (secureUrl.protocol !== "https:" || !secureUrl.hostname || secureUrl.username || secureUrl.password) {
    throw new CloudinaryUploadError("UPSTREAM_INVALID_RESPONSE", response.status);
  }

  return secureUrl.toString();
}
