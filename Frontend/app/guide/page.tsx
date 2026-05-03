import { PageShell } from "@/components/page-shell";
import { normalizeLanguage } from "@/lib/i18n";
import { getSiteContent } from "@/lib/site-content";

interface PageProps {
  searchParams?: Promise<{ lang?: string }>;
}

export default async function GuidePage({ searchParams }: PageProps) {
  const params = searchParams ? await searchParams : undefined;
  const currentLanguage = normalizeLanguage(params?.lang);
  const siteContent = await getSiteContent(currentLanguage);
  const { brand, guide, navigation } = siteContent;

  return (
    <PageShell brand={brand} currentLanguage={currentLanguage} navigation={navigation}>
      <section className="surface-card rounded-[30px] p-6 py-10 lg:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--color-accent)]">{guide.eyebrow}</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em]">{guide.title}</h1>
        <p className="text-soft mt-4 max-w-3xl text-sm leading-7">{guide.description}</p>
        <ol className="text-soft mt-6 space-y-4 text-sm leading-7">
          {guide.steps.map((step, index) => (
            <li key={step}>
              {index + 1}. {step}
            </li>
          ))}
        </ol>
      </section>
    </PageShell>
  );
}