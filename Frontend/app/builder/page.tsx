import { BuilderWorkspace } from "@/components/builder-workspace";
import { PageShell } from "@/components/page-shell";
import { normalizeLanguage } from "@/lib/i18n";
import { getSiteContent } from "@/lib/site-content";

interface PageProps {
  searchParams?: Promise<{ botId?: string; lang?: string }>;
}

export default async function BuilderPage({ searchParams }: PageProps) {
  const params = searchParams ? await searchParams : undefined;
  const currentLanguage = normalizeLanguage(params?.lang);
  const botId = params?.botId ? Number(params.botId) : null;
  const siteContent = await getSiteContent(currentLanguage);
  const { brand, builder, navigation } = siteContent;

  return (
    <PageShell brand={brand} currentLanguage={currentLanguage} navigation={navigation}>
      <BuilderWorkspace botId={Number.isFinite(botId) ? botId : null} content={builder} currentLanguage={currentLanguage} />
    </PageShell>
  );
}
