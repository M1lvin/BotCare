"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState, useTransition } from "react";
import { LoaderCircle, LockKeyhole, MessageCircleMore, Paperclip, Save, Send, ShieldAlert, Sparkles, Trash2 } from "lucide-react";
import { apiBase } from "@/lib/api";
import { authorizedFetch, clearAuthSession, getStoredUser } from "@/lib/auth";
import { withLanguage, type AppLanguage } from "@/lib/i18n";
import { promptTemplates } from "@/lib/prompt-templates";
import type { AuthUser, BotProject, BuilderContent, ChatMessage, KnowledgeSource } from "@/lib/types";
import { uiCopy } from "@/lib/ui-copy";

interface BuilderWorkspaceProps {
  content: BuilderContent;
  currentLanguage: AppLanguage;
  botId?: number | null;
}

const DRAFT_STORAGE_KEY = "botcare_builder_draft_v2";

type BotStatus = BotProject["status"];

function buildStarterMessage(content: BuilderContent): ChatMessage[] {
  return [{ id: "welcome", role: "assistant", content: content.starter_message }];
}

function parseForbiddenTopics(value: string) {
  return value
    .split(/\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function BuilderWorkspace({ content, currentLanguage, botId }: BuilderWorkspaceProps) {
  const copy = uiCopy[currentLanguage].builder;
  const templates = promptTemplates[currentLanguage];
  const router = useRouter();
  const isEditMode = typeof botId === "number" && Number.isFinite(botId);

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isLoadingBot, setIsLoadingBot] = useState(false);
  const [botName, setBotName] = useState("");
  const [botStatus, setBotStatus] = useState<BotStatus>("draft");
  const [botVersion, setBotVersion] = useState(1);
  const [siteUrl, setSiteUrl] = useState("");
  const [knowledgeSources, setKnowledgeSources] = useState<KnowledgeSource[]>([]);
  const [knowledgeStatus, setKnowledgeStatus] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [prompt, setPrompt] = useState(content.default_prompt);
  const [forbiddenTopicsInput, setForbiddenTopicsInput] = useState("");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(buildStarterMessage(content));
  const [chatInput, setChatInput] = useState("");
  const [chatStatus, setChatStatus] = useState("");
  const [saveStatus, setSaveStatus] = useState("");
  const [isIngesting, startIngesting] = useTransition();
  const [isSending, startSending] = useTransition();
  const [isSaving, startSaving] = useTransition();

  const forbiddenTopics = useMemo(() => parseForbiddenTopics(forbiddenTopicsInput), [forbiddenTopicsInput]);

  useEffect(() => {
    setSiteUrl("");
    setSelectedFile(null);
    setKnowledgeStatus("");
    setChatInput("");
    setChatStatus("");
    setSaveStatus("");

    if (isEditMode) {
      setBotName("");
      setBotStatus("draft");
      setBotVersion(1);
      setPrompt(content.default_prompt);
      setForbiddenTopicsInput("");
      setKnowledgeSources([]);
      setChatMessages(buildStarterMessage(content));
      return;
    }

    if (typeof window === "undefined") {
      return;
    }

    const rawDraft = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!rawDraft) {
      setBotName("");
      setBotStatus("draft");
      setBotVersion(1);
      setPrompt(content.default_prompt);
      setForbiddenTopicsInput("");
      setKnowledgeSources([]);
      setChatMessages(buildStarterMessage(content));
      return;
    }

    try {
      const draft = JSON.parse(rawDraft) as {
        name?: string;
        status?: BotStatus;
        prompt?: string;
        forbiddenTopicsInput?: string;
        knowledgeSources?: KnowledgeSource[];
      };

      setBotName(draft.name ?? "");
      setBotStatus(draft.status ?? "draft");
      setBotVersion(1);
      setPrompt(draft.prompt ?? content.default_prompt);
      setForbiddenTopicsInput(draft.forbiddenTopicsInput ?? "");
      setKnowledgeSources(draft.knowledgeSources ?? []);
      setChatMessages(buildStarterMessage(content));
      setKnowledgeStatus(copy.draftRestored);
    } catch {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      setBotName("");
      setBotStatus("draft");
      setBotVersion(1);
      setPrompt(content.default_prompt);
      setForbiddenTopicsInput("");
      setKnowledgeSources([]);
      setChatMessages(buildStarterMessage(content));
    }
  }, [content, copy.draftRestored, isEditMode]);

  useEffect(() => {
    if (isEditMode || !currentUser || typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({
        name: botName,
        status: botStatus,
        prompt,
        forbiddenTopicsInput,
        knowledgeSources,
      }),
    );
  }, [botName, botStatus, currentUser, forbiddenTopicsInput, isEditMode, knowledgeSources, prompt]);

  useEffect(() => {
    async function loadSessionAndBot() {
      const storedUser = getStoredUser();
      if (!storedUser) {
        setCurrentUser(null);
        setIsCheckingAuth(false);
        return;
      }

      try {
        const authResponse = await authorizedFetch(`${apiBase}/api/auth/me/`);
        if (!authResponse.ok) {
          clearAuthSession();
          setCurrentUser(null);
          setIsCheckingAuth(false);
          return;
        }

        const authPayload = await authResponse.json();
        setCurrentUser(authPayload.user ?? null);

        if (isEditMode && botId) {
          try {
            setIsLoadingBot(true);
            const botResponse = await authorizedFetch(`${apiBase}/api/builder/bots/${botId}/`);
            const botPayload = await botResponse.json();
            if (!botResponse.ok) {
              throw new Error(botPayload.error ?? copy.loadBotError);
            }

            const bot = botPayload.bot as BotProject;
            setBotName(bot.name ?? "");
            setPrompt(bot.prompt ?? content.default_prompt);
            setBotStatus(bot.status ?? "draft");
            setBotVersion(bot.version ?? 1);
            setForbiddenTopicsInput((bot.forbidden_topics ?? []).join("\n"));
            setKnowledgeSources(bot.knowledge_sources ?? []);
            setChatMessages(bot.chat_history?.length ? bot.chat_history : buildStarterMessage(content));
          } catch (error) {
            setChatStatus(error instanceof Error ? error.message : copy.loadBotError);
          }
        }
      } catch (error) {
        setCurrentUser(null);
        setChatStatus(error instanceof Error ? error.message : copy.loadBotError);
      } finally {
        setIsCheckingAuth(false);
        setIsLoadingBot(false);
      }
    }

    void loadSessionAndBot();
  }, [botId, content, copy.loadBotError, isEditMode]);

  async function handleKnowledgeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setKnowledgeStatus("");

    if (!siteUrl.trim() && !selectedFile) {
      setKnowledgeStatus(copy.addSource);
      return;
    }

    startIngesting(async () => {
      try {
        const formData = new FormData();
        if (siteUrl.trim()) {
          formData.append("site_url", siteUrl.trim());
        }
        if (selectedFile) {
          formData.append("file", selectedFile);
        }

        const response = await authorizedFetch(`${apiBase}/api/builder/ingest/`, { method: "POST", body: formData });
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error ?? copy.ingestError);
        }

        setKnowledgeSources((current) => [payload.source as KnowledgeSource, ...current]);
        setKnowledgeStatus(copy.knowledgeUpdated);
        setSiteUrl("");
        setSelectedFile(null);
      } catch (error) {
        setKnowledgeStatus(error instanceof Error ? error.message : copy.ingestError);
      }
    });
  }

  function removeKnowledgeSource(sourceId: string) {
    setKnowledgeSources((current) => current.filter((source) => source.id !== sourceId));
    setKnowledgeStatus(copy.sourceRemoved);
  }

  async function handleChatSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setChatStatus("");

    const message = chatInput.trim();
    if (!message) {
      return;
    }

    const userMessage: ChatMessage = { id: `${Date.now()}-user`, role: "user", content: message };
    setChatInput("");
    setChatMessages((current) => [...current, userMessage]);

    startSending(async () => {
      try {
        const response = await authorizedFetch(`${apiBase}/api/builder/chat/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bot_id: isEditMode ? botId : null,
            message,
            prompt,
            knowledge_sources: knowledgeSources,
            forbidden_topics: forbiddenTopics,
          }),
        });
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error ?? copy.answerError);
        }

        if (Array.isArray(payload.chat_history) && payload.chat_history.length > 0) {
          setChatMessages(payload.chat_history as ChatMessage[]);
        } else {
          setChatMessages((current) => [...current, { id: `${Date.now()}-assistant`, role: "assistant", content: payload.answer }]);
        }
      } catch (error) {
        setChatStatus(error instanceof Error ? error.message : copy.answerError);
      }
    });
  }

  async function handleSaveBot() {
    setSaveStatus("");

    startSaving(async () => {
      try {
        const endpoint = isEditMode && botId ? `${apiBase}/api/builder/bots/${botId}/` : `${apiBase}/api/builder/bots/`;
        const method = isEditMode && botId ? "PUT" : "POST";

        const response = await authorizedFetch(endpoint, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: botName,
            prompt,
            status: botStatus,
            forbidden_topics: forbiddenTopics,
            knowledge_sources: knowledgeSources,
          }),
        });
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error ?? copy.saveError);
        }

        const bot = payload.bot as BotProject;
        setBotName(bot.name);
        setBotStatus(bot.status);
        setBotVersion(bot.version);
        setSaveStatus((isEditMode ? copy.updateSaved : copy.createSaved).replace("{name}", bot.name));

        if (typeof window !== "undefined" && !isEditMode) {
          window.localStorage.removeItem(DRAFT_STORAGE_KEY);
        }

        if (!isEditMode) {
          router.replace(withLanguage(`/builder?botId=${bot.id}`, currentLanguage));
        }
      } catch (error) {
        setSaveStatus(error instanceof Error ? error.message : copy.saveError);
      }
    });
  }

  function applyPromptTemplate(templateValue: string) {
    setPrompt(templateValue);
    setSaveStatus(copy.templateApplied);
  }

  if (isCheckingAuth || isLoadingBot) {
    return (
      <section className="surface-card rounded-[32px] p-8">
        <div className="flex items-center gap-3 text-sm text-soft">
          <LoaderCircle className="size-4 animate-spin text-[var(--color-accent)]" />
          {isLoadingBot ? copy.loadingBot : copy.checkingAuth}
        </div>
      </section>
    );
  }

  if (!currentUser) {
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
    <section className="grid-shell items-start">
      <div className="space-y-6">
        <div className="surface-card rounded-[32px] p-6 lg:p-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--color-accent)]">{content.eyebrow}</p>
              <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em]">{isEditMode ? copy.editTitle : copy.createTitle}</h1>
              <p className="text-soft mt-4 text-sm leading-7">{content.description}</p>
              <p className="text-soft mt-4 text-sm">
                {copy.signedInAs} {currentUser.name}.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <span className="rounded-full bg-[var(--color-panel)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--color-accent)]">
                {botStatus === "ready" ? copy.statusReady : copy.statusDraft}
              </span>
              {isEditMode ? (
                <span className="rounded-full border border-[var(--color-border)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-soft">
                  {copy.versionLabel} {botVersion}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="surface-card rounded-[32px] p-6 lg:p-8">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_220px]">
            <label className="grid gap-2">
              <span className="text-sm font-medium">{content.bot_name_label}</span>
              <input className="field" onChange={(event) => setBotName(event.target.value)} placeholder={content.bot_name_placeholder} value={botName} />
            </label>

            <label className="grid gap-2">
              <span className="text-sm font-medium">{copy.statusLabel}</span>
              <select className="field" onChange={(event) => setBotStatus(event.target.value as BotStatus)} value={botStatus}>
                <option value="draft">{copy.statusDraft}</option>
                <option value="ready">{copy.statusReady}</option>
              </select>
            </label>
          </div>
          {!isEditMode ? <p className="text-faint mt-4 text-sm">{copy.createModeHint}</p> : null}
        </div>

        <div className="surface-card rounded-[32px] p-6 lg:p-8">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--color-accent)]">{copy.stepOne}</p>
          <h2 className="mt-3 text-3xl font-semibold">{content.knowledge_title}</h2>
          <p className="text-soft mt-3 text-sm leading-6">{content.knowledge_description}</p>

          <form className="mt-6 grid gap-4" onSubmit={handleKnowledgeSubmit}>
            <label className="grid gap-2">
              <span className="text-sm font-medium">{content.site_url_label}</span>
              <input className="field" onChange={(event) => setSiteUrl(event.target.value)} placeholder={content.site_url_placeholder} value={siteUrl} />
            </label>

            <label className="grid gap-2">
              <span className="text-sm font-medium">{content.file_label}</span>
              <div className="flex flex-col gap-3 rounded-[24px] border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex size-11 items-center justify-center rounded-2xl bg-[var(--color-panel)] text-[var(--color-accent)]">
                    <Paperclip className="size-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{selectedFile ? selectedFile.name : content.file_empty_label}</p>
                    <p className="text-faint text-sm">{content.file_hint}</p>
                  </div>
                </div>
                <input accept=".pdf,.txt,text/plain,application/pdf" className="text-sm text-soft" onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)} type="file" />
              </div>
            </label>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <button className="primary-button rounded-full px-6 py-4 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-70" disabled={isIngesting} type="submit">
                {isIngesting ? copy.sourceProcessing : content.ingest_button}
              </button>
              {knowledgeStatus ? <p className="text-sm text-soft">{knowledgeStatus}</p> : null}
            </div>
          </form>

          <div className="mt-6 grid gap-4">
            {knowledgeSources.length === 0 ? (
              <div className="rounded-[24px] bg-[var(--color-surface)] p-5 text-sm text-soft">{content.knowledge_empty}</div>
            ) : (
              knowledgeSources.map((source) => (
                <div key={source.id} className="rounded-[24px] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="text-base font-semibold">{source.title}</p>
                      <span className="rounded-full bg-[var(--color-panel)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--color-accent)]">{source.type}</span>
                      <span className="text-faint text-sm">
                        {source.characters} {copy.symbols}
                      </span>
                    </div>
                    <button
                      className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] px-4 py-2 text-sm font-medium text-soft transition hover:border-red-200 hover:text-red-500"
                      onClick={() => removeKnowledgeSource(source.id)}
                      type="button"
                    >
                      <Trash2 className="size-4" />
                      {copy.removeSource}
                    </button>
                  </div>
                  <p className="text-soft mt-3 text-sm leading-6">{source.preview}</p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="surface-card rounded-[32px] p-6 lg:p-8">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--color-accent)]">{copy.stepTwo}</p>
          <h2 className="mt-3 text-3xl font-semibold">{content.prompt_title}</h2>
          <p className="text-soft mt-3 text-sm leading-6">{content.prompt_description}</p>

          <div className="mt-6">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Sparkles className="size-4 text-[var(--color-accent)]" />
              {copy.templatesLabel}
            </div>
            <div className="mt-3 flex flex-wrap gap-3">
              {templates.map((template) => (
                <button
                  key={template.id}
                  className="rounded-full border border-[var(--color-border)] px-4 py-2 text-sm font-medium transition hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
                  onClick={() => applyPromptTemplate(template.value)}
                  type="button"
                >
                  {template.label}
                </button>
              ))}
            </div>
          </div>

          <textarea className="field mt-6 min-h-[180px] resize-y" onChange={(event) => setPrompt(event.target.value)} placeholder={content.prompt_placeholder} value={prompt} />

          <div className="mt-6 grid gap-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <ShieldAlert className="size-4 text-[var(--color-accent)]" />
              {copy.forbiddenTopicsLabel}
            </div>
            <textarea
              className="field min-h-[120px] resize-y"
              onChange={(event) => setForbiddenTopicsInput(event.target.value)}
              placeholder={copy.forbiddenTopicsPlaceholder}
              value={forbiddenTopicsInput}
            />
            <p className="text-faint text-sm">{copy.forbiddenTopicsHint}</p>
          </div>

          <div className="mt-6">
            <button className="primary-button inline-flex items-center gap-2 rounded-full px-6 py-4 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-70" disabled={isSaving} onClick={handleSaveBot} type="button">
              <Save className="size-4" />
              {isSaving ? copy.saving : content.save_button}
            </button>
            {saveStatus ? <p className="mt-3 text-sm text-soft">{saveStatus}</p> : null}
            {!isEditMode ? <p className="text-faint mt-3 text-sm">{copy.draftAutosaveHint}</p> : null}
          </div>
        </div>
      </div>

      <aside className="surface-card sticky top-28 rounded-[32px] p-6 lg:p-8">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--color-accent)]">{content.preview_eyebrow}</p>
            <h2 className="mt-2 text-2xl font-semibold">{content.preview_title}</h2>
          </div>
          <div className="flex size-12 items-center justify-center rounded-2xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
            <MessageCircleMore className="size-5" />
          </div>
        </div>

        <div className="mt-6 flex h-[460px] flex-col rounded-[28px] bg-[var(--color-surface)] p-4">
          <div className="flex-1 space-y-3 overflow-y-auto pr-1">
            {chatMessages.map((message) => (
              <div
                key={message.id}
                className={`max-w-[92%] rounded-[22px] px-4 py-3 text-sm leading-6 ${
                  message.role === "assistant"
                    ? "bg-[var(--color-panel)] text-[var(--color-heading)]"
                    : "ml-auto bg-[linear-gradient(135deg,var(--color-accent),var(--color-accent-strong))] text-white"
                }`}
              >
                {message.content}
              </div>
            ))}
            {isSending ? (
              <div className="flex max-w-[92%] items-center gap-2 rounded-[22px] bg-[var(--color-panel)] px-4 py-3 text-sm text-soft">
                <LoaderCircle className="size-4 animate-spin" />
                {copy.answerLoading}
              </div>
            ) : null}
          </div>

          <form className="mt-4 grid gap-3" onSubmit={handleChatSubmit}>
            <textarea className="field min-h-[110px] resize-none" onChange={(event) => setChatInput(event.target.value)} placeholder={content.chat_placeholder} value={chatInput} />
            <button className="primary-button inline-flex items-center justify-center gap-2 rounded-full px-5 py-4 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-70" disabled={isSending} type="submit">
              <Send className="size-4" />
              {content.chat_button}
            </button>
            {chatStatus ? <p className="text-sm text-red-500">{chatStatus}</p> : null}
          </form>
        </div>
      </aside>
    </section>
  );
}
