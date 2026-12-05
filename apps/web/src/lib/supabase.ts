import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';

/** True when web env has Supabase URL + anon key (auth/login). */
export const supabaseConfigured = Boolean(supabaseUrl && supabaseKey);

/**
 * Soft client so the app still boots without Supabase.
 * Auth pages need real keys in apps/web/.env.
 */
export const supabase: SupabaseClient = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseKey || 'public-anon-placeholder',
);
