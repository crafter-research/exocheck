export type Lang = "en" | "es";

const STORAGE_KEY = "exocheck.lang";

/**
 * Language precedence:
 *   1. `?lang=en|es` query parameter
 *   2. `localStorage("exocheck.lang")`
 *   3. First entry of `navigator.languages` starting with `es` -> "es"
 *   4. Default -> "en" (Catalyst panel default)
 */
export function resolveInitialLang(): Lang {
  if (typeof window === "undefined") return "en";

  const params = new URLSearchParams(window.location.search);
  const queryLang = params.get("lang");
  if (queryLang === "en" || queryLang === "es") {
    return queryLang;
  }

  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "es") {
      return saved;
    }
  } catch {
    // Ignore restricted storage
  }

  const firstNav =
    window.navigator.languages?.[0] ?? window.navigator.language ?? "";
  if (firstNav.toLowerCase().startsWith("es")) {
    return "es";
  }
  return "en";
}

export function persistLang(lang: Lang): void {
  if (typeof window === "undefined") return;
  document.documentElement.lang = lang;
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Ignore restricted storage
  }
  const url = new URL(window.location.href);
  url.searchParams.set("lang", lang);
  window.history.replaceState(null, "", url.toString());
}
