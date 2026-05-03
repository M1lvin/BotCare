export interface KnowledgeSource {
  id: string;
  title: string;
  type: "site" | "pdf" | "txt";
  characters: number;
  preview: string;
  normalizedText: string;
}

export interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  content: string;
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
}

export interface AuthTokens {
  access: string;
  refresh: string;
}

export interface NavItem {
  href: string;
  label: string;
}

export interface LinkAction {
  label: string;
  href: string;
}

export interface InfoCard {
  icon: string;
  title: string;
  description: string;
}

export interface BrandContent {
  name: string;
  tagline: string;
  footer_description: string;
  footer_note: string;
}

export interface AuthPageContent {
  eyebrow: string;
  title: string;
  description: string;
  submit_label?: string;
  success_message?: string;
  request_code_label?: string;
  verify_label?: string;
  pending_message?: string;
}

export interface HomeContent {
  badge: string;
  title: string;
  description: string;
  primary_cta: LinkAction;
  secondary_cta: LinkAction;
  steps: Array<{ step: string; title: string; description: string }>;
  benefits_intro: {
    eyebrow: string;
    title: string;
    description: string;
  };
  benefits: InfoCard[];
}

export interface AboutContent {
  eyebrow: string;
  title: string;
  description: string;
  cards: InfoCard[];
}

export interface GuideContent {
  eyebrow: string;
  title: string;
  description: string;
  steps: string[];
}

export interface IntegrationsContent {
  eyebrow: string;
  title: string;
  description: string;
  cards: InfoCard[];
}

export interface BuilderContent {
  eyebrow: string;
  title: string;
  description: string;
  auth_title: string;
  auth_description: string;
  bot_name_label: string;
  bot_name_placeholder: string;
  knowledge_title: string;
  knowledge_description: string;
  site_url_label: string;
  site_url_placeholder: string;
  file_label: string;
  file_empty_label: string;
  file_hint: string;
  ingest_button: string;
  knowledge_empty: string;
  prompt_title: string;
  prompt_description: string;
  prompt_placeholder: string;
  default_prompt: string;
  preview_eyebrow: string;
  preview_title: string;
  chat_placeholder: string;
  chat_button: string;
  starter_message: string;
  save_button: string;
  saved_title: string;
  saved_description: string;
}

export interface MyBotsContent {
  eyebrow: string;
  title: string;
  description: string;
  auth_title: string;
  auth_description: string;
  empty_title: string;
  empty_description: string;
}

export interface SiteContent {
  language: string;
  brand: BrandContent;
  navigation: NavItem[];
  auth: {
    login: AuthPageContent;
    register: AuthPageContent;
  };
  home: HomeContent;
  about: AboutContent;
  guide: GuideContent;
  integrations: IntegrationsContent;
  builder: BuilderContent;
  my_bots: MyBotsContent;
}

export interface BotProject {
  id: number;
  name: string;
  prompt: string;
  status: "draft" | "ready";
  forbidden_topics: string[];
  knowledge_sources: KnowledgeSource[];
  chat_history: ChatMessage[];
  version: number;
  created_at: string;
  updated_at: string;
}
