import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "../config.js";

/**
 * Service-role client for server-side writes that bypass RLS:
 * - oauth_tokens (Gmail)
 * - evidence_items + Storage `vault` (Evidence)
 * Never expose this key to the web app.
 */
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

/** Same readiness check — Evidence vault persistence. */
export function vaultPersistenceEnabled(): boolean {
  return Boolean(supabaseAdmin);
}
