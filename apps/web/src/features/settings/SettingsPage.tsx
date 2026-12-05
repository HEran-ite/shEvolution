import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../auth/hooks/useAuth";
import {
  getMyProfile,
  updateMyRetentionHours,
  updateMyAutoDeleteEnabled,
  updateMyExportConsent,
} from "./services/profile.service";
import { AccountSettingsSection } from "./AccountSettingsSection";
import { LanguageSettingsSection } from "./LanguageSettingsSection";
import { SafeWordSettingsSection } from "./SafeWordSettingsSection";
import styles from "./Settings.module.css";

export function SettingsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();

  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [isSavingRetention, setIsSavingRetention] = useState(false);
  const [isSavingAutoDelete, setIsSavingAutoDelete] = useState(false);
  const [isSavingConsent, setIsSavingConsent] = useState(false);

  const [profileError, setProfileError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");

  const [consentError, setConsentError] = useState("");
  const [consentMessage, setConsentMessage] = useState("");

  const [requireConsent, setRequireConsent] = useState(true);
  const [autoDelete, setAutoDelete] = useState(true);
  const [retention, setRetention] = useState(24);

  const retentionOptions = [24, 48, 72, 168];

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      if (!user) {
        setProfileError("");
        setIsLoadingProfile(false);
        return;
      }

      try {
        setIsLoadingProfile(true);
        setProfileError("");
        setConsentError("");
        setSaveMessage("");
        setConsentMessage("");

        const profile = await getMyProfile();

        if (active) {
          setRetention(profile.auto_delete_hours);
          setAutoDelete(profile.auto_delete_enabled);
          setRequireConsent(profile.require_export_consent);
        }
      } catch (error) {
        console.error("Failed to load privacy settings:", error);

        if (active) {
          setProfileError(t("settings.loadError"));
        }
      } finally {
        if (active) {
          setIsLoadingProfile(false);
        }
      }
    }

    void loadProfile();

    return () => {
      active = false;
    };
  }, [user?.id, t]);

  async function handleRetentionChange(hours: number) {
    try {
      setIsSavingRetention(true);
      setProfileError("");
      setSaveMessage("");

      await updateMyRetentionHours(hours);

      setRetention(hours);
      setSaveMessage(t("settings.retentionSaved"));
    } catch (error) {
      console.error("Failed to save retention period:", error);
      setProfileError(t("settings.retentionError"));
    } finally {
      setIsSavingRetention(false);
    }
  }

  async function handleAutoDeleteChange() {
    const newValue = !autoDelete;

    try {
      setIsSavingAutoDelete(true);
      setProfileError("");
      setSaveMessage("");

      await updateMyAutoDeleteEnabled(newValue);

      setAutoDelete(newValue);
      setSaveMessage(t("settings.autoDeleteSaved"));
    } catch (error) {
      console.error("Failed to save auto-delete preference:", error);
      setProfileError(t("settings.autoDeleteError"));
    } finally {
      setIsSavingAutoDelete(false);
    }
  }

  async function handleConsentChange() {
    const newValue = !requireConsent;

    try {
      setIsSavingConsent(true);
      setConsentError("");
      setConsentMessage("");

      await updateMyExportConsent(newValue);

      setRequireConsent(newValue);
      setConsentMessage(t("settings.exportConsentSaved"));
    } catch (error) {
      console.error("Failed to save export consent preference:", error);
      setConsentError(t("settings.exportConsentError"));
    } finally {
      setIsSavingConsent(false);
    }
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.eyebrow}>{t("settings.eyebrow")}</div>
        <h1>{t("settings.title")}</h1>
        <p>{t("settings.intro")}</p>
        {!user ? (
          <p role="status">
            <Link to="/login">{t("common.signIn")}</Link>{" "}
            {t("settings.signInHintDetail")}
          </p>
        ) : null}
      </header>

      {/* Guests can change language on-device without signing in. */}
      <LanguageSettingsSection />

      {!user ? (
        <section className={styles.privacyBanner}>
          <div className={styles.bannerIcon}>♧</div>
          <div>
            <h2>{t("settings.privacyBannerTitle")}</h2>
            <p>{t("settings.guestPrivacyHint")}</p>
            <p>
              <Link to="/login" className={styles.actionLink}>
                <span>{t("common.signIn")}</span>
                <span aria-hidden="true">→</span>
              </Link>
            </p>
          </div>
        </section>
      ) : (
        <>
          <AccountSettingsSection />
          <SafeWordSettingsSection />

          <section className={styles.privacyBanner}>
            <div className={styles.bannerIcon}>♧</div>
            <div>
              <h2>{t("settings.privacyBannerTitle")}</h2>
              <p>{t("settings.privacyBannerBody")}</p>
            </div>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <span className={styles.sectionIcon}>◈</span>
              <div>
                <h2>{t("settings.storageHeading")}</h2>
                <p>{t("settings.storageSub")}</p>
              </div>
            </div>

            <div className={styles.settingsCard}>
              <div className={styles.settingRow}>
                <div className={styles.settingIcon}>▣</div>
                <div className={styles.settingContent}>
                  <h3>{t("settings.localOnlyTitle")}</h3>
                  <p>{t("settings.localOnlyBody")}</p>
                  <span className={styles.statusLabel}>
                    {t("settings.localOnlyStatus")}
                  </span>
                </div>
              </div>

              <div className={styles.cardDivider} />

              <div className={styles.settingRow}>
                <div className={styles.settingIcon}>✓</div>
                <div className={styles.settingContent}>
                  <h3>{t("settings.exportConsentTitle")}</h3>
                  <p>{t("settings.exportConsentBody")}</p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={requireConsent}
                  aria-label={t("settings.exportConsentAria")}
                  className={`${styles.switch} ${
                    requireConsent ? styles.switchOn : ""
                  }`}
                  onClick={() => void handleConsentChange()}
                  disabled={isLoadingProfile || isSavingConsent}
                >
                  <span />
                </button>
              </div>

              {isSavingConsent && (
                <p role="status">{t("settings.exportConsentSaving")}</p>
              )}

              {consentError && <p role="alert">{consentError}</p>}

              {consentMessage && <p role="status">{consentMessage}</p>}
            </div>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <span className={styles.sectionIcon}>◷</span>
              <div>
                <h2>{t("settings.autoDeleteHeading")}</h2>
                <p>{t("settings.autoDeleteSub")}</p>
              </div>
            </div>

            <div className={styles.settingsCard}>
              <div className={styles.settingRow}>
                <div className={styles.settingIcon}>⌛</div>
                <div className={styles.settingContent}>
                  <h3>{t("settings.autoDeleteTitle")}</h3>
                  <p>{t("settings.autoDeleteBody")}</p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={autoDelete}
                  aria-label={t("settings.autoDeleteAria")}
                  className={`${styles.switch} ${
                    autoDelete ? styles.switchOn : ""
                  }`}
                  onClick={() => void handleAutoDeleteChange()}
                  disabled={isLoadingProfile || isSavingAutoDelete}
                >
                  <span />
                </button>
              </div>

              {isSavingAutoDelete && (
                <p role="status">{t("settings.autoDeleteSaving")}</p>
              )}

              {autoDelete && (
                <>
                  <div className={styles.cardDivider} />

                  <div className={styles.retention}>
                    <h3>{t("settings.retentionTitle")}</h3>
                    <p>{t("settings.retentionBody")}</p>

                    {isLoadingProfile && (
                      <p role="status">{t("settings.retentionLoading")}</p>
                    )}

                    {profileError && <p role="alert">{profileError}</p>}

                    {saveMessage && <p role="status">{saveMessage}</p>}

                    <div className={styles.retentionOptions}>
                      {retentionOptions.map((hours) => (
                        <button
                          type="button"
                          key={hours}
                          aria-pressed={retention === hours}
                          className={`${styles.retentionButton} ${
                            retention === hours ? styles.retentionSelected : ""
                          }`}
                          onClick={() => void handleRetentionChange(hours)}
                          disabled={
                            isLoadingProfile ||
                            isSavingRetention ||
                            isSavingAutoDelete
                          }
                        >
                          {hours === 168
                            ? t("common.days7")
                            : t("common.hours", { count: hours })}
                        </button>
                      ))}
                    </div>

                    {isSavingRetention && (
                      <p role="status">{t("settings.retentionSaving")}</p>
                    )}
                  </div>
                </>
              )}

              {profileError && !autoDelete && (
                <p role="alert">{profileError}</p>
              )}

              {saveMessage && !autoDelete && (
                <p role="status">{saveMessage}</p>
              )}
            </div>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <span className={styles.sectionIcon}>▤</span>
              <div>
                <h2>{t("settings.manageHeading")}</h2>
                <p>{t("settings.manageSub")}</p>
              </div>
            </div>

            <div className={styles.actionCard}>
              <div className={styles.actionIcon}>↓</div>
              <div className={styles.actionContent}>
                <h3>{t("settings.exportTitle")}</h3>
                <p>{t("settings.exportBody")}</p>
              </div>

              <Link to="/settings/export" className={styles.actionLink}>
                <span>{t("common.continue")}</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>

            <div className={`${styles.actionCard} ${styles.deleteCard}`}>
              <div className={styles.deleteIcon}>⌫</div>
              <div className={styles.actionContent}>
                <h3>{t("settings.deleteTitle")}</h3>
                <p>{t("settings.deleteBody")}</p>
              </div>

              <Link to="/settings/delete" className={styles.deleteLink}>
                <span>{t("common.manage")}</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </section>

          <p className={styles.previewNotice}>{t("settings.previewNotice")}</p>
        </>
      )}
    </main>
  );
}
