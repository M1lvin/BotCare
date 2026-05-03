import { IconBox } from "@/components/icon-box";
import { PageShell } from "@/components/page-shell";
import { normalizeLanguage } from "@/lib/i18n";
import { getSiteContent } from "@/lib/site-content";

interface PageProps {
  searchParams?: Promise<{ lang?: string }>;
}

export default async function AboutPage({ searchParams }: PageProps) {
  const params = searchParams ? await searchParams : undefined;
  const currentLanguage = normalizeLanguage(params?.lang);
  const siteContent = await getSiteContent(currentLanguage);
  const { about, brand, navigation } = siteContent;

  return (
    <PageShell brand={brand} currentLanguage={currentLanguage} navigation={navigation}>
      <section className="grid gap-6 py-10">
        <div className="surface-card rounded-[30px] p-6 lg:p-8">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--color-accent)]">{about.eyebrow}</p>
          <h1 className="mt-3 max-w-4xl text-4xl font-semibold tracking-[-0.04em]">{about.title}</h1>
          <p className="text-soft mt-4 max-w-3xl text-sm leading-7">{about.description}</p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {about.cards.map((card) => (
            <div key={card.title} className="surface-card rounded-[30px] p-6 lg:p-8">
              <IconBox icon={card.icon} />
              <h2 className="mt-5 text-2xl font-semibold">{card.title}</h2>
              <p className="text-soft mt-3 text-sm leading-7">{card.description}</p>
            </div>
          ))}
        </div>
      </section>
    </PageShell>
  );
}