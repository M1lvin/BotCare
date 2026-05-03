import Link from "next/link";
import { Sparkles } from "lucide-react";
import { IconBox } from "@/components/icon-box";
import { PageShell } from "@/components/page-shell";
import { normalizeLanguage, withLanguage } from "@/lib/i18n";
import { getSiteContent } from "@/lib/site-content";

interface PageProps {
  searchParams?: Promise<{ lang?: string }>;
}

export default async function HomePage({ searchParams }: PageProps) {
  const params = searchParams ? await searchParams : undefined;
  const currentLanguage = normalizeLanguage(params?.lang);
  const siteContent = await getSiteContent(currentLanguage);
  const { brand, home, navigation } = siteContent;

  return (
    <PageShell brand={brand} currentLanguage={currentLanguage} navigation={navigation}>
      <section className="grid gap-10 py-16 lg:grid-cols-[1.12fr_0.88fr] lg:items-center">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-[var(--color-accent-soft)] px-4 py-2 text-sm font-medium text-[var(--color-accent)]">
            <Sparkles className="size-4" />
            {home.badge}
          </div>
          <h1 className="mt-6 text-5xl font-semibold tracking-[-0.05em] text-[var(--color-heading)] lg:text-7xl">{home.title}</h1>
          <p className="text-soft mt-6 max-w-2xl text-lg leading-8">{home.description}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link className="primary-button rounded-full px-6 py-4 text-center text-sm font-semibold text-white" href={withLanguage(home.primary_cta.href, currentLanguage)}>
              {home.primary_cta.label}
            </Link>
            <Link className="secondary-button rounded-full px-6 py-4 text-center text-sm font-semibold" href={withLanguage(home.secondary_cta.href, currentLanguage)}>
              {home.secondary_cta.label}
            </Link>
          </div>
        </div>

        <div className="surface-card rounded-[32px] p-6 lg:p-8">
          <div className="grid gap-4">
            {home.steps.map((item) => (
              <div key={item.step} className="rounded-[24px] bg-[var(--color-surface)] p-5">
                <p className="text-sm font-semibold text-[var(--color-accent)]">Шаг {item.step}</p>
                <h2 className="mt-2 text-xl font-semibold">{item.title}</h2>
                <p className="text-soft mt-2 text-sm leading-6">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--color-accent)]">{home.benefits_intro.eyebrow}</p>
          <h2 className="mt-3 text-4xl font-semibold tracking-[-0.04em]">{home.benefits_intro.title}</h2>
          <p className="text-soft mt-4 text-base leading-7">{home.benefits_intro.description}</p>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {home.benefits.map((item) => (
            <div key={item.title} className="surface-card rounded-[28px] p-6">
              <IconBox icon={item.icon} />
              <h3 className="mt-5 text-xl font-semibold">{item.title}</h3>
              <p className="text-soft mt-3 text-sm leading-6">{item.description}</p>
            </div>
          ))}
        </div>
      </section>
    </PageShell>
  );
}