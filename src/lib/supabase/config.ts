/**
 * Supabase connection settings, from environment variables (see
 * SUPABASE_SETUP.md). Both are public by design: the publishable (anon) key
 * only allows what the database's row level security allows.
 * Without them, Sunward runs as before with test data and no real accounts.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);
