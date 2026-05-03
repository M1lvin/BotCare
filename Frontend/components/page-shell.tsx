"use client";

import Link from "next/link";
import { PropsWithChildren, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Bot, Languages, LogOut, Menu, Moon, SunMedium, X } from "lucide-react";
import { clearAuthSession, getStoredUser, subscribeToAuthChanges } from "@/lib/auth";
import { languageOptions, type AppLanguage, withLanguage } from "@/lib/i18n";
import type { BrandContent, NavItem } from "@/lib/types";
import { uiCopy } from "@/lib/ui-copy";

interface PageShellProps extends PropsWithChildren {
  brand: BrandContent;
  currentLanguage: AppLanguage;
  navigation: NavItem[];
}

export function PageShell({ brand, children, currentLanguage, navigation }: PageShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const copy = uiCopy[currentLanguage].shell;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false);
  const [currentUserName, setCurrentUserName] = useState<string | null>(null);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("botcare_theme");
    const nextTheme = savedTheme === "dark" ? "dark" : "light";
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
  }, []);

  useEffect(() => {
    const syncUser = () => setCurrentUserName(getStoredUser()?.name ?? null);
    syncUser();
    return subscribeToAuthChanges(syncUser);
  }, [pathname]);

  function handleThemeToggle() {
    const nextTheme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    window.localStorage.setItem("botcare_theme", nextTheme);
  }

  function navigateWithLanguage(language: AppLanguage) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("lang", language);
    router.push(`${pathname}?${params.toString()}`);
    setLanguageMenuOpen(false);
  }

  function buildHref(href: string) {
    return withLanguage(href, currentLanguage);
  }

  function handleLogout() {
    clearAuthSession();
    setCurrentUserName(null);
    router.push(buildHref("/"));
    router.refresh();
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-header)]/92 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-4 lg:px-8">
          <Link className="flex items-center gap-3" href={buildHref("/")}>
            <div className="flex size-11 items-center justify-center rounded-2xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
              <Bot className="size-5" />
            </div>
            <div>
              <p className="text-lg font-semibold text-[var(--color-heading)]">{brand.name}</p>
              <p className="text-sm text-soft">{brand.tagline}</p>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 lg:flex">
            {navigation.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  className={`text-sm font-medium transition ${isActive ? "text-[var(--color-heading)]" : "text-soft hover:text-[var(--color-heading)]"}`}
                  href={buildHref(item.href)}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            <button className="icon-button" onClick={handleThemeToggle} type="button">
              {theme === "light" ? <Moon className="size-4" /> : <SunMedium className="size-4" />}
            </button>

            <div className="relative">
              <button className="icon-button" onClick={() => setLanguageMenuOpen((value) => !value)} type="button">
                <Languages className="size-4" />
                <span className="sr-only">Сменить язык</span>
              </button>

              {languageMenuOpen ? (
                <div className="language-sheet absolute right-0 top-[calc(100%+12px)] w-52 rounded-[24px] p-2 shadow-[0_22px_60px_rgba(15,23,42,0.16)]">
                  {languageOptions.map((option) => (
                    <button
                      key={option.code}
                      className={`language-option ${option.code === currentLanguage ? "language-option-active" : ""}`}
                      onClick={() => navigateWithLanguage(option.code)}
                      type="button"
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {currentUserName ? (
              <>
                <div className="rounded-full border border-[var(--color-border)] px-4 py-3 text-sm font-medium text-soft">{currentUserName}</div>
                <button className="control-button" onClick={handleLogout} type="button">
                  <LogOut className="size-4" />
                  <span>{copy.logout}</span>
                </button>
              </>
            ) : (
              <>
                <Link className="rounded-full border border-[var(--color-border)] px-5 py-3 text-sm font-semibold" href={buildHref("/login")}>
                  {copy.signIn}
                </Link>
                <Link className="primary-button rounded-full px-5 py-3 text-sm font-semibold text-white" href={buildHref("/register")}>
                  {copy.signUp}
                </Link>
              </>
            )}
          </div>

          <button className="flex size-11 items-center justify-center rounded-2xl border border-[var(--color-border)] lg:hidden" onClick={() => setMobileMenuOpen((value) => !value)} type="button">
            {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>

        {mobileMenuOpen ? (
          <div className="border-t border-[var(--color-border)] px-4 py-4 lg:hidden">
            <div className="mx-auto flex max-w-7xl flex-col gap-3">
              {navigation.map((item) => (
                <Link key={item.href} className="text-sm font-medium text-soft" href={buildHref(item.href)} onClick={() => setMobileMenuOpen(false)}>
                  {item.label}
                </Link>
              ))}
              <div className="flex flex-wrap gap-3 pt-2">
                <button className="icon-button" onClick={handleThemeToggle} type="button">
                  {theme === "light" ? <Moon className="size-4" /> : <SunMedium className="size-4" />}
                </button>
                <button className="icon-button" onClick={() => setLanguageMenuOpen((value) => !value)} type="button">
                  <Languages className="size-4" />
                </button>
                {languageMenuOpen
                  ? languageOptions.map((option) => (
                      <button
                        key={option.code}
                        className={`mobile-language ${option.code === currentLanguage ? "mobile-language-active" : ""}`}
                        onClick={() => navigateWithLanguage(option.code)}
                        type="button"
                      >
                        {option.label}
                      </button>
                    ))
                  : null}
              </div>
              <div className="flex gap-3 pt-2">
                {currentUserName ? (
                  <button className="control-button" onClick={handleLogout} type="button">
                    <LogOut className="size-4" />
                    <span>{copy.logout}</span>
                  </button>
                ) : (
                  <>
                    <Link className="rounded-full border border-[var(--color-border)] px-4 py-3 text-sm font-semibold" href={buildHref("/login")}>
                      {copy.signIn}
                    </Link>
                    <Link className="primary-button rounded-full px-4 py-3 text-sm font-semibold text-white" href={buildHref("/register")}>
                      {copy.signUp}
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </header>

      <div className="mx-auto w-full max-w-7xl px-4 pb-16 pt-6 lg:px-8">{children}</div>

      <footer className="border-t border-[var(--color-border)] py-8">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 lg:flex-row lg:items-start lg:justify-between lg:px-8">
          <div>
            <p className="text-lg font-semibold text-[var(--color-heading)]">{brand.name}</p>
            <p className="text-soft mt-2 max-w-md text-sm leading-6">{brand.footer_description}</p>
          </div>

          <div className="grid gap-2 text-sm text-soft">
            {navigation.map((item) => (
              <Link key={item.href} href={buildHref(item.href)}>
                {item.label}
              </Link>
            ))}
          </div>

          <div className="text-sm text-soft">
            <p>BotCare MVP</p>
            <p className="mt-2">{brand.footer_note}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
