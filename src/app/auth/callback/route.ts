import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServer, safeNext } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/config";

/**
 * Where Supabase sends people back after Google sign-in, confirming their
 * email, or opening a password-reset link. Exchanges the one-time code for a
 * session (stored in cookies) and continues to ?next=… on this site.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"));
  const back = (path: string) => NextResponse.redirect(new URL(path, url.origin));

  if (!supabaseConfigured) return back("/");
  const error = url.searchParams.get("error_description") ?? url.searchParams.get("error");
  if (error) return back(`/account?auth_error=${encodeURIComponent(error)}`);
  if (!code) return back("/account?auth_error=missing_code");

  const supabase = await createSupabaseServer();
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) return back(`/account?auth_error=${encodeURIComponent(exchangeError.message)}`);
  return back(next);
}
