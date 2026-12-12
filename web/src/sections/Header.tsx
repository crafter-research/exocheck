import type { Dict } from "../i18n.ts";
import type { Lang } from "../lib/lang.ts";

interface HeaderProps {
  lang: Lang;
  t: Dict;
  onLangChange: (lang: Lang) => void;
}

const REPO_URL = "https://github.com/crafter-research/exocheck";

export function Header({ lang, t, onLangChange }: HeaderProps) {
  return (
    <header className="x-header">
      <div className="x-wrap x-header__inner">
        <a href="#top" className="x-brand">
          <span className="x-brand__name">ExoCheck</span>
          <span className="x-brand__ver">exocheck/0.1</span>
        </a>

        <nav className="x-nav" aria-label="Primary navigation">
          <a href="#errors">{t.navErrors}</a>
          <a href="#boundary" className="x-nav__desktop">
            {t.navBoundary}
          </a>
          <a href="#evidence" className="x-nav__desktop">
            {t.navEvidence}
          </a>
          <a href="#lab">{t.navLab}</a>
          <a
            href="./docs/PROTOCOL.md"
            className="x-nav__desktop"
            target="_blank"
            rel="noreferrer"
          >
            {t.navProtocol} ↗
          </a>
          <a
            href="./docs/LIMITS.md"
            className="x-nav__desktop"
            target="_blank"
            rel="noreferrer"
          >
            {t.navLimits} ↗
          </a>
          <a href={REPO_URL} target="_blank" rel="noreferrer">
            {t.navSource} ↗
          </a>
        </nav>

        <nav className="x-lang" aria-label="Language">
          <button
            type="button"
            className={`x-lang__btn ${lang === "en" ? "x-lang__btn--active" : ""}`}
            aria-pressed={lang === "en"}
            onClick={() => onLangChange("en")}
          >
            EN
          </button>
          <button
            type="button"
            className={`x-lang__btn ${lang === "es" ? "x-lang__btn--active" : ""}`}
            aria-pressed={lang === "es"}
            onClick={() => onLangChange("es")}
          >
            ES
          </button>
        </nav>
      </div>
    </header>
  );
}
