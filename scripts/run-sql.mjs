// Runs SQL files against your Supabase database from the terminal, each file
// in one go (no copy-paste through the SQL Editor).
//
//   PowerShell:  $env:DATABASE_URL = "postgresql://postgres.xxxx:PASSWORD@aws-0-....pooler.supabase.com:5432/postgres"
//   then:        node scripts/run-sql.mjs supabase/migrations/20261017000000_messages.sql supabase/migrations/20261018000000_profiles.sql
//
// DATABASE_URL is the "Session pooler" connection string from Supabase
// (Connect button at the top of the dashboard). Keep it on your computer:
// never commit it or paste it anywhere else.
// Optional: PGSSLROOTCERT=path to the certificate from Project Settings →
// Database → SSL Configuration, to check the server's identity.
import { readFileSync } from "node:fs";
import pg from "pg";

const url = process.env.DATABASE_URL;
const files = process.argv.slice(2);
if (!url || !files.length) {
  console.error("Set DATABASE_URL first, then: node scripts/run-sql.mjs <file.sql> [more.sql ...]");
  process.exit(1);
}

const host = new URL(url).hostname;
const local = host === "localhost" || host === "127.0.0.1";
const ca = process.env.PGSSLROOTCERT;
const client = new pg.Client({
  connectionString: url.replace(/[?&]sslmode=[^&]*/, ""),
  ssl: local ? false : ca ? { ca: readFileSync(ca, "utf8") } : { rejectUnauthorized: false },
});
client.on("notice", () => {});

await client.connect();
let failed = false;
for (const file of files) {
  const sql = readFileSync(file, "utf8");
  try {
    await client.query(sql);
    console.log(`✓ ${file}`);
  } catch (e) {
    failed = true;
    const line = e.position ? sql.slice(0, Number(e.position)).split("\n").length : null;
    console.error(`✗ ${file}${line ? ` (line ${line})` : ""}: ${e.message}`);
    // The files run in one transaction: after an error nothing from that file is kept.
    await client.query("rollback").catch(() => {});
    break;
  }
}
await client.query("notify pgrst, 'reload schema'").catch(() => {});
await client.end();
process.exit(failed ? 1 : 0);
