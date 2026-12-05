import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { WebRoutes } from "@biruh-enat/shared";
import { AuthLayout } from "../components/AuthLayout";
import { useAuth } from "../hooks/useAuth";
import styles from "./LoginPage.module.css";

export function LoginPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const { login, isLoading } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError(t("auth.needEmailPassword"));
      return;
    }

    try {
      await login({
        email: email.trim().toLowerCase(),
        password,
      });

      navigate(WebRoutes.home);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message.toLowerCase() : "";

      if (errorMessage.includes("invalid login credentials")) {
        setError(t("auth.incorrectCredentials"));
      } else if (errorMessage.includes("email not confirmed")) {
        setError(t("auth.emailNotConfirmed"));
      } else if (
        errorMessage.includes("rate limit") ||
        errorMessage.includes("too many requests")
      ) {
        setError(t("auth.rateLimited"));
      } else if (
        errorMessage.includes("network") ||
        errorMessage.includes("fetch")
      ) {
        setError(t("auth.networkError"));
      } else {
        setError(t("auth.signInFailed"));
      }
    }
  };

  return (
    <AuthLayout>
      <div className={styles.login}>
        <div className={styles.heading}>
          <span className={styles.welcome}>{t("auth.welcomeBack")}</span>

          <h2>{t("auth.signInTitle")}</h2>

          <p>{t("auth.signInBody")}</p>
        </div>

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          {error ? (
            <div
              id="login-error"
              className={styles.errorMessage}
              role="alert"
              aria-live="assertive"
            >
              {error}
            </div>
          ) : null}

          <div className={styles.field}>
            <label htmlFor="email">{t("auth.email")}</label>

            <input
              id="email"
              type="email"
              placeholder={t("auth.emailPlaceholder")}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "login-error" : undefined}
            />
          </div>

          <div className={styles.field}>
            <div className={styles.passwordLabel}>
              <label htmlFor="password">{t("auth.password")}</label>

              <Link to="/forgot-password" className={styles.forgotLink}>
                {t("auth.forgotPassword")}
              </Link>
            </div>

            <div className={styles.passwordInput}>
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder={t("auth.passwordPlaceholder")}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "login-error" : undefined}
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
          </div>

          <button
            type="submit"
            className={styles.submitButton}
            disabled={isLoading}
          >
            {isLoading ? t("auth.signingIn") : t("common.signIn")}
          </button>
        </form>

        <div className={styles.registerPrompt}>
          <span>{t("auth.noAccount")}</span>
          <Link to="/register">{t("auth.createAccount")}</Link>
        </div>

        <p className={styles.securityNote}>{t("auth.securityNote")}</p>
      </div>
    </AuthLayout>
  );
}
