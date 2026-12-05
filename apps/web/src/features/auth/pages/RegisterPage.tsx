import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AuthLayout } from "../components/AuthLayout";
import { useAuth } from "../hooks/useAuth";
import styles from "./RegisterPage.module.css";

export function RegisterPage() {
  const { t } = useTranslation();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const { register, isLoading } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (!fullName.trim() || !email.trim() || !password || !confirmPassword) {
      setError(t("auth.completeFields"));
      return;
    }

    if (password.length < 8) {
      setError(t("auth.passwordTooShort"));
      return;
    }

    if (password !== confirmPassword) {
      setError(t("auth.passwordMismatch"));
      return;
    }

    try {
      const hasSession = await register({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
      });

      if (hasSession) {
        navigate("/", {
          state: {
            message: t("auth.accountCreated"),
          },
        });
      } else {
        navigate("/login", {
          state: {
            message: t("auth.confirmEmailFirst"),
          },
        });
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("auth.registerFailed"),
      );
    }
  };

  return (
    <AuthLayout>
      <div className={styles.register}>
        <div className={styles.heading}>
          <span className={styles.welcome}>{t("auth.getStarted")}</span>
          <h2>{t("auth.registerTitle")}</h2>
          <p>{t("auth.registerBody")}</p>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
          {error && (
            <div className={styles.errorMessage} role="alert">
              {error}
            </div>
          )}

          <div className={styles.field}>
            <label htmlFor="fullName">{t("auth.fullName")}</label>
            <input
              id="fullName"
              type="text"
              placeholder={t("auth.fullNamePlaceholder")}
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              autoComplete="name"
              required
            />
          </div>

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
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="password">{t("auth.password")}</label>
            <div className={styles.passwordInput}>
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder={t("auth.createPasswordPlaceholder")}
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
              {t("auth.confirmPasswordLabel")}
            </label>
            <input
              id="confirmPassword"
              type={showPassword ? "text" : "password"}
              placeholder={t("auth.confirmPasswordPlaceholder")}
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
            {isLoading ? t("auth.creatingAccount") : t("auth.createAccountBtn")}
          </button>
        </form>

        <div className={styles.loginPrompt}>
          <span>{t("auth.haveAccount")}</span>
          <Link to="/login">{t("common.signIn")}</Link>
        </div>

        <p className={styles.securityNote}>{t("auth.registerSecurityNote")}</p>
      </div>
    </AuthLayout>
  );
}
