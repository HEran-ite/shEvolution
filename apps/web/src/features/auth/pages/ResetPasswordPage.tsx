import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AuthLayout } from "../components/AuthLayout";
import { useAuth } from "../hooks/useAuth";
import styles from "./ResetPasswordPage.module.css";

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const { updatePassword, isLoading } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setError("");
    setMessage("");

    if (password.length < 8) {
      setError(t("auth.passwordTooShort"));
      return;
    }

    if (password !== confirmPassword) {
      setError(t("auth.passwordMismatch"));
      return;
    }

    try {
      await updatePassword(password);
      setMessage(t("auth.passwordUpdated"));

      setTimeout(() => {
        navigate("/login");
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.updateFailed"));
    }
  };

  return (
    <AuthLayout>
      <div className={styles.resetPassword}>
        <div className={styles.heading}>
          <span className={styles.welcome}>{t("auth.newPasswordEyebrow")}</span>
          <h2>{t("auth.resetTitle")}</h2>
          <p>{t("auth.resetBody")}</p>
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
            <label htmlFor="password">{t("account.newPassword")}</label>

            <div className={styles.passwordInput}>
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder={t("auth.newPasswordPlaceholder")}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                required
              />

              <button
                type="button"
                className={styles.showPassword}
                onClick={() => setShowPassword((current) => !current)}
                aria-label={
                  showPassword ? t("auth.hidePassword") : t("auth.showPassword")
                }
              >
                {showPassword ? t("common.hide") : t("common.show")}
              </button>
            </div>

            <span className={styles.helperText}>{t("auth.passwordHint")}</span>
          </div>

          <div className={styles.field}>
            <label htmlFor="confirmPassword">
              {t("auth.confirmNewPassword")}
            </label>

            <input
              id="confirmPassword"
              type={showPassword ? "text" : "password"}
              placeholder={t("auth.confirmNewPasswordPlaceholder")}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              required
            />
          </div>

          <button
            type="submit"
            className={styles.submitButton}
            disabled={isLoading}
          >
            {isLoading
              ? t("auth.updatingPassword")
              : t("auth.updatePassword")}
          </button>
        </form>

        <div className={styles.loginPrompt}>
          <Link to="/login">{t("auth.backToSignIn")}</Link>
        </div>

        <p className={styles.securityNote}>{t("auth.resetSecurityNote")}</p>
      </div>
    </AuthLayout>
  );
}
