import { api } from "./api";

const KEY = "dqd-visitor";

export function visitorId() {
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 64);
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return "";
  }
}

export function visitorContext() {
  return {
    visitor_id: visitorId(),
    screen: `${window.screen?.width || 0}x${window.screen?.height || 0}`,
    language: navigator.language || "",
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
    last_path: window.location.pathname,
  };
}

let lastPath = "";
export function trackVisit() {
  const path = window.location.pathname;
  if (path === lastPath || path.startsWith("/admin")) return;
  lastPath = path;
  const ref = document.referrer && !document.referrer.startsWith(window.location.origin) ? document.referrer : "";
  api.post("/track/visit", { ...visitorContext(), referrer: ref }, { silent: true }).catch(() => {});
}

/** Decode the email inside a Google ID token (only used when the visitor taps "Use my Google email"). */
export function emailFromGoogleCredential(credential) {
  try {
    const payload = JSON.parse(atob(credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload.email || "";
  } catch {
    return "";
  }
}
