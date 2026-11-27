import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function loadLocalEnvFallback() {
  const envPath = path.join(root, ".env");
  if (!fs.existsSync(envPath)) return {};
  const out = {};
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

function runBin(binName, args, env) {
  const isWin = process.platform === "win32";
  const binPath = path.join(root, "node_modules", ".bin", isWin ? `${binName}.cmd` : binName);
  const res = spawnSync(binPath, args, {
    cwd: root,
    env,
    stdio: "inherit",
    shell: isWin,
  });
  return res.status ?? 1;
}

const isCloudflareBuild =
  process.env.OPENNEXT_CLOUDFLARE === "1" ||
  process.env.NEXT_PRIVATE_STANDALONE === "true" ||
  Boolean(process.env.WORKERS_CI) ||
  Boolean(process.env.CF_PAGES) ||
  process.env.CLOUDFLARE_BUILD === "1";

const localEnv = loadLocalEnvFallback();
const schemaPath = isCloudflareBuild
  ? "prisma/schema.postgresql.prisma"
  : "prisma/schema.prisma";

const buildDatabaseUrl = isCloudflareBuild
  ? process.env.DATABASE_URL || "postgresql://build:build@localhost:5432/xorja"
  : process.env.DATABASE_URL || localEnv.DATABASE_URL || "file:./dev.db";

const buildDatabaseUrlUnpooled = isCloudflareBuild
  ? process.env.DATABASE_URL_UNPOOLED ||
    localEnv.DATABASE_URL_UNPOOLED ||
    buildDatabaseUrl
  : process.env.DATABASE_URL_UNPOOLED || localEnv.DATABASE_URL_UNPOOLED || "";

const childEnv = {
  ...process.env,
  DATABASE_URL: buildDatabaseUrl,
  ...(isCloudflareBuild || buildDatabaseUrlUnpooled
    ? { DATABASE_URL_UNPOOLED: buildDatabaseUrlUnpooled }
    : {}),
};

console.log(
  `[build-next] Mode: ${isCloudflareBuild ? "Cloudflare Workers (PostgreSQL)" : "Standard Node.js (Local)"} | Schema: ${schemaPath}`
);

let genStatus = 1;
for (let attempt = 1; attempt <= 2; attempt++) {
  genStatus = runBin("prisma", ["generate", "--schema", schemaPath], childEnv);
  if (genStatus === 0) break;
  if (attempt === 1) {
    console.warn("[build-next] prisma generate failed, retrying once...");
  }
}

if (genStatus !== 0) {
  process.exit(genStatus);
}

if (isCloudflareBuild) {
  const postgresClientDir = path.join(root, "node_modules", ".prisma", "xorja-postgresql-client");
  const activeClientDir = path.join(root, "node_modules", ".prisma", "client");
  if (!fs.existsSync(postgresClientDir)) {
    console.error("[build-next] PostgreSQL Prisma Client output was not generated.");
    process.exit(1);
  }
  try {
    fs.cpSync(postgresClientDir, activeClientDir, { recursive: true, force: true });
    console.log("[build-next] Activated the PostgreSQL Prisma Client for the Cloudflare bundle.");
  } catch {
    console.error("[build-next] Could not activate the PostgreSQL Prisma Client for the Cloudflare bundle.");
    process.exit(1);
  }
}

const nextStatus = runBin("next", ["build"], childEnv);
process.exit(nextStatus);
