"use client";

import { BookOpen, Bot, MessageCircleMore, Rocket, ShieldCheck, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";

const icons: Record<string, LucideIcon> = {
  "book-open": BookOpen,
  bot: Bot,
  "message-circle-more": MessageCircleMore,
  rocket: Rocket,
  "shield-check": ShieldCheck,
  sparkles: Sparkles
};

interface IconBoxProps {
  icon: string;
}

export function IconBox({ icon }: IconBoxProps) {
  const Icon = icons[icon] ?? Bot;

  return (
    <div className="flex size-12 items-center justify-center rounded-2xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
      <Icon className="size-5" />
    </div>
  );
}
