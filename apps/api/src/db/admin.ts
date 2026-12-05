import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "../config.js";

/** Service-role client for server-side oauth_tokens persistence (bypasses RLS). */
export const supabaseAdmin: SupabaseClient | null =
  config.supabase.url && config.supabase.serviceRoleKey
    ? createClient(config.supabase.url, config.supabase.serviceRoleKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      })
    : null;

export function oauthDbReady(): boolean {
  return Boolean(supabaseAdmin);
}
