import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const isWin = process.platform === "win32";
const args = process.argv.slice(2);
const shouldDeploy = args.includes("--deploy");

function runBin(binName, binArgs, extraEnv = {}) {
  const binPath = path.join(root, "node_modules", ".bin", isWin ? `${binName}.cmd` : binName);
  const res = spawnSync(binPath, binArgs, {
    cwd: root,
    env: { ...process.env, ...extraEnv },
    stdio: "inherit",
    shell: isWin,
  });
  return res.status ?? 1;
}

function cleanPrismaTempFiles() {
  const clientDir = path.join(root, "node_modules", ".prisma", "client");
  if (!fs.existsSync(clientDir)) return;
  for (const name of fs.readdirSync(clientDir)) {
    if (name.includes(".tmp")) {
      try {
        fs.unlinkSync(path.join(clientDir, name));
      } catch {
        // ignore locked temp file
      }
    }
  }
}

const buildDatabaseUrl =
  process.env.CLOUDFLARE_DATABASE_URL ||
  (process.env.DATABASE_URL?.startsWith("postgres") ? process.env.DATABASE_URL : "") ||
  "postgresql://build:build@localhost:5432/xorja";

const cfEnv = {
  OPENNEXT_CLOUDFLARE: "1",
  CLOUDFLARE_BUILD: "1",
  DATABASE_URL: buildDatabaseUrl,
  DATABASE_URL_UNPOOLED:
    process.env.CLOUDFLARE_DATABASE_URL_UNPOOLED ||
    (process.env.DATABASE_URL_UNPOOLED?.startsWith("postgres")
      ? process.env.DATABASE_URL_UNPOOLED
      : buildDatabaseUrl),
};

let status = 1;
try {
  cleanPrismaTempFiles();
  console.log("[cf-build] Building OpenNext Cloudflare Worker bundle for xorja-com...");
  status = runBin("opennextjs-cloudflare", ["build"], cfEnv);
  if (status === 0 && shouldDeploy) {
    console.log("[cf-build] Deploying Worker xorja-com to Cloudflare...");
    status = runBin("opennextjs-cloudflare", ["deploy"], cfEnv);
  }
} finally {
  // Restore local Prisma SQLite client if local .env uses SQLite so local dev keeps working
  const envFile = path.join(root, ".env");
  const usesLocalSqlite =
    fs.existsSync(envFile) && fs.readFileSync(envFile, "utf8").includes("file:./dev.db");
  if (usesLocalSqlite) {
    console.log("[cf-build] Restoring local SQLite Prisma Client...");
    for (let attempt = 1; attempt <= 3; attempt++) {
      cleanPrismaTempFiles();
      const restoreStatus = runBin("prisma", ["generate", "--schema", "prisma/schema.prisma"]);
      if (restoreStatus === 0) break;
      if (attempt < 3) {
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 750);
      }
    }
  }
}

process.exit(status);
