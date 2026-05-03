"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MailCheck } from "lucide-react";
import { apiBase } from "@/lib/api";
import { storeAuthSession } from "@/lib/auth";
import { withLanguage, type AppLanguage } from "@/lib/i18n";
import type { AuthPageContent } from "@/lib/types";
import { uiCopy } from "@/lib/ui-copy";

interface AuthCardProps {
  content: AuthPageContent;
  currentLanguage: AppLanguage;
  mode: "login" | "register";
}

export function AuthCard({ content, currentLanguage, mode }: AuthCardProps) {
  const router = useRouter();
  const copy = uiCopy[currentLanguage].auth;
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [registerName, setRegisterName] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [registrationPending, setRegistrationPending] = useState(false);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  const [isRegistering, startRegistering] = useTransition();
  const [isVerifying, startVerifying] = useTransition();
  const [isLoggingIn, startLoggingIn] = useTransition();

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    startRegistering(async () => {
      try {
        const response = await fetch(`${apiBase}/api/auth/register/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: registerName, email: registerEmail, password: registerPassword })
        });
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error ?? "Registration failed.");
        }
        setRegistrationPending(true);
        setMessage(payload.message ?? content.pending_message ?? "Verification code created.");
      } catch (currentError) {
        setError(currentError instanceof Error ? currentError.message : "Registration error.");
      }
    });
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    startVerifying(async () => {
      try {
        const response = await fetch(`${apiBase}/api/auth/verify/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: registerEmail, code: verificationCode })
        });
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error ?? "Verification failed.");
        }
        storeAuthSession(payload.tokens, payload.user);
        setRegistrationPending(false);
        setVerificationCode("");
        setMessage(payload.message ?? content.success_message ?? "Account verified.");
        router.push(withLanguage("/builder", currentLanguage));
        router.refresh();
      } catch (currentError) {
        setError(currentError instanceof Error ? currentError.message : "Verification error.");
      }
    });
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    startLoggingIn(async () => {
      try {
        const response = await fetch(`${apiBase}/api/auth/login/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: loginEmail, password: loginPassword })
        });
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error ?? "Login failed.");
        }
        storeAuthSession(payload.tokens, payload.user);
        setMessage(`${content.success_message ?? "Login successful"}: ${payload.user.name}`);
        setLoginPassword("");
        router.push(withLanguage("/builder", currentLanguage));
        router.refresh();
      } catch (currentError) {
        setError(currentError instanceof Error ? currentError.message : "Login error.");
      }
    });
  }

  return (
    <div className="surface-card mx-auto w-full max-w-xl rounded-[32px] p-6 lg:p-8">
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--color-accent)]">{content.eyebrow}</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em]">{content.title}</h1>
      <p className="text-soft mt-4 text-sm leading-7">{content.description}</p>

      {mode === "login" ? (
        <form className="mt-6 grid gap-4" onSubmit={handleLogin}>
          <input className="field" onChange={(event) => setLoginEmail(event.target.value)} placeholder="Email" type="email" value={loginEmail} />
          <input className="field" onChange={(event) => setLoginPassword(event.target.value)} placeholder={copy.passwordPlaceholder} type="password" value={loginPassword} />
          <button className="primary-button rounded-full px-5 py-4 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-70" disabled={isLoggingIn} type="submit">
            {isLoggingIn ? copy.loggingIn : content.submit_label ?? "Sign in"}
          </button>
        </form>
      ) : (
        <div className="mt-6 space-y-5">
          <form className="grid gap-4" onSubmit={handleRegister}>
            <input className="field" onChange={(event) => setRegisterName(event.target.value)} placeholder={copy.namePlaceholder} value={registerName} />
            <input className="field" onChange={(event) => setRegisterEmail(event.target.value)} placeholder="Email" type="email" value={registerEmail} />
            <input className="field" onChange={(event) => setRegisterPassword(event.target.value)} placeholder={copy.passwordPlaceholder} type="password" value={registerPassword} />
            <button className="primary-button rounded-full px-5 py-4 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-70" disabled={isRegistering} type="submit">
              {isRegistering ? copy.registering : content.request_code_label ?? "Get code"}
            </button>
          </form>

          {registrationPending ? (
            <form className="grid gap-4 rounded-[24px] bg-[var(--color-surface)] p-4" onSubmit={handleVerify}>
              <div className="flex items-center gap-3 text-sm text-soft">
                <MailCheck className="size-4 text-[var(--color-accent)]" />
                {content.pending_message ?? "Code printed in backend terminal."}
              </div>
              <input className="field" maxLength={6} onChange={(event) => setVerificationCode(event.target.value)} placeholder={copy.verifyPlaceholder} value={verificationCode} />
              <button className="secondary-button rounded-full px-5 py-4 text-sm font-semibold disabled:cursor-wait disabled:opacity-70" disabled={isVerifying} type="submit">
                {isVerifying ? copy.verifying : content.verify_label ?? "Verify"}
              </button>
            </form>
          ) : null}
        </div>
      )}

      {message ? <p className="mt-4 text-sm text-[var(--color-accent)]">{message}</p> : null}
      {error ? <p className="mt-4 text-sm text-red-500">{error}</p> : null}
    </div>
  );
}