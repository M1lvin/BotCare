import { apiBase } from "@/lib/api";
import { normalizeLanguage, type AppLanguage } from "@/lib/i18n";
import type { SiteContent } from "@/lib/types";

export async function getSiteContent(language?: string): Promise<SiteContent> {
  const currentLanguage: AppLanguage = normalizeLanguage(language);
  const response = await fetch(`${apiBase}/api/content/site/?lang=${currentLanguage}`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Не удалось загрузить контент сайта с backend.");
  }

  return response.json();
}
