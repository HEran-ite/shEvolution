export const SUPPORTED_LANGS = ['am', 'om', 'ti', 'en'] as const;
export type Lang = (typeof SUPPORTED_LANGS)[number];

export const LANG_LABELS: Record<Lang, string> = {
  am: 'አማርኛ',
  om: 'Afaan Oromoo',
  ti: 'ትግርኛ',
  en: 'English',
};

export const LANG_NATIVE_WITH_CODE: Record<Lang, string> = {
  am: 'AM — አማርኛ',
  om: 'OM — Afaan Oromoo',
  ti: 'TI — ትግርኛ',
  en: 'EN — English',
};

export function isLang(value: unknown): value is Lang {
  return (
    typeof value === 'string' &&
    (SUPPORTED_LANGS as readonly string[]).includes(value)
  );
}
