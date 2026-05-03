"use client";

import { apiBase } from "@/lib/api";
import type { AuthTokens, AuthUser } from "@/lib/types";

const ACCESS_KEY = "botcare_access_token";
const REFRESH_KEY = "botcare_refresh_token";
const USER_KEY = "botcare_user";
const AUTH_EVENT = "botcare-auth-changed";

export function storeAuthSession(tokens: AuthTokens, user: AuthUser) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(ACCESS_KEY, tokens.access);
  window.localStorage.setItem(REFRESH_KEY, tokens.refresh);
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function clearAuthSession() {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(ACCESS_KEY);
  window.localStorage.removeItem(REFRESH_KEY);
  window.localStorage.removeItem(USER_KEY);
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function getAccessToken() {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken() {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage.getItem(REFRESH_KEY);
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") {
    return null;
  }

  const rawValue = window.localStorage.getItem(USER_KEY);
  if (!rawValue) {
    return null;
  }

  try {
    return JSON.parse(rawValue) as AuthUser;
  } catch {
    return null;
  }
}

async function refreshAccessToken() {
  const refresh = getRefreshToken();
  if (!refresh) {
    clearAuthSession();
    return null;
  }

  const response = await fetch(`${apiBase}/api/auth/refresh/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh })
  });

  if (!response.ok) {
    clearAuthSession();
    return null;
  }

  const payload = await response.json();
  const user = payload.user as AuthUser;
  const access = payload.access as string;
  window.localStorage.setItem(ACCESS_KEY, access);
  if (user) {
    window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  }
  window.dispatchEvent(new Event(AUTH_EVENT));

  return access;
}

export function subscribeToAuthChanges(callback: () => void) {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  window.addEventListener(AUTH_EVENT, callback);
  window.addEventListener("storage", callback);

  return () => {
    window.removeEventListener(AUTH_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export async function authorizedFetch(input: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers ?? {});
  const access = getAccessToken();
  if (access) {
    headers.set("Authorization", `Bearer ${access}`);
  }

  let response = await fetch(input, {
    ...init,
    headers
  });

  if (response.status !== 401) {
    return response;
  }

  const refreshedAccess = await refreshAccessToken();
  if (!refreshedAccess) {
    return response;
  }

  const retryHeaders = new Headers(init.headers ?? {});
  retryHeaders.set("Authorization", `Bearer ${refreshedAccess}`);
  response = await fetch(input, {
    ...init,
    headers: retryHeaders
  });

  return response;
}
