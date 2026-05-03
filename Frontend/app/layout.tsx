import type { Metadata } from "next";
import { PropsWithChildren } from "react";
import { Providers } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "BotCare",
  description: "BotCare — сервис для создания AI-ботов для бизнеса: создайте, обучите и внедрите помощника за несколько минут."
};

export default function RootLayout({ children }: PropsWithChildren) {
  return (
    <html lang="ru">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
