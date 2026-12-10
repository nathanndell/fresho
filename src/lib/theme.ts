"use client";

import { useCallback, useEffect, useState } from "react";

export type Theme = "dark" | "light";
const KEY = "fresho-theme";

export function storedTheme(): Theme | null {
  try {
    const t = localStorage.getItem(KEY);
    return t === "light" || t === "dark" ? t : null;
  } catch {
    return null;
  }
}

export function applyTheme(theme: Theme, persist = true) {
  document.documentElement.dataset.theme = theme;
  if (persist) {
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      // Private mode etc. — theme still applies for this session.
    }
  }
  window.dispatchEvent(new CustomEvent<Theme>("fresho-theme", { detail: theme }));
}

/**
 * Reactive theme hook. Initialises to the brand default (dark) to match SSR,
 * then syncs from the <html data-theme> attribute set by the pre-paint script.
 */
export function useTheme(): [Theme, (t: Theme) => void] {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    const current = document.documentElement.dataset.theme;
    if (current === "light" || current === "dark") setTheme(current);
    const onChange = (e: Event) => setTheme((e as CustomEvent<Theme>).detail);
    const onStorage = () => {
      const t = storedTheme();
      if (t) setTheme(t);
    };
    window.addEventListener("fresho-theme", onChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("fresho-theme", onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const set = useCallback((t: Theme) => {
    applyTheme(t);
    setTheme(t);
  }, []);

  return [theme, set];
}
