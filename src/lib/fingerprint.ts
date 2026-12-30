import type { Participant } from "@/types/participant";

const DEVICE_FP_KEY = "gogi_yep_device_fp_v1";
const CHECKED_IN_RECORD_KEY = "gogi_yep_checked_in_participant_v1";
const COOKIE_FP_NAME = "gogi_yep_fp";

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function writeCookie(name: string, value: string): void {
  if (typeof document === "undefined") return;
  const maxAge = 60 * 60 * 24 * 30; // 30 days
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

function generateCompactHardwareSuffix(): string {
  if (typeof window === "undefined") return "ssr";
  const raw = [
    navigator.platform || "unknown",
    `${window.screen?.width ?? 0}x${window.screen?.height ?? 0}`,
    String(navigator.hardwareConcurrency ?? 0),
    Intl.DateTimeFormat().resolvedOptions().timeZone || "utc",
  ].join("|");

  let hash = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function createUniqueToken(): string {
  const randomPart =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `ggvts-${randomPart}-${generateCompactHardwareSuffix()}`;
}

/**
 * Retrieves or creates a persistent device fingerprint backed by both
 * localStorage and a cookie so identical phone models stay distinct while
 * locking each browser to a single check-in.
 */
export function getOrCreateDeviceFingerprint(): string {
  if (typeof window === "undefined") return "server-placeholder";

  let fp: string | null = null;
  try {
    fp = window.localStorage.getItem(DEVICE_FP_KEY);
  } catch {
    // Ignore storage restriction errors and fall back to cookie
  }

  if (!fp) {
    fp = readCookie(COOKIE_FP_NAME);
  }

  if (!fp) {
    fp = createUniqueToken();
  }

  try {
    window.localStorage.setItem(DEVICE_FP_KEY, fp);
  } catch {
    // Ignore storage quota errors
  }
  writeCookie(COOKIE_FP_NAME, fp);

  return fp;
}

export function getStoredCheckinRecord(): Participant | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CHECKED_IN_RECORD_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Participant;
    if (parsed && parsed.id && parsed.name && parsed.avatar_url) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStoredCheckinRecord(participant: Participant): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      CHECKED_IN_RECORD_KEY,
      JSON.stringify(participant)
    );
  } catch {
    // Ignore quota failures; DB still holds authoritative lock
  }
}

export function clearStoredCheckinRecord(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(CHECKED_IN_RECORD_KEY);
  } catch {
    // Ignore
  }
}
