import { buildDemoParticipants, DEMO_FINGERPRINT_PREFIX } from "@/lib/demo-guests";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import type { Participant } from "@/types/participant";

const PARTICIPANTS_STORAGE_KEY = "gogi_yep_participants_v1";
const ELIMINATED_IDS_KEY = "gogi_yep_eliminated_ids_v1";
const EXCLUDE_WINNERS_KEY = "gogi_yep_exclude_winners_v1";
export const SYNC_CHANNEL_NAME = "gogi_yep_realtime_sync_v1";

export type SyncMessage =
  | { type: "PARTICIPANT_ADDED"; participant: Participant }
  | { type: "PARTICIPANTS_REPLACED"; participants: Participant[] };

function sortAndDedupe(list: Participant[]): Participant[] {
  const byFingerprint = new Map<string, Participant>();
  for (const item of list) {
    if (!item?.id || !item?.device_fingerprint) continue;
    const existing = byFingerprint.get(item.device_fingerprint);
    if (!existing) {
      byFingerprint.set(item.device_fingerprint, item);
    }
  }
  return Array.from(byFingerprint.values()).sort(
    (a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );
}

export function broadcastSync(message: SyncMessage): void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return;
  }
  try {
    const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    channel.postMessage(message);
    channel.close();
  } catch {
    // Ignore BroadcastChannel unavailability
  }
}

export function readLocalParticipants(): Participant[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PARTICIPANTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortAndDedupe(parsed as Participant[]);
  } catch {
    return [];
  }
}

export function writeLocalParticipants(participants: Participant[]): void {
  if (typeof window === "undefined") return;
  try {
    const normalized = sortAndDedupe(participants);
    window.localStorage.setItem(
      PARTICIPANTS_STORAGE_KEY,
      JSON.stringify(normalized)
    );
  } catch {
    // Ignore localStorage quota exceeded without crashing stage
  }
}

export function readEliminatedIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ELIMINATED_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

export function writeEliminatedIds(ids: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      ELIMINATED_IDS_KEY,
      JSON.stringify(Array.from(new Set(ids)))
    );
  } catch {
    // Ignore
  }
}

export function readExcludeWinnersSetting(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(EXCLUDE_WINNERS_KEY);
    if (raw === null) return true;
    return raw === "true";
  } catch {
    return true;
  }
}

export function writeExcludeWinnersSetting(value: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(EXCLUDE_WINNERS_KEY, String(value));
  } catch {
    // Ignore
  }
}

export async function fetchParticipants(): Promise<{
  participants: Participant[];
  source: "supabase" | "local";
}> {
  const supabase = getSupabaseClient();
  if (supabase && isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from("participants")
        .select("id, name, avatar_url, device_fingerprint, created_at")
        .order("created_at", { ascending: true });

      if (!error && Array.isArray(data)) {
        const normalized = sortAndDedupe(data as Participant[]);
        writeLocalParticipants(normalized);
        return { participants: normalized, source: "supabase" };
      }
    } catch {
      // Fall back to localStorage snapshot if stage network drops momentarily
    }
  }

  return {
    participants: readLocalParticipants(),
    source: "local",
  };
}

export async function findParticipantByFingerprint(
  deviceFingerprint: string
): Promise<Participant | null> {
  const supabase = getSupabaseClient();
  if (supabase && isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from("participants")
        .select("id, name, avatar_url, device_fingerprint, created_at")
        .eq("device_fingerprint", deviceFingerprint)
        .maybeSingle();

      if (!error && data) {
        return data as Participant;
      }
    } catch {
      // Fall through to local snapshot
    }
  }

  const localList = readLocalParticipants();
  return (
    localList.find((p) => p.device_fingerprint === deviceFingerprint) ?? null
  );
}

export async function registerParticipant(input: {
  name: string;
  avatar_url: string;
  device_fingerprint: string;
}): Promise<{ participant: Participant; alreadyRegistered: boolean }> {
  const cleanName = input.name.trim().slice(0, 25);
  if (cleanName.length < 2) {
    throw new Error("Vui lòng nhập tên hiển thị từ 2 ký tự trở lên.");
  }

  const supabase = getSupabaseClient();
  if (supabase && isSupabaseConfigured) {
    const { data, error } = await supabase
      .from("participants")
      .insert({
        name: cleanName,
        avatar_url: input.avatar_url,
        device_fingerprint: input.device_fingerprint,
      })
      .select("id, name, avatar_url, device_fingerprint, created_at")
      .single();

    if (!error && data) {
      const created = data as Participant;
      const merged = sortAndDedupe([...readLocalParticipants(), created]);
      writeLocalParticipants(merged);
      broadcastSync({ type: "PARTICIPANT_ADDED", participant: created });
      return { participant: created, alreadyRegistered: false };
    }

    // Postgres unique violation on device_fingerprint (23505)
    if (
      error?.code === "23505" ||
      error?.message?.toLowerCase().includes("duplicate key")
    ) {
      const existing = await findParticipantByFingerprint(
        input.device_fingerprint
      );
      if (existing) {
        const merged = sortAndDedupe([...readLocalParticipants(), existing]);
        writeLocalParticipants(merged);
        return { participant: existing, alreadyRegistered: true };
      }
      const lockedFallback: Participant = {
        id: `locked-${input.device_fingerprint}`,
        name: cleanName,
        avatar_url: input.avatar_url,
        device_fingerprint: input.device_fingerprint,
        created_at: new Date().toISOString(),
      };
      return { participant: lockedFallback, alreadyRegistered: true };
    }

    throw new Error(
      error?.message ||
        "Không thể gửi thông tin điểm danh. Vui lòng kiểm tra kết nối mạng và thử lại."
    );
  }

  // Local / Offline Demo Mode fallback (broadcasts live to / stage tab)
  const localList = readLocalParticipants();
  const existingLocal = localList.find(
    (p) => p.device_fingerprint === input.device_fingerprint
  );
  if (existingLocal) {
    return { participant: existingLocal, alreadyRegistered: true };
  }

  const createdLocal: Participant = {
    id:
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: cleanName,
    avatar_url: input.avatar_url,
    device_fingerprint: input.device_fingerprint,
    created_at: new Date().toISOString(),
  };

  const updated = sortAndDedupe([...localList, createdLocal]);
  writeLocalParticipants(updated);
  broadcastSync({ type: "PARTICIPANT_ADDED", participant: createdLocal });
  return { participant: createdLocal, alreadyRegistered: false };
}

export async function seedDemoParticipants(): Promise<Participant[]> {
  const demos = buildDemoParticipants();
  const supabase = getSupabaseClient();

  if (supabase && isSupabaseConfigured) {
    const { error } = await supabase
      .from("participants")
      .upsert(demos, { onConflict: "device_fingerprint", ignoreDuplicates: true });

    if (error) {
      throw new Error(`Không thể nạp khách mẫu lên Supabase: ${error.message}`);
    }

    const { participants } = await fetchParticipants();
    writeLocalParticipants(participants);
    broadcastSync({ type: "PARTICIPANTS_REPLACED", participants });
    return participants;
  }

  const existing = readLocalParticipants();
  const merged = sortAndDedupe([...existing, ...demos]);
  writeLocalParticipants(merged);
  broadcastSync({ type: "PARTICIPANTS_REPLACED", participants: merged });
  return merged;
}

export async function clearDemoParticipants(): Promise<{
  removedCount: number;
  remaining: Participant[];
}> {
  const currentLocal = readLocalParticipants();
  const demoIds = new Set(
    currentLocal
      .filter((p) => p.device_fingerprint.startsWith(DEMO_FINGERPRINT_PREFIX))
      .map((p) => p.id)
  );

  const supabase = getSupabaseClient();
  let remaining: Participant[];

  if (supabase && isSupabaseConfigured) {
    const { data: demoRows } = await supabase
      .from("participants")
      .select("id")
      .like("device_fingerprint", `${DEMO_FINGERPRINT_PREFIX}%`);

    if (Array.isArray(demoRows)) {
      for (const row of demoRows) {
        if (row?.id) demoIds.add(String(row.id));
      }
    }

    const { error } = await supabase
      .from("participants")
      .delete()
      .like("device_fingerprint", `${DEMO_FINGERPRINT_PREFIX}%`);

    if (error) {
      throw new Error(`Không thể xóa dữ liệu test trên Supabase: ${error.message}`);
    }

    const fetched = await fetchParticipants();
    remaining = fetched.participants;
  } else {
    remaining = currentLocal.filter(
      (p) => !p.device_fingerprint.startsWith(DEMO_FINGERPRINT_PREFIX)
    );
  }

  writeLocalParticipants(remaining);

  // Clean eliminated IDs only for removed demo items; keep real participant states safe
  const eliminated = readEliminatedIds().filter((id) => !demoIds.has(id));
  writeEliminatedIds(eliminated);

  broadcastSync({ type: "PARTICIPANTS_REPLACED", participants: remaining });

  return {
    removedCount: demoIds.size,
    remaining,
  };
}
