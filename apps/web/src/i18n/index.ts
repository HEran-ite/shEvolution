import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { SUPPORTED_LANGS } from '@biruh-enat/shared';
import { applyDocumentLang, getStoredLang } from '../lib/lang';
import { am } from './locales/am';
import { en } from './locales/en';
import { om } from './locales/om';
import { ti } from './locales/ti';

const initial = getStoredLang();

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    am: { translation: am },
    om: { translation: om },
    ti: { translation: ti },
  },
  lng: initial,
  fallbackLng: 'en',
  supportedLngs: [...SUPPORTED_LANGS],
  interpolation: { escapeValue: false },
  returnNull: false,
});

applyDocumentLang(initial);

i18n.on('languageChanged', (lng) => {
  if (SUPPORTED_LANGS.includes(lng as (typeof SUPPORTED_LANGS)[number])) {
    applyDocumentLang(lng as (typeof SUPPORTED_LANGS)[number]);
  }
});

export default i18n;
