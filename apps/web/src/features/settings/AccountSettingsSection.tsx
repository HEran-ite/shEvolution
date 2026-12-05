import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { WebRoutes } from "@biruh-enat/shared";
import { useAuth } from "../auth/hooks/useAuth";
import styles from "./AccountSettingsSection.module.css";

export function AccountSettingsSection() {
  const { t } = useTranslation();
  const { user, updatePassword, logout } = useAuth();
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handlePasswordChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (password.length < 8) {
      setError(t("account.passwordTooShort"));
      return;
    }

    if (password !== confirmPassword) {
      setError(t("account.passwordMismatch"));
      return;
    }

    try {
      setIsSaving(true);
      await updatePassword(password);
      setPassword("");
      setConfirmPassword("");
      setMessage(t("account.passwordUpdated"));
    } catch (err) {
      console.error("Password update failed:", err);
      setError(
        err instanceof Error ? err.message : t("account.passwordError"),
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleLogout() {
    setError("");
    setMessage("");

    try {
      setIsLoggingOut(true);
      await logout();
      navigate(WebRoutes.login);
    } catch (err) {
      console.error("Sign-out failed:", err);
      setError(t("account.signOutError"));
      setIsLoggingOut(false);
    }
  }

  return (
    <section className={styles.section}>
      <div className={styles.heading}>
        <span className={styles.icon}>♙</span>
        <div>
          <h2>{t("account.heading")}</h2>
          <p>{t("account.sub")}</p>
        </div>
      </div>

      <div className={styles.card}>
        <div className={styles.accountRow}>
          <span className={styles.label}>{t("account.displayName")}</span>
          <strong>{user?.fullName || t("account.notProvided")}</strong>
        </div>

        <div className={styles.divider} />

        <div className={styles.accountRow}>
          <span className={styles.label}>{t("account.email")}</span>
          <strong>{user?.email || t("account.notAvailable")}</strong>
        </div>

        <div className={styles.divider} />

        <div className={styles.accountRow}>
          <span className={styles.label}>{t("account.accountId")}</span>
          <span className={styles.accountId}>
            {user?.id || t("account.notAvailable")}
          </span>
        </div>
      </div>

      <div className={styles.card}>
        <h3>{t("account.changePassword")}</h3>
        <p>{t("account.changePasswordHint")}</p>

        <form onSubmit={handlePasswordChange} className={styles.form}>
          <label>
            {t("account.newPassword")}
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={t("account.passwordPlaceholder")}
              autoComplete="new-password"
              minLength={8}
              required
              disabled={isSaving}
            />
          </label>

          <label>
            {t("account.confirmPassword")}
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder={t("account.confirmPlaceholder")}
              autoComplete="new-password"
              minLength={8}
              required
              disabled={isSaving}
            />
          </label>

          <button type="submit" disabled={isSaving || !user}>
            {isSaving ? t("account.updating") : t("account.updatePassword")}
          </button>
        </form>
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className={styles.success} role="status">
          {message}
        </p>
      )}

      <div className={styles.signOutCard}>
        <div>
          <h3>{t("account.signOutTitle")}</h3>
          <p>{t("account.signOutBody")}</p>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          disabled={isLoggingOut || !user}
        >
          {isLoggingOut ? t("account.signingOut") : t("account.signOut")}
        </button>
      </div>
    </section>
  );
}
