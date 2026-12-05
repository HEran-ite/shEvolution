import {
  isLang,
  type Lang,
  SUPPORTED_LANGS,
} from '@biruh-enat/shared';

/** Same key as Assistant — device-local language preference. */
export const LANG_STORAGE_KEY = 'shevolution_lang';

export const LANG_CHANGE_EVENT = 'dn:lang';

export const DEFAULT_LANG: Lang = 'en';

export function getStoredLang(): Lang {
  try {
    const raw = localStorage.getItem(LANG_STORAGE_KEY);
    if (isLang(raw)) return raw;
  } catch {
    /* ignore */
  }
  return DEFAULT_LANG;
}

export function setStoredLang(lang: Lang): void {
  if (!SUPPORTED_LANGS.includes(lang)) return;
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    /* ignore */
  }
  document.documentElement.lang = lang;
  window.dispatchEvent(
    new CustomEvent(LANG_CHANGE_EVENT, { detail: lang }),
  );
}

export function applyDocumentLang(lang: Lang): void {
  document.documentElement.lang = lang;
}
