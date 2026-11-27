import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import pg from "pg";

const root = process.cwd();
const sqlitePath = process.env.XORJA_SQLITE_SOURCE || path.join(root, "prisma", "dev.db");
const TABLES = Object.freeze([
  "Category",
  "Product",
  "ProductImage",
  "ProductVariant",
  "SiteSetting",
  "Banner",
  "Page",
  "ShippingMethod",
]);
const EXPECTED_PRODUCTION_ROWS = Object.freeze({
  Category: 8,
  Product: 86,
  ProductImage: 155,
  ProductVariant: 11,
  SiteSetting: 1,
  Banner: 2,
  Page: 6,
  ShippingMethod: 2,
});
const NEVER_IMPORT = new Set(["Session", "CartItem", "AdminUser", "AuditLog"]);
const targetUrl = process.env.DATABASE_URL_UNPOOLED || "";
const migrationTarget = process.env.XORJA_MIGRATION_TARGET || "";
const isProductionTarget = migrationTarget === "PRODUCTION";
const expectedHost = isProductionTarget
  ? process.env.XORJA_PRODUCTION_DATABASE_HOST || ""
  : process.env.XORJA_TEST_DATABASE_HOST || "";
const expectedBranch = isProductionTarget
  ? process.env.XORJA_EXPECTED_PRODUCTION_BRANCH_NAME || ""
  : process.env.XORJA_TEST_BRANCH_NAME || "";
const neonBranch = process.env.NEON_BRANCH || "";
const neonBranchId = process.env.NEON_BRANCH_ID || "";
const expectedBranchId = isProductionTarget
  ? process.env.XORJA_EXPECTED_PRODUCTION_BRANCH_ID || ""
  : neonBranchId;

function quoteIdentifier(value) {
  return '"' + value.replaceAll('"', '""') + '"';
}

function categoryRowsInParentOrder(rows) {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const visiting = new Set();
  const visited = new Set();
  const ordered = [];

  function visit(row) {
    if (visited.has(row.id)) return;
    if (visiting.has(row.id)) {
      throw new Error("Category parent cycle detected; no rows imported.");
    }
    visiting.add(row.id);
    if (row.parentId && byId.has(row.parentId)) visit(byId.get(row.parentId));
    visiting.delete(row.id);
    visited.add(row.id);
    ordered.push(row);
  }

  for (const row of rows) visit(row);
  return ordered;
}

function convertValue(value, pgType) {
  if (value === null || value === undefined) return null;
  if (pgType === "boolean") {
    return value === true || value === 1 || value === "1" || value === "true";
  }
  if (pgType.startsWith("timestamp")) {
    if (value instanceof Date) return value;
    const date =
      typeof value === "number" || /^\d{10,13}$/.test(String(value))
        ? new Date(Number(value))
        : new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new Error("Unparseable timestamp in an allowed source table; no rows committed.");
    }
    return date;
  }
  return value;
}

function safePgError(error, table) {
  if (error?.code === "23505") {
    const constraint = error.constraint ? ' (' + error.constraint + ')' : "";
    return 'Unique conflict in "' + table + '"' + constraint + "; the whole import was rolled back.";
  }
  if (error?.code === "23503") {
    const constraint = error.constraint ? ' (' + error.constraint + ')' : "";
    return 'Foreign-key conflict in "' + table + '"' + constraint + "; the whole import was rolled back.";
  }
  if (error?.code) {
    return 'PostgreSQL error ' + error.code + ' in "' + table + '"; the whole import was rolled back.';
  }
  return "Import failed in \"" + table + "\"; database details were withheld and the whole import was rolled back.";
}

async function main() {
  if (TABLES.some((table) => NEVER_IMPORT.has(table))) {
    throw new Error("Import allowlist includes a prohibited table.");
  }
  if (!fs.existsSync(sqlitePath)) {
    throw new Error("SQLite source database not found.");
  }
  if (!targetUrl) {
    throw new Error("Set DATABASE_URL_UNPOOLED to the selected Neon branch direct URL.");
  }
  if (!new Set(["TEST_BRANCH", "PRODUCTION"]).has(migrationTarget)) {
    throw new Error("Refusing import unless the target is explicitly set to TEST_BRANCH or PRODUCTION.");
  }
  if (!expectedBranch || !expectedBranchId.startsWith("br-") || neonBranch !== expectedBranch || neonBranchId !== expectedBranchId) {
    throw new Error("Refusing import: configured Neon branch name/ID do not match the explicitly selected target.");
  }
  if (isProductionTarget) {
    const expectedConfirmation = "IMPORT_8_TABLES_TO_PRODUCTION/" + expectedBranchId;
    if (
      expectedBranch !== "production" ||
      process.env.XORJA_PRODUCTION_IMPORT_CONFIRMATION !== expectedConfirmation
    ) {
      throw new Error("Refusing production import: exact production branch confirmation is missing.");
    }
  } else if (neonBranch.toLowerCase() === "production") {
    throw new Error("Refusing production import in TEST_BRANCH mode.");
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(targetUrl);
  } catch {
    throw new Error("DATABASE_URL_UNPOOLED is not a valid PostgreSQL URL.");
  }
  if (!parsedUrl.hostname.toLowerCase().endsWith(".neon.tech")) {
    throw new Error("Only a Neon endpoint is allowed.");
  }
  if (!["postgres:", "postgresql:"].includes(parsedUrl.protocol)) {
    throw new Error("DATABASE_URL_UNPOOLED must use PostgreSQL.");
  }
  if (parsedUrl.hostname.toLowerCase().includes("-pooler.")) {
    throw new Error("Use the direct/unpooled Neon endpoint.");
  }
  if (!expectedHost || parsedUrl.hostname !== expectedHost) {
    throw new Error("Selected-branch host confirmation is missing or does not match the direct URL.");
  }
  if (!["require", "verify-ca", "verify-full"].includes((parsedUrl.searchParams.get("sslmode") || "").toLowerCase())) {
    throw new Error("DATABASE_URL_UNPOOLED must require TLS.");
  }


  const sqlite = new DatabaseSync(sqlitePath, { readOnly: true });
  const pool = new pg.Pool({ connectionString: targetUrl, max: 1 });
  let client;
  let transactionOpen = false;
  let currentTable = "preflight";

  try {
    const sourceTableNames = new Set(
      sqlite
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
        .all()
        .map((row) => row.name),
    );
    const missingSource = TABLES.filter((table) => !sourceTableNames.has(table));
    if (missingSource.length) {
      throw new Error("SQLite source table(s) missing: " + missingSource.join(", ") + ".");
    }

    const sourceColumns = new Map();
    for (const table of TABLES) {
      const quoted = quoteIdentifier(table);
      sourceColumns.set(
        table,
        sqlite
          .prepare("PRAGMA table_info(" + quoted + ")")
          .all()
          .map((row) => row.name)
          .sort(),
      );
    }

    client = await pool.connect();
    const liveBranch = await client.query(
      "SELECT current_setting('neon.branch_id', true) AS branch_id",
    );
    if (liveBranch.rows[0]?.branch_id !== expectedBranchId) {
      throw new Error("Connected Neon branch ID does not match the explicitly selected target.");
    }
    const result = await client.query(
      "SELECT table_name, column_name, data_type FROM information_schema.columns " +
        "WHERE table_schema = 'public' AND table_name = ANY($1::text[]) " +
        "ORDER BY table_name, ordinal_position",
      [TABLES],
    );
    const targetColumns = new Map();
    for (const row of result.rows) {
      if (!targetColumns.has(row.table_name)) targetColumns.set(row.table_name, []);
      targetColumns.get(row.table_name).push({
        name: row.column_name,
        type: row.data_type,
      });
    }

    const missingTarget = TABLES.filter((table) => !targetColumns.has(table));
    if (missingTarget.length) {
      throw new Error(
        "Required PostgreSQL table(s) missing: " +
          missingTarget.join(", ") +
          ". Import stopped before any writes; apply the reviewed migration first.",
      );
    }

    for (const table of TABLES) {
      const source = sourceColumns.get(table);
      const target = targetColumns.get(table).map((column) => column.name).sort();
      if (source.length !== target.length || source.some((column, i) => column !== target[i])) {
        throw new Error('Column mismatch for "' + table + '"; no rows imported.');
      }
    }

    const sourceRows = new Map();
    for (const table of TABLES) {
      sourceRows.set(
        table,
        sqlite.prepare("SELECT * FROM " + quoteIdentifier(table)).all(),
      );
    }
    if (isProductionTarget) {
      const unexpectedCounts = TABLES.filter(
        (table) => sourceRows.get(table).length !== EXPECTED_PRODUCTION_ROWS[table],
      );
      if (unexpectedCounts.length) {
        throw new Error(
          "Production import stopped because the approved source row counts changed for: " +
            unexpectedCounts.join(", ") +
            ". No rows were added.",
        );
      }
    }
    sourceRows.set("Category", categoryRowsInParentOrder(sourceRows.get("Category")));
    await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
    transactionOpen = true;
    const beforeCounts = new Map();
    for (const table of TABLES) {
      currentTable = table;
      const count = await client.query(
        "SELECT COUNT(*)::bigint AS count FROM public." + quoteIdentifier(table),
      );
      beforeCounts.set(table, BigInt(count.rows[0].count));
    }
    if (isProductionTarget) {
      const occupied = TABLES.filter((table) => beforeCounts.get(table) !== 0n);
      if (occupied.length) {
        throw new Error(
          "Production import stopped because target table(s) are not empty: " +
            occupied.join(", ") +
            ". No rows were added.",
        );
      }
    }

    const imported = new Map();
    for (const table of TABLES) {
      currentTable = table;
      const columns = sourceColumns.get(table);
      const columnTypes = new Map(
        targetColumns.get(table).map((column) => [column.name, column.type]),
      );
      const columnSql = columns.map(quoteIdentifier).join(", ");
      const placeholders = columns.map((_, index) => "$" + (index + 1)).join(", ");
      let inserted = 0;

      for (const row of sourceRows.get(table)) {
        const values = columns.map((column) =>
          convertValue(row[column], columnTypes.get(column)),
        );
        await client.query(
          "INSERT INTO public." +
            quoteIdentifier(table) +
            " (" +
            columnSql +
            ") VALUES (" +
            placeholders +
            ")",
          values,
        );
        inserted += 1;
      }

      const after = await client.query(
        "SELECT COUNT(*)::bigint AS count FROM public." + quoteIdentifier(table),
      );
      const actualDelta = BigInt(after.rows[0].count) - beforeCounts.get(table);
      if (actualDelta !== BigInt(sourceRows.get(table).length) || inserted !== sourceRows.get(table).length) {
        throw new Error(
          'Row-count verification failed for "' + table + '"; the whole import was rolled back.',
        );
      }
      imported.set(table, inserted);
    }

    await client.query("COMMIT");
    transactionOpen = false;
    for (const table of TABLES) {
      console.log(
        '[migrate] ' +
          table +
          ": imported and verified " +
          imported.get(table) +
          " row(s).",
      );
    }
    console.log(
      "[migrate] " +
        (isProductionTarget ? "Production" : "Test-branch") +
        " import completed; Session, CartItem, AdminUser, and AuditLog were excluded.",
    );
  } catch (error) {
    if (transactionOpen && client) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // Keep the original failure as the useful report.
      }
    }
    console.error("[migrate] " + safePgError(error, currentTable));
    process.exitCode = 1;
  } finally {
    client?.release();
    sqlite.close();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("[migrate] " + (error?.message || "Import failed."));
  process.exitCode = 1;
});
