import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "../../lib/supabase";
import { getMyProfile } from "./services/profile.service";
import styles from "./ExportPage.module.css";

/** Prefer Vite proxy `/api` in dev; absolute API origin when set. */
const API_URL = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE ||
  "/api"
).replace(/\/$/, "");

export function ExportPage() {
  const { t } = useTranslation();
  const [consent, setConsent] = useState(false);
  const [requireConsent, setRequireConsent] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadSettings() {
      try {
        const profile = await getMyProfile();

        if (active) {
          setRequireConsent(profile.require_export_consent);
        }
      } catch (err) {
        console.error("Could not load export preferences:", err);
        if (active) {
          setError(t("exportPage.loadError"));
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadSettings();

    return () => {
      active = false;
    };
  }, [t]);

  async function handleExport() {
    try {
      setIsExporting(true);
      setError("");
      setMessage("");

      if (requireConsent && !consent) {
        setError(t("exportPage.needConsent"));
        return;
      }

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      if (!session?.access_token) {
        throw new Error(t("exportPage.needSignIn"));
      }

      const exportPath = API_URL.endsWith("/api")
        ? `${API_URL}/privacy/export`
        : `${API_URL}/api/privacy/export`;
      const response = await fetch(exportPath, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          categories: ["profile"],
          confirmed: consent,
        }),
      });

      if (!response.ok) {
        const result = await response.json().catch(() => null);
        const raw = result?.error;
        const msg =
          typeof raw === "string"
            ? raw
            : raw && typeof raw === "object" && "message" in raw
              ? String((raw as { message: unknown }).message)
              : t("exportPage.couldNotPrepare");
        throw new Error(msg);
      }

      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = downloadUrl;
      link.download = "biruh-enat-data-export.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(downloadUrl);

      setMessage(t("exportPage.downloaded"));
    } catch (err) {
      console.error("Export failed:", err);
      setError(
        err instanceof Error ? err.message : t("exportPage.exportFailed"),
      );
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <main className={styles.page}>
      <Link to="/settings" className={styles.backLink}>
        <span aria-hidden="true">←</span> {t("exportPage.backLink")}
      </Link>

      <header className={styles.header}>
        <div className={styles.eyebrow}>{t("exportPage.eyebrow")}</div>
        <h1>{t("exportPage.title")}</h1>
        <p>{t("exportPage.intro")}</p>
      </header>

      <section className={styles.infoBanner}>
        <span className={styles.infoIcon} aria-hidden="true">
          ⓘ
        </span>
        <div>
          <h2>{t("exportPage.infoTitle")}</h2>
          <p>{t("exportPage.infoBody")}</p>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <div>
            <h2>{t("exportPage.availableHeading")}</h2>
            <p>{t("exportPage.availableCount")}</p>
          </div>
        </div>

        <div className={styles.categoryList}>
          <label className={`${styles.category} ${styles.categorySelected}`}>
            <span className={styles.categoryIcon} aria-hidden="true">
              ♙
            </span>
            <span className={styles.categoryText}>
              <strong>{t("exportPage.categoryTitle")}</strong>
              <span>{t("exportPage.categoryDesc")}</span>
            </span>
            <input
              type="checkbox"
              checked
              readOnly
              aria-label={t("exportPage.includeProfileAria")}
            />
          </label>
        </div>
      </section>

      <section className={styles.notice}>
        <strong>{t("exportPage.otherUnavailableTitle")}</strong>
        <p>{t("exportPage.otherUnavailableBody")}</p>
      </section>

      {requireConsent && (
        <section className={styles.consentCard}>
          <label className={styles.consentLabel}>
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              disabled={isLoading || isExporting}
            />
            <span>{t("exportPage.consentLabel")}</span>
          </label>
        </section>
      )}

      {isLoading && <p role="status">{t("exportPage.loading")}</p>}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}

      <button
        type="button"
        className={styles.exportButton}
        onClick={() => void handleExport()}
        disabled={isLoading || isExporting || (requireConsent && !consent)}
      >
        {isExporting ? t("exportPage.preparing") : t("exportPage.downloadBtn")}
        <span aria-hidden="true">→</span>
      </button>

      <p className={styles.footerNote}>{t("exportPage.footerNote")}</p>
    </main>
  );
}
