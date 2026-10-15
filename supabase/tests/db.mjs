// A Supabase-like Postgres in-process (PGlite): roles, auth.uid(), auth.users, then Sunward's migrations + seed.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");

export async function createDb({ seed = true } = {}) {
  const db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    create schema auth;
    grant usage on schema auth to anon, authenticated;
    create table auth.users (id uuid primary key, email text unique, encrypted_password text, raw_user_meta_data jsonb default '{}'::jsonb, email_confirmed_at timestamptz, created_at timestamptz default now());
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant execute on function auth.uid() to anon, authenticated;
  `);
  // Every migration, oldest first, the same order Supabase runs them in.
  for (const f of readdirSync(`${ROOT}/migrations`).filter((f) => f.endsWith(".sql")).sort())
    await db.exec(readFileSync(`${ROOT}/migrations/${f}`, "utf8"));
  if (seed) await db.exec(readFileSync(`${ROOT}/seed/topics.sql`, "utf8"));
  return db;
}

/** Runs `fn` as a given role and user (like a PostgREST request), in a transaction. */
export async function as(db, uid, fn) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid ?? ""]);
    await tx.exec(`set local role ${uid ? "authenticated" : "anon"}`);
    return fn(tx);
  });
}
