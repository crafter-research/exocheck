import type { Dict } from "../i18n.ts";

const REPO_URL = "https://github.com/crafter-research/exocheck";

export function Footer({ t }: { t: Dict }) {
  return (
    <footer className="x-footer">
      <div className="x-wrap">
        <div className="x-footer__grid">
          <div className="x-footer__col--cite">
            <p className="x-footer__heading">{t.footerCiteTitle}</p>
            <p style={{ margin: 0 }}>{t.footerCiteBody}</p>
          </div>

          <div className="x-footer__col--lic">
            <p className="x-footer__heading">{t.footerLicTitle}</p>
            <p style={{ margin: 0 }}>{t.footerLicBody}</p>
          </div>

          <div className="x-footer__col--links">
            <p className="x-footer__heading">{t.footerLinksTitle}</p>
            <ul className="x-footer__links">
              <li>
                <a href="./docs/PROTOCOL.md" target="_blank" rel="noreferrer">
                  {t.footerLinkProtocol} ↗
                </a>
              </li>
              <li>
                <a href="./docs/LIMITS.md" target="_blank" rel="noreferrer">
                  {t.footerLinkLimits} ↗
                </a>
              </li>
              <li>
                <a
                  href="./pyodide/THIRD-PARTY-LICENSES.txt"
                  target="_blank"
                  rel="noreferrer"
                >
                  {t.footerLinkLicenses} ↗
                </a>
              </li>
              <li>
                <a href={REPO_URL} target="_blank" rel="noreferrer">
                  {t.footerLinkRepo} ↗
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
