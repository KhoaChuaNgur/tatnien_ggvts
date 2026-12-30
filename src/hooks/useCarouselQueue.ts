"use client";

import { useEffect, useRef, useState } from "react";
import type { Participant } from "@/types/participant";

/** Fixed 2.5s on-screen duration per person in the FIFO Queue. */
const DISPLAY_DURATION_MS = 2500;

export interface CarouselQueueState {
  currentItem: Participant | null;
  pendingCount: number;
  upcoming: Participant[];
  /** Dwell duration for the current card, used to drive the progress bar. */
  dwellMs: number;
}

/**
 * FIFO Queue manager for Scene 1 welcome notifications.
 * Hydrates initial participants silently on mount/F5 and queues only newly
 * arriving check-ins, displaying each card sequentially for 2.5s.
 */
export function useCarouselQueue(
  participants: Participant[],
  isLoading: boolean
): CarouselQueueState {
  const [queue, setQueue] = useState<Participant[]>([]);
  const [currentItem, setCurrentItem] = useState<Participant | null>(null);
  const dwellMs = DISPLAY_DURATION_MS;

  const initializedRef = useRef(false);
  const seenIdsRef = useRef<Set<string>>(new Set());

  // Track arrivals and removals cleanly
  useEffect(() => {
    const activeIds = new Set(participants.map((p) => p.id));

    if (!initializedRef.current) {
      if (isLoading && participants.length === 0) return;
      for (const p of participants) {
        seenIdsRef.current.add(p.id);
      }
      initializedRef.current = true;
      return;
    }

    for (const seenId of Array.from(seenIdsRef.current)) {
      if (!activeIds.has(seenId)) {
        seenIdsRef.current.delete(seenId);
      }
    }

    setQueue((prev) => prev.filter((item) => activeIds.has(item.id)));
    setCurrentItem((prev) => (prev && !activeIds.has(prev.id) ? null : prev));

    const arrivals = participants.filter((p) => !seenIdsRef.current.has(p.id));
    if (arrivals.length > 0) {
      for (const p of arrivals) {
        seenIdsRef.current.add(p.id);
      }
      setQueue((prev) => [...prev, ...arrivals]);
    }
  }, [participants, isLoading]);

  // Dequeue next item only when no notification is currently on screen
  useEffect(() => {
    if (currentItem !== null || queue.length === 0) return;
    const [next, ...rest] = queue;
    setCurrentItem(next);
    setQueue(rest);
  }, [currentItem, queue]);

  useEffect(() => {
    if (currentItem === null) return;
    const timer = window.setTimeout(() => {
      setCurrentItem(null);
    }, dwellMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [currentItem, dwellMs]);

  return {
    currentItem,
    pendingCount: queue.length,
    upcoming: queue.slice(0, 3),
    dwellMs,
  };
}
