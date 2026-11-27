import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import {
  CloudinaryUploadError,
  resolveCloudinaryCredentials,
  uploadToCloudinary,
} from "../src/lib/cloudinary.ts";

const runtimeCredentials = {
  CLOUDINARY_CLOUD_NAME: "test-cloud",
  CLOUDINARY_API_KEY: "test-api-key",
  CLOUDINARY_API_SECRET: "test-api-secret",
};

test("resolves all Cloudflare runtime credentials without requiring CLOUDINARY_URL", () => {
  const credentials = resolveCloudinaryCredentials(runtimeCredentials);
  assert.deepEqual(credentials, {
    cloudName: "test-cloud",
    apiKey: "test-api-key",
    apiSecret: "test-api-secret",
  });
});

test("allows process environment fallback only when explicitly enabled for local development", () => {
  assert.equal(resolveCloudinaryCredentials(undefined, runtimeCredentials, false), null);
  assert.deepEqual(
    resolveCloudinaryCredentials(undefined, runtimeCredentials, true),
    { cloudName: "test-cloud", apiKey: "test-api-key", apiSecret: "test-api-secret" }
  );
});

test("sends a signed upload and returns only an HTTPS secure_url", async () => {
  let requestUrl = "";
  let requestBody;
  const fakeFetch = async (url, init) => {
    requestUrl = String(url);
    requestBody = init.body;
    return new Response(
      JSON.stringify({ secure_url: "https://res.cloudinary.com/test-cloud/image/upload/xorja/test.jpg" }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  };

  const result = await uploadToCloudinary(
    new Uint8Array([1, 2, 3]),
    "image/png",
    "xorja-test-image",
    { cloudName: "test-cloud", apiKey: "test-api-key", apiSecret: "test-api-secret" },
    fakeFetch
  );

  assert.equal(requestUrl, "https://api.cloudinary.com/v1_1/test-cloud/image/upload");
  assert.equal(result, "https://res.cloudinary.com/test-cloud/image/upload/xorja/test.jpg");
  assert.ok(requestBody instanceof FormData);
  assert.equal(requestBody.get("api_key"), "test-api-key");
  assert.equal(requestBody.get("folder"), "xorja");
  assert.equal(requestBody.get("public_id"), "xorja-test-image");

  const timestamp = requestBody.get("timestamp");
  const payload = `folder=xorja&public_id=xorja-test-image&timestamp=${timestamp}test-api-secret`;
  const expectedSignature = createHash("sha1").update(payload).digest("hex");
  assert.equal(requestBody.get("signature"), expectedSignature);
});

test("rejects non-HTTPS Cloudinary response URLs", async () => {
  await assert.rejects(
    uploadToCloudinary(
      new Uint8Array([1]),
      "image/png",
      "xorja-test-image",
      { cloudName: "test-cloud", apiKey: "test-api-key", apiSecret: "test-api-secret" },
      async () => new Response(JSON.stringify({ secure_url: "http://res.cloudinary.com/image.jpg" }), { status: 200 })
    ),
    (error) => error instanceof CloudinaryUploadError && error.code === "UPSTREAM_INVALID_RESPONSE"
  );
});

test("reports upstream HTTP status without including response text", async () => {
  await assert.rejects(
    uploadToCloudinary(
      new Uint8Array([1]),
      "image/png",
      "xorja-test-image",
      { cloudName: "test-cloud", apiKey: "test-api-key", apiSecret: "test-api-secret" },
      async () => new Response(JSON.stringify({ error: { message: "sensitive-response-content" } }), { status: 401 })
    ),
    (error) =>
      error instanceof CloudinaryUploadError &&
      error.code === "UPSTREAM_HTTP_ERROR" &&
      error.status === 401 &&
      !error.message.includes("sensitive-response-content")
  );
});
