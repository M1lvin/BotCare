export const languageOptions = [
  { code: "ru", label: "Русский" },
  { code: "en", label: "English" },
  { code: "ky", label: "Кыргызча" }
] as const;

export type AppLanguage = (typeof languageOptions)[number]["code"];

export function normalizeLanguage(value?: string | null): AppLanguage {
  if (value === "en" || value === "ky" || value === "ru") {
    return value;
  }

  return "ru";
}

export function withLanguage(href: string, language: AppLanguage): string {
  const [pathname, query = ""] = href.split("?");
  const params = new URLSearchParams(query);
  params.set("lang", language);
  return `${pathname}?${params.toString()}`;
}