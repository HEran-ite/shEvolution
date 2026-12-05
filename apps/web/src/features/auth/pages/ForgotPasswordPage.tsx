import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AuthLayout } from "../components/AuthLayout";
import { useAuth } from "../hooks/useAuth";
import styles from "./ForgotPasswordPage.module.css";

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const { resetPassword, isLoading } = useAuth();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setError("");
    setMessage("");

    if (!email.trim()) {
      setError(t("auth.needEmail"));
      return;
    }

    try {
      await resetPassword(email.trim().toLowerCase());
      setMessage(t("auth.resetSent"));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("auth.resetRequestFailed"),
      );
    }
  };

  return (
    <AuthLayout>
      <div className={styles.forgotPassword}>
        <div className={styles.heading}>
          <span className={styles.welcome}>{t("auth.recoveryEyebrow")}</span>

          <h2>{t("auth.forgotTitle")}</h2>

          <p>{t("auth.forgotBody")}</p>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
          {error && (
            <div className={styles.errorMessage} role="alert">
              {error}
            </div>
          )}

          {message && (
            <div className={styles.infoMessage} role="status">
              {message}
            </div>
          )}

          <div className={styles.field}>
            <label htmlFor="email">{t("auth.email")}</label>

            <input
              id="email"
              type="email"
              placeholder={t("auth.registeredEmailPlaceholder")}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <button
            type="submit"
            className={styles.submitButton}
            disabled={isLoading}
          >
            {isLoading ? t("auth.sending") : t("auth.sendResetLink")}
          </button>
        </form>

        <div className={styles.loginPrompt}>
          <Link to="/login">{t("auth.backToSignIn")}</Link>
        </div>

        <p className={styles.securityNote}>{t("auth.forgotSecurityNote")}</p>
      </div>
    </AuthLayout>
  );
}
