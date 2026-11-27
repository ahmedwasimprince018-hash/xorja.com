#!/usr/bin/env node

import { createInterface } from "node:readline";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { pathToFileURL } from "node:url";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";

const PASSWORD_COST = 12;
const PASSWORD_MAX_BYTES = 72; // bcrypt truncates input after 72 UTF-8 bytes.

class SafeStop extends Error {}

function generatePrismaClient(schema, databaseUrl) {
  const prismaCli = path.join(process.cwd(), "node_modules", "prisma", "build", "index.js");
  const result = spawnSync(process.execPath, [prismaCli, "generate", "--schema", schema], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
      ...(schema.includes("postgresql") ? { DATABASE_URL_UNPOOLED: databaseUrl } : {}),
    },
    windowsHide: true,
    // Prisma's CLI exits non-zero when all standard streams are ignored on Windows.
    // Capture and discard output so diagnostics cannot echo environment values.
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (result.error) {
    console.error(`Prisma Client generation process failed (${result.error.code || "UNKNOWN"}).`);
    return false;
  }
  if (result.status !== 0) {
    console.error(`Prisma Client generation exited with status ${result.status ?? "unknown"}.`);
    return false;
  }
  return true;
}

export function isValidAdminEmail(value) {
  return (
    typeof value === "string" &&
    value.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
  );
}

export function validateAdminPassword(value) {
  if (typeof value !== "string" || value.length < 16) {
    return "Use a password with at least 16 characters.";
  }
  if (Buffer.byteLength(value, "utf8") > PASSWORD_MAX_BYTES) {
    return "Password is too long for the application's bcrypt format (maximum 72 UTF-8 bytes).";
  }
  if (!/^[\x20-\x7e]+$/.test(value)) {
    return "Use printable ASCII characters for password compatibility.";
  }
  if (!/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/[0-9]/.test(value) || !/[^A-Za-z0-9]/.test(value)) {
    return "Include uppercase, lowercase, a number, and a symbol.";
  }
  return null;
}

function parseArgs(argv) {
  const options = { help: false, selfTest: false, allowProduction: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--self-test") options.selfTest = true;
    else if (arg === "--allow-production") options.allowProduction = true;
    else if (arg === "--expect-branch" || arg === "--expect-branch-id") {
      const value = argv[index + 1];
      if (!value || value.startsWith("--")) throw new SafeStop(`Missing value for ${arg}.`);
      options[arg === "--expect-branch" ? "expectedBranch" : "expectedBranchId"] = value;
      index += 1;
    } else {
      throw new SafeStop(`Unknown option: ${arg}`);
    }
  }
  return options;
}

function requiredEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new SafeStop(`Required environment variable is missing: ${name}.`);
  return value;
}

function validateTarget(options) {
  const branch = requiredEnv("NEON_BRANCH");
  const branchId = requiredEnv("NEON_BRANCH_ID");
  const expectedBranch = options.expectedBranch;
  const expectedBranchId = options.expectedBranchId;
  const directUrl = requiredEnv("DATABASE_URL_UNPOOLED");

  if (!expectedBranch || !expectedBranchId) {
    throw new SafeStop("Pass both --expect-branch and --expect-branch-id to pin the intended Neon branch.");
  }
  if (branch !== expectedBranch || branchId !== expectedBranchId || !/^br-[a-z0-9-]+$/i.test(branchId)) {
    throw new SafeStop("Neon branch name/ID do not match the explicitly selected target. No changes were made.");
  }

  let parsed;
  try {
    parsed = new URL(directUrl);
  } catch {
    throw new SafeStop("DATABASE_URL_UNPOOLED is not a valid PostgreSQL URL.");
  }
  if (!["postgres:", "postgresql:"].includes(parsed.protocol) || !parsed.hostname.toLowerCase().endsWith(".neon.tech")) {
    throw new SafeStop("Only a Neon PostgreSQL connection is allowed.");
  }
  if (parsed.hostname.toLowerCase().includes("-pooler.")) {
    throw new SafeStop("Use the direct/unpooled Neon endpoint for this one-time operation.");
  }
  if (!["require", "verify-full"].includes((parsed.searchParams.get("sslmode") || "").toLowerCase())) {
    throw new SafeStop("The Neon connection must require TLS (sslmode=require or verify-full).");
  }

  const isProduction = branch.toLowerCase() === "production";
  if (isProduction && !options.allowProduction) {
    throw new SafeStop("Production is blocked by default. Use --allow-production only after separate approval.");
  }
  if (!isProduction && options.allowProduction) {
    throw new SafeStop("--allow-production is valid only for the explicitly selected production branch.");
  }
  return { branch, branchId, isProduction, directUrl };
}

async function readLine(prompt) {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await terminal.question(prompt);
  } finally {
    terminal.close();
  }
}

async function readHiddenPassword() {
  const input = process.stdin;
  if (!input.isTTY || typeof input.setRawMode !== "function") {
    throw new SafeStop("ADMIN_PASSWORD is unset and no interactive hidden-password terminal is available.");
  }

  process.stdout.write("Admin password (hidden): ");
  return new Promise((resolve, reject) => {
    let password = "";
    const finish = (error) => {
      input.off("data", onData);
      input.setRawMode(false);
      input.pause();
      process.stdout.write("\n");
      if (error) reject(error);
      else resolve(password);
    };
    const onData = (buffer) => {
      for (const char of buffer.toString("utf8")) {
        if (char === "\u0003") return finish(new SafeStop("Password entry cancelled."));
        if (char === "\r" || char === "\n") return finish();
        if (char === "\u0008" || char === "\u007f") password = password.slice(0, -1);
        else if (char >= " " && char <= "~") password += char;
      }
    };
    input.setRawMode(true);
    input.resume();
    input.on("data", onData);
  });
}

function runSelfTest() {
  const valid = "Xorja-Temp-Admin-2026!";
  const cases = [
    isValidAdminEmail("admin@example.com"),
    !isValidAdminEmail("admin-at-example"),
    validateAdminPassword(valid) === null,
    validateAdminPassword("weak") !== null,
    validateAdminPassword("NoDigitsOrSymbolHere") !== null,
  ];
  if (cases.some((result) => !result)) throw new SafeStop("Provisioning validation self-test failed.");
  console.log("Provisioning validation self-test: PASS");
}

async function getCredentials(isProduction) {
  let email = process.env.ADMIN_EMAIL?.trim() || "";
  let name = process.env.ADMIN_NAME?.trim() || "";
  let password = process.env.ADMIN_PASSWORD || "";
  delete process.env.ADMIN_PASSWORD;

  try {
    if (!email) email = (await readLine("Admin email: ")).trim();
    if (!name) name = (await readLine("Admin name: ")).trim();
    if (!password) password = await readHiddenPassword();

    email = email.toLowerCase();
    if (!isValidAdminEmail(email)) throw new SafeStop("Enter a valid admin email address.");
    if (!name || name.length > 100) throw new SafeStop("Admin name must contain 1–100 characters.");
    const passwordError = validateAdminPassword(password);
    if (passwordError) throw new SafeStop(passwordError);

    if (isProduction) {
      const expected = `PROVISION ADMIN ON production/${process.env.NEON_BRANCH_ID}`;
      let confirmation = process.env.XORJA_PRODUCTION_ADMIN_CONFIRMATION || "";
      delete process.env.XORJA_PRODUCTION_ADMIN_CONFIRMATION;
      if (!confirmation && process.stdin.isTTY) {
        confirmation = await readLine(`Separate approval is required. Type exactly "${expected}" to continue: `);
      }
      if (confirmation !== expected) throw new SafeStop("Production confirmation did not match. No changes were made.");
    }

    return { email, name, password };
  } catch (error) {
    password = "";
    throw error;
  } finally {
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_NAME;
  }
}

async function main() {
  let options;
  let credentials;
  let prisma;
  let passwordHash = "";
  try {
    options = parseArgs(process.argv.slice(2));
    if (options.help) {
      console.log("Usage: node scripts/provision-admin.mjs --expect-branch NAME --expect-branch-id ID [--allow-production]");
      console.log("Create-only: an existing admin is never updated or reset. Requires DATABASE_URL_UNPOOLED and Neon branch metadata.");
      return;
    }
    if (options.selfTest) {
      runSelfTest();
      return;
    }

    const target = validateTarget(options);
    credentials = await getCredentials(target.isProduction);
    if (!generatePrismaClient("prisma/schema.postgresql.prisma", target.directUrl)) {
      throw new SafeStop("PostgreSQL Prisma Client generation failed; no account was created.");
    }
    let PrismaClient;
    try {
      ({ PrismaClient } = await import("../node_modules/.prisma/xorja-postgresql-client/index.js"));
    } catch {
      throw new SafeStop("PostgreSQL Prisma Client could not be loaded; no account was created.");
    }
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: target.directUrl, max: 1 }),
      // Keep Prisma's raw adapter diagnostics from echoing connection details.
      log: [],
    });

    try {
      await prisma.$connect();
      const [branchIdentity] = await prisma.$queryRawUnsafe(
        "SELECT current_setting('neon.branch_id', true) AS \"branchId\"",
      );
      if (branchIdentity?.branchId !== target.branchId) {
        throw new SafeStop("Connected Neon branch ID does not match the explicitly selected target.");
      }
      const existing = await prisma.adminUser.findUnique({ where: { email: credentials.email }, select: { id: true } });
      if (existing) throw new SafeStop("An AdminUser with that email already exists. No changes were made.");

      // Match src/lib/auth.ts: hashPassword() uses bcryptjs with cost 12.
      passwordHash = await bcrypt.hash(credentials.password, PASSWORD_COST);
      await prisma.adminUser.create({
        data: { name: credentials.name, email: credentials.email, passwordHash },
        select: { id: true },
      });
      console.log(`Admin account created on the explicitly selected ${target.isProduction ? "production" : "non-production"} branch.`);
    } catch (error) {
      if (error instanceof SafeStop) throw error;
      if (error?.code === "P2002") throw new SafeStop("An AdminUser with that email already exists. No changes were made.");
      const safeCode = typeof error?.code === "string" && /^P\d{4}$/.test(error.code) ? ` (${error.code})` : "";
      throw new SafeStop(`Admin provisioning failed${safeCode}; database details were suppressed.`);
    }
  } catch (error) {
    console.error(error instanceof SafeStop ? error.message : "Admin provisioning failed; details were suppressed.");
    process.exitCode = 1;
  } finally {
    passwordHash = "";
    if (credentials) credentials.password = "";
    await prisma?.$disconnect().catch(() => {});
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
