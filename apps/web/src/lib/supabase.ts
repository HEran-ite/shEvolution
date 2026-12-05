import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';

export const supabaseConfigured = Boolean(supabaseUrl && supabaseKey);

if (!supabaseConfigured) {
  console.warn(
    'Supabase env missing (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY). Auth and settings will not work until configured.',
  );
}

/** Browser Supabase client — auth + RLS for profiles/settings. */
export const supabase: SupabaseClient = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseKey || 'public-anon-key',
);
