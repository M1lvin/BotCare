import { AuthCard } from "@/components/auth-card";
import { PageShell } from "@/components/page-shell";
import { normalizeLanguage } from "@/lib/i18n";
import { getSiteContent } from "@/lib/site-content";

interface PageProps {
  searchParams?: Promise<{ lang?: string }>;
}

export default async function RegisterPage({ searchParams }: PageProps) {
  const params = searchParams ? await searchParams : undefined;
  const currentLanguage = normalizeLanguage(params?.lang);
  const siteContent = await getSiteContent(currentLanguage);
  const { auth, brand, navigation } = siteContent;

  return (
    <PageShell brand={brand} currentLanguage={currentLanguage} navigation={navigation}>
      <section className="py-10">
        <AuthCard content={auth.register} currentLanguage={currentLanguage} mode="register" />
      </section>
    </PageShell>
  );
}