"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bot, Copy, LoaderCircle, LockKeyhole, Trash2 } from "lucide-react";
import { apiBase } from "@/lib/api";
import { authorizedFetch, clearAuthSession, getStoredUser } from "@/lib/auth";
import { withLanguage, type AppLanguage } from "@/lib/i18n";
import type { BotProject, MyBotsContent } from "@/lib/types";
import { uiCopy } from "@/lib/ui-copy";

interface MyBotsWorkspaceProps {
  content: MyBotsContent;
  currentLanguage: AppLanguage;
}

export function MyBotsWorkspace({ content, currentLanguage }: MyBotsWorkspaceProps) {
  const copy = uiCopy[currentLanguage].myBots;
  const [bots, setBots] = useState<BotProject[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [actionStatus, setActionStatus] = useState("");
  const [activeBotId, setActiveBotId] = useState<number | null>(null);

  async function loadBots() {
    if (!getStoredUser()) {
      setIsAuthorized(false);
      setIsLoading(false);
      return;
    }

    try {
      const response = await authorizedFetch(`${apiBase}/api/builder/bots/`);
      if (!response.ok) {
        clearAuthSession();
        setIsAuthorized(false);
        setIsLoading(false);
        return;
      }

      const payload = await response.json();
      setBots(payload.items ?? []);
      setIsAuthorized(true);
    } catch {
      clearAuthSession();
      setIsAuthorized(false);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadBots();
  }, []);

  async function handleDuplicate(botId: number) {
    setActionStatus("");
    setActiveBotId(botId);

    try {
      const response = await authorizedFetch(`${apiBase}/api/builder/bots/${botId}/duplicate/`, { method: "POST" });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error ?? copy.duplicateError);
      }

      await loadBots();
      setActionStatus(copy.duplicateSuccess.replace("{name}", payload.bot.name));
    } catch (error) {
      setActionStatus(error instanceof Error ? error.message : copy.duplicateError);
    } finally {
      setActiveBotId(null);
    }
  }

  async function handleDelete(botId: number, botName: string) {
    if (typeof window !== "undefined" && !window.confirm(copy.deleteConfirm.replace("{name}", botName))) {
      return;
    }

    setActionStatus("");
    setActiveBotId(botId);

    try {
      const response = await authorizedFetch(`${apiBase}/api/builder/bots/${botId}/`, { method: "DELETE" });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error ?? copy.deleteError);
      }

      setBots((current) => current.filter((bot) => bot.id !== botId));
      setActionStatus(copy.deleteSuccess.replace("{name}", botName));
    } catch (error) {
      setActionStatus(error instanceof Error ? error.message : copy.deleteError);
    } finally {
      setActiveBotId(null);
    }
  }

  if (isLoading) {
    return (
      <section className="surface-card rounded-[32px] p-8">
        <div className="flex items-center gap-3 text-sm text-soft">
          <LoaderCircle className="size-4 animate-spin text-[var(--color-accent)]" />
          {copy.loading}
        </div>
      </section>
    );
  }

  if (!isAuthorized) {
    return (
      <section className="surface-card flex min-h-[420px] flex-col items-start justify-center rounded-[32px] p-8 lg:p-12">
        <div className="flex size-14 items-center justify-center rounded-3xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
          <LockKeyhole className="size-6" />
        </div>
        <p className="mt-6 text-sm font-semibold uppercase tracking-[0.18em] text-[var(--color-accent)]">{content.eyebrow}</p>
        <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-[-0.04em]">{content.auth_title}</h1>
        <p className="text-soft mt-4 max-w-2xl text-sm leading-7">{content.auth_description}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link className="primary-button rounded-full px-6 py-4 text-sm font-semibold text-white" href={withLanguage("/register", currentLanguage)}>
            {copy.registerCta}
          </Link>
          <Link className="secondary-button rounded-full px-6 py-4 text-sm font-semibold" href={withLanguage("/login", currentLanguage)}>
            {copy.loginCta}
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-6 py-8">
      <div className="surface-card rounded-[32px] p-6 lg:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--color-accent)]">{content.eyebrow}</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em]">{content.title}</h1>
        <p className="text-soft mt-4 max-w-3xl text-sm leading-7">{content.description}</p>
        {actionStatus ? <p className="text-soft mt-4 text-sm">{actionStatus}</p> : null}
      </div>

      {bots.length === 0 ? (
        <div className="surface-card flex flex-col items-start rounded-[32px] p-8">
          <div className="flex size-14 items-center justify-center rounded-3xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
            <Bot className="size-6" />
          </div>
          <h2 className="mt-6 text-2xl font-semibold">{content.empty_title}</h2>
          <p className="text-soft mt-3 max-w-2xl text-sm leading-7">{content.empty_description}</p>
          <Link className="primary-button mt-6 rounded-full px-6 py-4 text-sm font-semibold text-white" href={withLanguage("/builder", currentLanguage)}>
            {copy.openBuilder}
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {bots.map((bot) => (
            <div key={bot.id} className="surface-card rounded-[32px] p-6 lg:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xl font-semibold">{bot.name}</p>
                  <p className="text-soft mt-3 text-sm leading-6">{bot.prompt}</p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className="rounded-full bg-[var(--color-accent-soft)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--color-accent)]">
                    {bot.knowledge_sources.length} {copy.sources}
                  </span>
                  <span className="rounded-full border border-[var(--color-border)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-soft">
                    {bot.status === "ready" ? copy.statusReady : copy.statusDraft}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-3 text-sm text-soft">
                <span>
                  {copy.versionLabel} {bot.version}
                </span>
                <span>
                  {copy.topicsLabel} {bot.forbidden_topics.length}
                </span>
              </div>

              <div className="mt-6 space-y-3">
                {bot.knowledge_sources.slice(0, 3).map((source) => (
                  <div key={source.id} className="rounded-[22px] bg-[var(--color-surface)] px-4 py-3">
                    <p className="text-sm font-semibold">{source.title}</p>
                    <p className="text-soft mt-2 text-sm leading-6">{source.preview}</p>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link className="secondary-button inline-flex rounded-full px-5 py-3 text-sm font-semibold" href={withLanguage(`/builder?botId=${bot.id}`, currentLanguage)}>
                  {copy.editButton}
                </Link>

                <button
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] px-5 py-3 text-sm font-semibold transition hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] disabled:cursor-wait disabled:opacity-60"
                  disabled={activeBotId === bot.id}
                  onClick={() => handleDuplicate(bot.id)}
                  type="button"
                >
                  <Copy className="size-4" />
                  {copy.duplicateButton}
                </button>

                <button
                  className="inline-flex items-center gap-2 rounded-full border border-red-200 px-5 py-3 text-sm font-semibold text-red-500 transition hover:bg-red-50 disabled:cursor-wait disabled:opacity-60"
                  disabled={activeBotId === bot.id}
                  onClick={() => handleDelete(bot.id, bot.name)}
                  type="button"
                >
                  <Trash2 className="size-4" />
                  {copy.deleteButton}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
