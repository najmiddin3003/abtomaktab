"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { getDict, LOCALE_COOKIE, type Dict, type DictKey, type Locale } from "@/lib/i18n/dictionaries";
import { Toaster } from "@/components/ui/toast";

type Theme = "dark" | "light";

interface AppCtx {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (k: DictKey) => string;
  dict: Dict;
  theme: Theme;
  setTheme: (t: Theme) => void;
}

const Ctx = createContext<AppCtx | null>(null);

function setCookie(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
}

export function Providers({ children, locale, theme: initialTheme }: { children: ReactNode; locale: Locale; theme: Theme }) {
  const router = useRouter();
  const [loc, setLoc] = useState<Locale>(locale);
  const [theme, setThemeState] = useState<Theme>(initialTheme);
  const dict = useMemo(() => getDict(loc), [loc]);

  const setLocale = useCallback(
    (l: Locale) => {
      setCookie(LOCALE_COOKIE, l);
      setLoc(l);
      document.documentElement.lang = l;
      router.refresh();
    },
    [router],
  );

  const setTheme = useCallback((t: Theme) => {
    setCookie("ae_theme", t);
    setThemeState(t);
    document.documentElement.classList.toggle("dark", t === "dark");
  }, []);

  const value = useMemo<AppCtx>(
    () => ({ locale: loc, setLocale, dict, t: (k) => dict[k] ?? k, theme, setTheme }),
    [loc, setLocale, dict, theme, setTheme],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <Toaster />
    </Ctx.Provider>
  );
}

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp must be used inside <Providers>");
  return c;
}

export const useT = () => useApp().t;
