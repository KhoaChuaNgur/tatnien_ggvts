"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  clearDemoParticipants,
  fetchParticipants,
  readLocalParticipants,
  seedDemoParticipants,
  SYNC_CHANNEL_NAME,
  writeLocalParticipants,
  type SyncMessage,
} from "@/lib/participants-store";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import type { Participant } from "@/types/participant";

function mergeAndSort(
  prev: Participant[],
  incoming: Participant
): Participant[] {
  const exists = prev.some(
    (p) =>
      p.id === incoming.id ||
      p.device_fingerprint === incoming.device_fingerprint
  );
  if (exists) {
    return prev.map((p) =>
      p.id === incoming.id || p.device_fingerprint === incoming.device_fingerprint
        ? incoming
        : p
    );
  }
  return [...prev, incoming].sort(
    (a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );
}

export interface UseParticipantsResult {
  participants: Participant[];
  isLoading: boolean;
  connectionMode: "supabase-realtime" | "local-fallback";
  isMutating: boolean;
  refresh: () => Promise<void>;
  loadDemoGuests: () => Promise<number>;
  removeDemoGuests: () => Promise<number>;
}

export function useParticipants(): UseParticipantsResult {
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [connectionMode, setConnectionMode] = useState<
    "supabase-realtime" | "local-fallback"
  >(isSupabaseConfigured ? "supabase-realtime" : "local-fallback");
  const isMountedRef = useRef(true);

  const refresh = useCallback(async () => {
    const { participants: fetched, source } = await fetchParticipants();
    if (!isMountedRef.current) return;
    setParticipants(fetched);
    setConnectionMode(
      source === "supabase" ? "supabase-realtime" : "local-fallback"
    );
    setIsLoading(false);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;

    // Immediately hydrate from localStorage so F5 never flashes 0 attendees
    const cached = readLocalParticipants();
    if (cached.length > 0) {
      setParticipants(cached);
      setIsLoading(false);
    }

    void refresh();

    // Cross-tab BroadcastChannel + storage event sync for seamless local/offline resilience
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.onmessage = (event: MessageEvent<SyncMessage>) => {
        const msg = event.data;
        if (!msg) return;
        if (msg.type === "PARTICIPANT_ADDED") {
          setParticipants((prev) => {
            const next = mergeAndSort(prev, msg.participant);
            writeLocalParticipants(next);
            return next;
          });
        } else if (msg.type === "PARTICIPANTS_REPLACED") {
          writeLocalParticipants(msg.participants);
          setParticipants(msg.participants);
        }
      };
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.key === "gogi_yep_participants_v1") {
        setParticipants(readLocalParticipants());
      }
    };
    window.addEventListener("storage", handleStorage);

    // Supabase Realtime subscription
    const supabase = getSupabaseClient();
    const realtimeChannel = supabase
      ? supabase
          .channel("gogi-yep-participants-realtime")
          .on(
            "postgres_changes",
            { event: "INSERT", schema: "public", table: "participants" },
            (payload) => {
              const incoming = payload.new as Participant;
              if (!incoming?.id) return;
              setParticipants((prev) => {
                const next = mergeAndSort(prev, incoming);
                writeLocalParticipants(next);
                return next;
              });
            }
          )
          .on(
            "postgres_changes",
            { event: "UPDATE", schema: "public", table: "participants" },
            (payload) => {
              const updated = payload.new as Participant;
              if (!updated?.id) return;
              setParticipants((prev) => {
                const next = mergeAndSort(prev, updated);
                writeLocalParticipants(next);
                return next;
              });
            }
          )
          .on(
            "postgres_changes",
            { event: "DELETE", schema: "public", table: "participants" },
            (payload) => {
              const oldId = (payload.old as { id?: string })?.id;
              if (!oldId) {
                void refresh();
                return;
              }
              setParticipants((prev) => {
                const next = prev.filter((p) => p.id !== oldId);
                writeLocalParticipants(next);
                return next;
              });
            }
          )
          .subscribe((status) => {
            if (!isMountedRef.current) return;
            if (status === "SUBSCRIBED") {
              setConnectionMode("supabase-realtime");
            }
          })
      : null;

    return () => {
      isMountedRef.current = false;
      window.removeEventListener("storage", handleStorage);
      if (channel) {
        channel.close();
      }
      if (supabase && realtimeChannel) {
        void supabase.removeChannel(realtimeChannel);
      }
    };
  }, [refresh]);

  const loadDemoGuests = useCallback(async () => {
    setIsMutating(true);
    try {
      const next = await seedDemoParticipants();
      if (isMountedRef.current) {
        setParticipants(next);
      }
      return next.length;
    } finally {
      if (isMountedRef.current) {
        setIsMutating(false);
      }
    }
  }, []);

  const removeDemoGuests = useCallback(async () => {
    setIsMutating(true);
    try {
      const { removedCount, remaining } = await clearDemoParticipants();
      if (isMountedRef.current) {
        setParticipants(remaining);
      }
      return removedCount;
    } finally {
      if (isMountedRef.current) {
        setIsMutating(false);
      }
    }
  }, []);

  return {
    participants,
    isLoading,
    connectionMode,
    isMutating,
    refresh,
    loadDemoGuests,
    removeDemoGuests,
  };
}
