import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import styles from "./DeletePage.module.css";

const categoryIds = ["profile", "evidence", "contacts", "chats"] as const;

export function DeletePage() {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<string[]>([]);
  const [deleteAll, setDeleteAll] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const deletionCategories = categoryIds.map((id) => ({
    id,
    icon:
      id === "profile"
        ? "♙"
        : id === "evidence"
          ? "▣"
          : id === "contacts"
            ? "♡"
            : "☰",
    title: t(`deletePage.${id}Title`),
    description: t(`deletePage.${id}Desc`),
  }));

  function toggleCategory(id: string) {
    setDeleteAll(false);
    setSelected((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }

  function toggleDeleteAll() {
    setDeleteAll((current) => !current);
    setSelected([]);
  }

  return (
    <main className={styles.page}>
      <Link to="/settings" className={styles.backLink}>
        <span aria-hidden="true">←</span> {t("deletePage.backLink")}
      </Link>

      <header className={styles.header}>
        <div className={styles.eyebrow}>{t("deletePage.eyebrow")}</div>
        <h1>{t("deletePage.title")}</h1>
        <p>{t("deletePage.intro")}</p>
      </header>

      <section className={styles.warningBanner}>
        <span className={styles.warningIcon} aria-hidden="true">
          !
        </span>
        <div>
          <h2>{t("deletePage.warningTitle")}</h2>
          <p>{t("deletePage.warningBody")}</p>
        </div>
      </section>

      <section className={styles.section}>
        <h2>{t("deletePage.chooseHeading")}</h2>
        <p className={styles.sectionDescription}>
          {t("deletePage.chooseBody")}
        </p>

        <div className={styles.categoryList}>
          {deletionCategories.map((category) => {
            const checked = selected.includes(category.id);

            return (
              <label
                key={category.id}
                className={`${styles.category} ${
                  checked ? styles.categorySelected : ""
                }`}
              >
                <span className={styles.categoryIcon} aria-hidden="true">
                  {category.icon}
                </span>

                <span className={styles.categoryText}>
                  <strong>{category.title}</strong>
                  <span>{category.description}</span>
                </span>

                <input
                  type="checkbox"
                  checked={checked}
                  disabled={deleteAll}
                  onChange={() => toggleCategory(category.id)}
                  aria-label={t("deletePage.deleteAria", {
                    title: category.title,
                  })}
                />
              </label>
            );
          })}
        </div>
      </section>

      <label className={styles.deleteAllCard}>
        <input type="checkbox" checked={deleteAll} onChange={toggleDeleteAll} />
        <span>
          <strong>{t("deletePage.deleteAllTitle")}</strong>
          <span>{t("deletePage.deleteAllBody")}</span>
        </span>
      </label>

      <section className={styles.confirmCard}>
        <h2>{t("deletePage.confirmHeading")}</h2>
        <p>{t("deletePage.confirmBody")}</p>

        <label className={styles.confirmLabel}>
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
          />
          {t("deletePage.confirmCheckbox")}
        </label>
      </section>

      <section className={styles.notice}>
        <strong>{t("deletePage.noticeTitle")}</strong>
        <p>{t("deletePage.noticeBody")}</p>
      </section>

      <button
        type="button"
        className={styles.deleteButton}
        disabled={!confirmed || (!deleteAll && selected.length === 0)}
        title={t("deletePage.notImplementedTitle")}
      >
        {t("deletePage.deleteBtn")}
        <span aria-hidden="true">→</span>
      </button>

      <p className={styles.footerNote}>{t("deletePage.footerNote")}</p>
    </main>
  );
}
