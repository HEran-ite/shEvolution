import { isLang, type Lang } from "@biruh-enat/shared";
import { supabase } from "../../../lib/supabase";

export type UserProfile = {
  id: string;
  alias: string | null;
  lang: Lang;
  auto_delete_hours: number;
  auto_delete_enabled: boolean;
  require_export_consent: boolean;
};

const DEFAULT_RETENTION_HOURS = 24;
const DEFAULT_AUTO_DELETE_ENABLED = true;
const DEFAULT_EXPORT_CONSENT = true;

const ALLOWED_RETENTION_HOURS = [24, 48, 72, 168];

const PROFILE_FIELDS =
  "id, alias, lang, auto_delete_hours, auto_delete_enabled, require_export_consent";

const PROFILE_FIELDS_LEGACY = "id, alias, lang, auto_delete_hours";

function prefsKey(userId: string) {
  return `dn.privacyPrefs.${userId}`;
}

type LocalPrefs = {
  auto_delete_enabled?: boolean;
  require_export_consent?: boolean;
};

function readLocalPrefs(userId: string): LocalPrefs {
  try {
    const raw = localStorage.getItem(prefsKey(userId));
    return raw ? (JSON.parse(raw) as LocalPrefs) : {};
  } catch {
    return {};
  }
}

function writeLocalPrefs(userId: string, patch: LocalPrefs) {
  const next = { ...readLocalPrefs(userId), ...patch };
  localStorage.setItem(prefsKey(userId), JSON.stringify(next));
}

function withDefaults(
  row: {
    id: string;
    alias: string | null;
    lang?: string;
    auto_delete_hours?: number;
    auto_delete_enabled?: boolean | null;
    require_export_consent?: boolean | null;
  },
  local: LocalPrefs,
): UserProfile {
  return {
    id: row.id,
    alias: row.alias,
    lang: isLang(row.lang) ? row.lang : "am",
    auto_delete_hours: row.auto_delete_hours ?? DEFAULT_RETENTION_HOURS,
    auto_delete_enabled:
      row.auto_delete_enabled ??
      local.auto_delete_enabled ??
      DEFAULT_AUTO_DELETE_ENABLED,
    require_export_consent:
      row.require_export_consent ??
      local.require_export_consent ??
      DEFAULT_EXPORT_CONSENT,
  };
}

function isMissingColumnError(error: unknown): boolean {
  const msg = String(
    error && typeof error === "object" && "message" in error
      ? (error as { message: unknown }).message
      : error,
  ).toLowerCase();
  return (
    msg.includes("auto_delete_enabled") ||
    msg.includes("require_export_consent") ||
    msg.includes("column") ||
    msg.includes("schema cache")
  );
}

export async function getMyProfile(): Promise<UserProfile> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;

  if (!user) {
    throw new Error("You must be signed in to load your privacy settings.");
  }

  const local = readLocalPrefs(user.id);

  let { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_FIELDS)
    .eq("id", user.id)
    .maybeSingle();

  if (error && isMissingColumnError(error)) {
    ({ data, error } = await supabase
      .from("profiles")
      .select(PROFILE_FIELDS_LEGACY)
      .eq("id", user.id)
      .maybeSingle());
  }

  if (error) throw error;

  if (data) return withDefaults(data as UserProfile, local);

  const insertFull = {
    id: user.id,
    alias:
      user.user_metadata?.full_name ?? user.user_metadata?.fullName ?? null,
    auto_delete_hours: DEFAULT_RETENTION_HOURS,
    auto_delete_enabled: DEFAULT_AUTO_DELETE_ENABLED,
    require_export_consent: DEFAULT_EXPORT_CONSENT,
  };

  let insertResult = await supabase
    .from("profiles")
    .insert(insertFull)
    .select(PROFILE_FIELDS)
    .single();

  if (insertResult.error && isMissingColumnError(insertResult.error)) {
    insertResult = await supabase
      .from("profiles")
      .insert({
        id: insertFull.id,
        alias: insertFull.alias,
        auto_delete_hours: insertFull.auto_delete_hours,
      })
      .select(PROFILE_FIELDS_LEGACY)
      .single();
  }

  if (insertResult.error) throw insertResult.error;

  return withDefaults(insertResult.data as UserProfile, local);
}

export async function updateMyRetentionHours(
  hours: number,
): Promise<UserProfile> {
  if (!ALLOWED_RETENTION_HOURS.includes(hours)) {
    throw new Error("Invalid retention period.");
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;

  if (!user) {
    throw new Error("You must be signed in to update privacy settings.");
  }

  const local = readLocalPrefs(user.id);

  let { data, error } = await supabase
    .from("profiles")
    .update({ auto_delete_hours: hours })
    .eq("id", user.id)
    .select(PROFILE_FIELDS)
    .single();

  if (error && isMissingColumnError(error)) {
    ({ data, error } = await supabase
      .from("profiles")
      .update({ auto_delete_hours: hours })
      .eq("id", user.id)
      .select(PROFILE_FIELDS_LEGACY)
      .single());
  }

  if (error) throw error;

  return withDefaults(data as UserProfile, local);
}

export async function updateMyAutoDeleteEnabled(
  enabled: boolean,
): Promise<UserProfile> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;

  if (!user) {
    throw new Error("You must be signed in to update privacy settings.");
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({ auto_delete_enabled: enabled })
    .eq("id", user.id)
    .select(PROFILE_FIELDS)
    .single();

  if (error && isMissingColumnError(error)) {
    writeLocalPrefs(user.id, { auto_delete_enabled: enabled });
    const profile = await getMyProfile();
    return { ...profile, auto_delete_enabled: enabled };
  }

  if (error) throw error;

  writeLocalPrefs(user.id, { auto_delete_enabled: enabled });
  return data as UserProfile;
}

export async function updateMyExportConsent(
  required: boolean,
): Promise<UserProfile> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;

  if (!user) {
    throw new Error("You must be signed in to update privacy settings.");
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({ require_export_consent: required })
    .eq("id", user.id)
    .select(PROFILE_FIELDS)
    .single();

  if (error && isMissingColumnError(error)) {
    writeLocalPrefs(user.id, { require_export_consent: required });
    const profile = await getMyProfile();
    return { ...profile, require_export_consent: required };
  }

  if (error) throw error;

  writeLocalPrefs(user.id, { require_export_consent: required });
  return data as UserProfile;
}

export async function updateMyLang(lang: Lang): Promise<UserProfile> {
  if (!isLang(lang)) {
    throw new Error("Invalid language.");
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;

  if (!user) {
    throw new Error("You must be signed in to update language settings.");
  }

  const local = readLocalPrefs(user.id);

  let { data, error } = await supabase
    .from("profiles")
    .update({ lang })
    .eq("id", user.id)
    .select(PROFILE_FIELDS)
    .single();

  if (error && isMissingColumnError(error)) {
    ({ data, error } = await supabase
      .from("profiles")
      .update({ lang })
      .eq("id", user.id)
      .select(PROFILE_FIELDS_LEGACY)
      .single());
  }

  if (error) throw error;

  return withDefaults(data as UserProfile, local);
}
