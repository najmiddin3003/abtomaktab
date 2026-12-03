"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { DropdownMenu as DM } from "radix-ui";
import { Expand, Languages, LogIn, LogOut, Menu, Minimize, Moon, Sun, UserRound, X } from "lucide-react";
import { useApp } from "@/components/providers";
import { NAV, ADMIN_NAV, type NavItem } from "./nav-config";
import { LOCALES } from "@/lib/i18n/dictionaries";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { api } from "@/lib/fetcher";
import { Avatar } from "./avatar";

export interface ShellUser {
  id: string;
  role: "GUEST" | "USER" | "ADMIN";
  displayName: string | null;
  email: string | null;
  avatarPreset: string | null;
  avatarMediaId: string | null;
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="AVTOEXAM 3D bosh sahifa">
      <span className="relative grid size-9 place-items-center rounded-xl bg-primary text-white shadow-[0_6px_20px_-8px_rgba(37,99,235,0.8)]">
        <svg viewBox="0 0 32 32" className="size-6" aria-hidden>
          <path d="M9 7h8.2c3.6 0 5.8 1.8 5.8 4.6 0 1.9-1.1 3.3-2.8 3.9 2.2.5 3.6 2.1 3.6 4.3 0 3.2-2.4 5.2-6.3 5.2H9V7Z" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M13 13.6h3.6M13 20h4.2" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block text-[15px] font-extrabold tracking-tight">AVTOEXAM 3D</span>
          <span className="block text-[11px] font-medium text-muted">B toifa · o&apos;quv simulyatori</span>
        </span>
      )}
    </Link>
  );
}

function isActive(pathname: string, item: NavItem) {
  if (item.match) return new RegExp(`^${item.match}`).test(pathname);
  if (item.href === "/") return pathname === "/";
  return pathname === item.href || pathname.startsWith(item.href + "/");
}

function SidebarNav({ user, onNavigate }: { user: ShellUser | null; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { t } = useApp();
  const groups = user?.role === "ADMIN" ? [...NAV, { title: "Boshqaruv", items: [ADMIN_NAV] }] : NAV;
  return (
    <nav className="flex flex-col gap-5" aria-label="Asosiy navigatsiya">
      {groups.map((g) => (
        <div key={g.title}>
          <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted/80">{g.title}</div>
          <ul className="flex flex-col gap-0.5">
            {g.items.map((item) => {
              const active = isActive(pathname, item);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                      active ? "bg-primary-soft text-primary" : "text-muted hover:bg-surface-2 hover:text-fg",
                    )}
                    aria-current={active ? "page" : undefined}
                  >
                    {active && <motion.span layoutId="nav-active" className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-primary" />}
                    <Icon className="size-[18px] shrink-0" />
                    <span className="truncate">{t(item.key)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function useFullscreen() {
  const [fs, setFs] = useState(false);
  useEffect(() => {
    const on = () => setFs(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };
  return { fs, toggle };
}

export function TopControls({ user }: { user: ShellUser | null }) {
  const { t, theme, setTheme, locale, setLocale } = useApp();
  const router = useRouter();
  const { fs, toggle } = useFullscreen();
  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.push("/");
    router.refresh();
  };
  return (
    <div className="flex items-center gap-1.5">
      <DM.Root>
        <DM.Trigger asChild>
          <Button variant="ghost" size="sm" aria-label={t("common.language")} className="gap-1.5">
            <Languages className="size-4" />
            <span className="text-xs">{LOCALES.find((l) => l.code === locale)?.short}</span>
          </Button>
        </DM.Trigger>
        <DM.Portal>
          <DM.Content align="end" sideOffset={6} className="z-[70] min-w-44 rounded-xl border border-border bg-surface p-1 shadow-card">
            {LOCALES.map((l) => (
              <DM.Item key={l.code} onSelect={() => setLocale(l.code)} className={cn("cursor-pointer rounded-lg px-3 py-2 text-sm outline-none data-[highlighted]:bg-surface-2", l.code === locale && "font-semibold text-primary")}>
                {l.label}
              </DM.Item>
            ))}
          </DM.Content>
        </DM.Portal>
      </DM.Root>
      <Button variant="ghost" size="icon-sm" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label={theme === "dark" ? t("common.theme.light") : t("common.theme.dark")} title={theme === "dark" ? t("common.theme.light") : t("common.theme.dark")}>
        {theme === "dark" ? <Sun /> : <Moon />}
      </Button>
      <Button variant="ghost" size="icon-sm" onClick={toggle} aria-label={fs ? t("common.exitFullscreen") : t("common.fullscreen")} title={fs ? t("common.exitFullscreen") : t("common.fullscreen")} className="hidden sm:inline-flex">
        {fs ? <Minimize /> : <Expand />}
      </Button>
      {user && user.role !== "GUEST" ? (
        <DM.Root>
          <DM.Trigger asChild>
            <button className="ml-1 rounded-full focus-visible:ring-2 focus-visible:ring-ring" aria-label="Foydalanuvchi menyusi">
              <Avatar name={user.displayName ?? user.email ?? "?"} preset={user.avatarPreset} mediaId={user.avatarMediaId} size={34} />
            </button>
          </DM.Trigger>
          <DM.Portal>
            <DM.Content align="end" sideOffset={6} className="z-[70] min-w-56 rounded-xl border border-border bg-surface p-1 shadow-card">
              <div className="px-3 py-2">
                <div className="truncate text-sm font-semibold">{user.displayName}</div>
                <div className="truncate text-xs text-muted">{user.email}</div>
              </div>
              <DM.Separator className="my-1 h-px bg-border" />
              <DM.Item onSelect={() => router.push("/profile")} className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm outline-none data-[highlighted]:bg-surface-2">
                <UserRound className="size-4" /> {t("nav.profile")}
              </DM.Item>
              <DM.Item onSelect={logout} className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-danger outline-none data-[highlighted]:bg-surface-2">
                <LogOut className="size-4" /> {t("nav.logout")}
              </DM.Item>
            </DM.Content>
          </DM.Portal>
        </DM.Root>
      ) : (
        <Button asChild size="sm" className="ml-1">
          <Link href="/login">
            <LogIn /> <span className="hidden sm:inline">{t("nav.login")}</span>
          </Link>
        </Button>
      )}
    </div>
  );
}

export function AppShell({ user, children }: { user: ShellUser | null; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { t } = useApp();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-border bg-surface/60 px-3 py-5 backdrop-blur lg:flex">
        <div className="px-2">
          <Logo />
        </div>
        <div className="mt-6 flex-1 overflow-y-auto pr-1 scrollbar-thin">
          <SidebarNav user={user} />
        </div>
        <div className="mt-4 rounded-xl border border-border bg-surface-2 p-3 text-[11px] leading-relaxed text-muted">{t("app.disclaimer")}</div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-border bg-bg/85 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-2 lg:hidden">
            <Button variant="ghost" size="icon-sm" onClick={() => setOpen(true)} aria-label="Menyuni ochish">
              <Menu />
            </Button>
            <Logo compact />
          </div>
          <div className="hidden text-sm text-muted lg:block">{user?.role === "GUEST" || !user ? t("nav.guest") + " — natijalar shu qurilmadagi mehmon profilida saqlanadi" : `Xush kelibsiz, ${user.displayName ?? ""}`}</div>
          <TopControls user={user} />
        </header>

        <AnimatePresence>
          {open && (
            <>
              <motion.div className="fixed inset-0 z-50 bg-black/60 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
              <motion.aside className="fixed inset-y-0 left-0 z-50 flex w-[84%] max-w-[300px] flex-col border-r border-border bg-surface px-3 py-4 lg:hidden" initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "tween", duration: 0.22 }}>
                <div className="flex items-center justify-between px-2">
                  <Logo />
                  <Button variant="ghost" size="icon-sm" onClick={() => setOpen(false)} aria-label="Menyuni yopish">
                    <X />
                  </Button>
                </div>
                <div className="mt-5 flex-1 overflow-y-auto">
                  <SidebarNav user={user} onNavigate={() => setOpen(false)} />
                </div>
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        <motion.main key={pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: "easeOut" }} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </motion.main>
        <footer className="border-t border-border px-4 py-5 text-xs text-muted sm:px-6">
          <div className="mx-auto flex max-w-7xl flex-col gap-1 sm:flex-row sm:justify-between">
            <span>{t("app.disclaimer")}</span>
            <span>Rasmiy hujjatlar: lex.uz · Platforma davlat organlari bilan bog&apos;liq emas.</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
