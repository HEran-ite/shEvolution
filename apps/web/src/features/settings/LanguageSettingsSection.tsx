import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  LANG_LABELS,
  LANG_NATIVE_WITH_CODE,
  SUPPORTED_LANGS,
  type Lang,
  isLang,
} from '@biruh-enat/shared';
import { useAuth } from '../auth/hooks/useAuth';
import {
  LANG_STORAGE_KEY,
  getStoredLang,
  setStoredLang,
} from '../../lib/lang';
import { getMyProfile, updateMyLang } from './services/profile.service';
import styles from './Settings.module.css';

/** Shell + Melekte settings — app language (am | om | ti | en). */
export function LanguageSettingsSection() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();

  const [lang, setLang] = useState<Lang>(() => getStoredLang());
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Prefer this device's language. Seed from the profile only when nothing is stored yet.
  useEffect(() => {
    let active = true;

    async function seedFromProfileIfNeeded() {
      if (!user) return;
      try {
        const raw = localStorage.getItem(LANG_STORAGE_KEY);
        if (raw && isLang(raw)) return;

        const profile = await getMyProfile();
        if (!active || !isLang(profile.lang)) return;

        setLang(profile.lang);
        setStoredLang(profile.lang);
        await i18n.changeLanguage(profile.lang);
      } catch {
        /* keep device preference */
      }
    }

    void seedFromProfileIfNeeded();
    return () => {
      active = false;
    };
  }, [user?.id, i18n]);

  async function handleLanguageChange(next: Lang) {
    setError('');
    setMessage('');
    setLang(next);
    setStoredLang(next);
    await i18n.changeLanguage(next);

    if (!user) {
      setMessage(t('settings.language.saved'));
      return;
    }

    try {
      setIsSaving(true);
      await updateMyLang(next);
      setMessage(t('settings.language.saved'));
    } catch (err) {
      console.error('Failed to save language:', err);
      setError(t('settings.language.saveError'));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className={styles.section}>
      <div className={styles.sectionHeading}>
        <span className={styles.sectionIcon} aria-hidden>
          አ
        </span>
        <div>
          <h2>{t('settings.language.heading')}</h2>
          <p>{t('settings.language.description')}</p>
        </div>
      </div>

      <div className={styles.settingsCard}>
        <div className={styles.settingRow}>
          <div className={styles.settingIcon} aria-hidden>
            ✎
          </div>
          <div className={styles.settingContent}>
            <h3>{t('settings.language.label')}</h3>
            <p>{t('settings.language.hint')}</p>

            <div
              className={styles.langOptions}
              role="radiogroup"
              aria-label={t('settings.language.aria')}
            >
              {SUPPORTED_LANGS.map((code) => (
                <button
                  key={code}
                  type="button"
                  role="radio"
                  aria-checked={lang === code}
                  aria-label={LANG_LABELS[code]}
                  className={`${styles.langButton} ${
                    lang === code ? styles.langSelected : ''
                  }`}
                  onClick={() => void handleLanguageChange(code)}
                  disabled={isSaving}
                >
                  <span className={styles.langCode}>{code.toUpperCase()}</span>
                  <span className={styles.langName}>
                    {LANG_NATIVE_WITH_CODE[code].replace(/^[A-Z]{2} — /, '')}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {isSaving && (
          <p className={styles.inlineStatus} role="status">
            {t('settings.language.saving')}
          </p>
        )}
        {error && (
          <p className={styles.inlineAlert} role="alert">
            {error}
          </p>
        )}
        {message && !error && (
          <p className={styles.inlineStatus} role="status">
            {message}
          </p>
        )}
      </div>
    </section>
  );
}
