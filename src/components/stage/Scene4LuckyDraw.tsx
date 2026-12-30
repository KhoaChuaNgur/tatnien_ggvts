"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { AnimatePresence, motion } from "framer-motion";
import { Crown, RotateCcw, Shuffle, Sparkles, Trophy } from "lucide-react";
import { splitDisplayName } from "@/lib/display-name";
import { preloadAvatarImages } from "@/lib/image-processor";
import {
  readEliminatedIds,
  readExcludeWinnersSetting,
  writeEliminatedIds,
  writeExcludeWinnersSetting,
} from "@/lib/participants-store";
import type { Participant } from "@/types/participant";

interface Scene4LuckyDrawProps {
  participants: Participant[];
}

const ITEM_HEIGHT = 156;
const SPIN_DURATION_MS = 4500;
const START_BUFFER_INDEX = 3;

function cryptoRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return arr[0] % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

function buildReelTrack(
  eligible: Participant[],
  winner: Participant
): { track: Participant[]; targetIndex: number } {
  const n = eligible.length;
  const totalSlots = n === 1 ? 24 : Math.max(54, Math.min(72, n * 2 + 24));
  const targetIndex = totalSlots - 5;

  const track: Participant[] = [];
  let pool: Participant[] = [];

  for (let i = 0; i < totalSlots; i += 1) {
    if (i === targetIndex) {
      track.push(winner);
      continue;
    }

    if (pool.length === 0) {
      pool = [...eligible];
      for (let j = pool.length - 1; j > 0; j -= 1) {
        const swapIdx = cryptoRandomInt(j + 1);
        [pool[j], pool[swapIdx]] = [pool[swapIdx], pool[j]];
      }
    }

    let picked = pool.pop()!;
    if (n > 1 && Math.abs(i - targetIndex) === 1 && picked.id === winner.id) {
      const alt = eligible.find((p) => p.id !== winner.id);
      if (alt) picked = alt;
    }
    track.push(picked);
  }

  return { track, targetIndex };
}

/**
 * Deceleration curve with a dramatic near-miss peek past the winner slot
 * (~t=0.84) before settling cleanly back into exact dead-center at t=1.
 */
function easeWithNearMiss(
  t: number,
  travelSlots: number,
  enableNearMiss: boolean
): number {
  const base = 1 - Math.pow(1 - t, 4.0);
  if (!enableNearMiss || travelSlots <= 0) return base;
  const window = t > 0.68 ? Math.sin(((t - 0.68) / 0.32) * Math.PI) : 0;
  const overshootFraction = (0.3 / travelSlots) * window;
  return base + overshootFraction;
}

export function Scene4LuckyDraw({ participants }: Scene4LuckyDrawProps) {
  const [eliminatedIds, setEliminatedIds] = useState<string[]>([]);
  const [excludeWinners, setExcludeWinners] = useState<boolean>(true);
  const [hydratedSettings, setHydratedSettings] = useState(false);

  const [isSpinning, setIsSpinning] = useState(false);
  const [isPreloading, setIsPreloading] = useState(false);
  const [winner, setWinner] = useState<Participant | null>(null);
  const [reelTrack, setReelTrack] = useState<Participant[]>([]);
  const [activeCenterIndex, setActiveCenterIndex] = useState<number>(
    START_BUFFER_INDEX
  );
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const stripRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const spotlightBoxRef = useRef<HTMLDivElement | null>(null);
  const cancelResetBtnRef = useRef<HTMLButtonElement | null>(null);
  const rafRef = useRef<number>(0);
  const lastTickSlotRef = useRef<number>(-1);
  const tickPulseTimerRef = useRef<number | null>(null);

  // Hydrate persisted Scene 4 elimination state from localStorage
  useEffect(() => {
    setEliminatedIds(readEliminatedIds());
    setExcludeWinners(readExcludeWinnersSetting());
    setHydratedSettings(true);
  }, []);

  useEffect(() => {
    if (!hydratedSettings) return;
    writeEliminatedIds(eliminatedIds);
  }, [eliminatedIds, hydratedSettings]);

  useEffect(() => {
    if (!hydratedSettings) return;
    writeExcludeWinnersSetting(excludeWinners);
  }, [excludeWinners, hydratedSettings]);

  // Prune eliminated IDs & showcased winner if removed from participants
  useEffect(() => {
    if (!hydratedSettings) return;
    const validIds = new Set(participants.map((p) => p.id));
    setEliminatedIds((prev) => {
      const filtered = prev.filter((id) => validIds.has(id));
      return filtered.length === prev.length ? prev : filtered;
    });
    setWinner((prev) => (prev && !validIds.has(prev.id) ? null : prev));
  }, [participants, hydratedSettings]);

  // Focus "Hủy bỏ" by default and allow Esc to close the Reset dialog safely
  useEffect(() => {
    if (!confirmResetOpen) return;
    const focusTimer = window.setTimeout(() => {
      cancelResetBtnRef.current?.focus();
    }, 30);

    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setConfirmResetOpen(false);
      }
    };

    window.addEventListener("keydown", handleEsc);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [confirmResetOpen]);

  const eliminatedSet = useMemo(() => new Set(eliminatedIds), [eliminatedIds]);

  const eligibleParticipants = useMemo(() => {
    if (!excludeWinners) return participants;
    return participants.filter((p) => !eliminatedSet.has(p.id));
  }, [participants, excludeWinners, eliminatedSet]);

  // Apply GPU-accelerated scale & opacity curve to cards by distance from Spotlight center
  const applyReelFrameStyles = useCallback(
    (centerFloatIdx: number, dimNonWinner = false) => {
      if (stripRef.current) {
        const offsetPx = centerFloatIdx * ITEM_HEIGHT;
        stripRef.current.style.transform = `translate3d(0, ${-offsetPx.toFixed(
          2
        )}px, 0)`;
      }

      const cards = cardRefs.current;
      for (let i = 0; i < cards.length; i += 1) {
        const card = cards[i];
        if (!card) continue;

        const dist = Math.abs(i - centerFloatIdx);
        if (dimNonWinner && dist > 0.4) {
          card.style.transform = `translate3d(0, 0, 0) scale(0.78)`;
          card.style.opacity = "0.16";
          continue;
        }

        const scale = Math.max(0.76, 1.07 - dist * 0.19);
        const opacity = dist > 2.6 ? 0.12 : Math.max(0.22, 1 - dist * 0.44);

        card.style.transform = `translate3d(0, 0, 0) scale(${scale.toFixed(4)})`;
        card.style.opacity = opacity.toFixed(3);
      }
    },
    []
  );

  // Build idle preview track whenever eligible list updates while idle & no locked winner is showcased
  useEffect(() => {
    if (isSpinning || winner) return;

    if (eligibleParticipants.length === 0) {
      setReelTrack([]);
      return;
    }

    const preview: Participant[] = [];
    const targetLen = Math.max(9, Math.min(20, eligibleParticipants.length));
    for (let i = 0; i < targetLen; i += 1) {
      preview.push(eligibleParticipants[i % eligibleParticipants.length]);
    }
    setReelTrack(preview);
    setActiveCenterIndex(START_BUFFER_INDEX);

    const frame = window.requestAnimationFrame(() => {
      applyReelFrameStyles(START_BUFFER_INDEX, false);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [eligibleParticipants, isSpinning, winner, applyReelFrameStyles]);

  const pulseSpotlightTick = useCallback(() => {
    const box = spotlightBoxRef.current;
    if (!box) return;
    box.style.transform = "translate3d(-50%, -50%, 0) scale(1.018)";
    if (tickPulseTimerRef.current !== null) {
      window.clearTimeout(tickPulseTimerRef.current);
    }
    tickPulseTimerRef.current = window.setTimeout(() => {
      if (spotlightBoxRef.current) {
        spotlightBoxRef.current.style.transform =
          "translate3d(-50%, -50%, 0) scale(1)";
      }
    }, 70);
  }, []);

  const launchTopDownConfetti = useCallback(() => {
    const colors = ["#E62E2D", "#F97316", "#F5C451", "#FAFAFA"];
    try {
      confetti({
        particleCount: 95,
        angle: 270,
        spread: 130,
        startVelocity: 32,
        gravity: 0.9,
        ticks: 260,
        origin: { x: 0.5, y: 0.02 },
        colors,
        zIndex: 30,
      });
      window.setTimeout(() => {
        confetti({
          particleCount: 55,
          angle: 285,
          spread: 90,
          startVelocity: 28,
          gravity: 0.95,
          ticks: 240,
          origin: { x: 0.25, y: 0.03 },
          colors,
          zIndex: 30,
        });
        confetti({
          particleCount: 55,
          angle: 255,
          spread: 90,
          startVelocity: 28,
          gravity: 0.95,
          ticks: 240,
          origin: { x: 0.75, y: 0.03 },
          colors,
          zIndex: 30,
        });
      }, 320);
    } catch {
      // Safe fallback in headless environments
    }
  }, []);

  const handleSpin = useCallback(async () => {
    if (isSpinning || isPreloading || eligibleParticipants.length === 0) {
      return;
    }

    setWinner(null);
    setConfirmResetOpen(false);
    setIsPreloading(true);

    try {
      await preloadAvatarImages(eligibleParticipants);
    } finally {
      setIsPreloading(false);
    }

    const chosenWinner =
      eligibleParticipants[cryptoRandomInt(eligibleParticipants.length)];
    const { track, targetIndex } = buildReelTrack(
      eligibleParticipants,
      chosenWinner
    );

    cardRefs.current = [];
    lastTickSlotRef.current = START_BUFFER_INDEX;
    setReelTrack(track);
    setIsSpinning(true);
    setActiveCenterIndex(START_BUFFER_INDEX);

    const startTime = performance.now();
    const duration =
      eligibleParticipants.length === 1 ? 2400 : SPIN_DURATION_MS;
    const travelSlots = targetIndex - START_BUFFER_INDEX;
    const enableNearMiss = eligibleParticipants.length > 1;

    window.requestAnimationFrame(() => {
      applyReelFrameStyles(START_BUFFER_INDEX, false);

      const step = (now: number) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / duration);
        const eased = easeWithNearMiss(t, travelSlots, enableNearMiss);
        const currentIdx = START_BUFFER_INDEX + travelSlots * eased;

        applyReelFrameStyles(currentIdx, false);

        const roundedSlot = Math.round(currentIdx);
        if (roundedSlot !== lastTickSlotRef.current) {
          lastTickSlotRef.current = roundedSlot;
          pulseSpotlightTick();
        }

        if (t < 1) {
          rafRef.current = window.requestAnimationFrame(step);
        } else {
          applyReelFrameStyles(targetIndex, true);
          setActiveCenterIndex(targetIndex);
          setIsSpinning(false);
          setWinner(chosenWinner);

          if (excludeWinners) {
            setEliminatedIds((prev) =>
              prev.includes(chosenWinner.id) ? prev : [...prev, chosenWinner.id]
            );
          }

          launchTopDownConfetti();
        }
      };

      rafRef.current = window.requestAnimationFrame(step);
    });
  }, [
    isSpinning,
    isPreloading,
    eligibleParticipants,
    excludeWinners,
    applyReelFrameStyles,
    pulseSpotlightTick,
    launchTopDownConfetti,
  ]);

  useEffect(() => {
    return () => {
      window.cancelAnimationFrame(rafRef.current);
      if (tickPulseTimerRef.current !== null) {
        window.clearTimeout(tickPulseTimerRef.current);
      }
      try {
        confetti.reset();
      } catch {
        // Ignore
      }
    };
  }, []);

  // Support Space shortcut to trigger Spin in Scene 4
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.code === "Space" && !confirmResetOpen) {
        event.preventDefault();
        void handleSpin();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleSpin, confirmResetOpen]);

  const handleConfirmReset = useCallback(() => {
    setEliminatedIds([]);
    setWinner(null);
    setConfirmResetOpen(false);
  }, []);

  const preventSpaceTrigger = (
    event: React.KeyboardEvent<HTMLButtonElement>
  ) => {
    if (event.code === "Space") {
      event.preventDefault();
    }
  };

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-between px-6 pt-16 pb-36 xl:pb-32 overflow-hidden">
      {/* Top Status Strip */}
      <div className="relative z-40 flex flex-col items-center text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#F5C451]/35 bg-[#E62E2D]/15 px-5 py-1.5 text-base font-bold uppercase tracking-[0.2em] text-[#F5C451]">
          <Trophy className="h-5 w-5" />
          Quay Thưởng May Mắn • Lucky Draw
        </div>
        <p className="mt-2 text-base font-medium text-[#A1A1AA]">
          Đang tham gia vòng quay:{" "}
          <span className="font-extrabold tabular-nums text-[#FAFAFA]">
            {eligibleParticipants.length}
          </span>{" "}
          /{" "}
          <span className="tabular-nums text-[#A1A1AA]">
            {participants.length} người
          </span>
          {eliminatedIds.length > 0 && excludeWinners && (
            <span className="ml-2 text-[#F5C451]">
              • Đã loại tạm thời: {eliminatedIds.length}
            </span>
          )}
        </p>
      </div>

      {/* CENTER STAGE: Vertical Scrollable Reel & Spotlight Box */}
      <div className="relative z-20 flex w-full max-w-4xl flex-1 items-center justify-center my-2">
        {participants.length === 0 ? (
          <div className="gogi-glass rounded-3xl px-10 py-12 text-center max-w-xl">
            <p className="text-2xl font-bold text-[#FAFAFA]">
              Chưa có thành viên nào điểm danh
            </p>
            <p className="mt-2 text-base text-[#A1A1AA]">
              Quét mã QR ở Scene 1 hoặc bấm “Nạp 45 khách mẫu” ở bảng điều khiển
              để thử nghiệm vòng quay ngay.
            </p>
          </div>
        ) : eligibleParticipants.length === 0 && !winner ? (
          <div className="gogi-glass rounded-3xl border-[#F5C451]/40 px-10 py-12 text-center max-w-xl">
            <Sparkles className="mx-auto mb-3 h-10 w-10 text-[#F5C451]" />
            <p className="text-2xl font-extrabold text-[#FAFAFA]">
              Tất cả thành viên đã trúng thưởng!
            </p>
            <p className="mt-2 text-base text-[#A1A1AA]">
              Bấm nút “Reset vòng quay” bên dưới để đưa toàn bộ danh sách quay
              lại lượt mới.
            </p>
          </div>
        ) : (
          <div className="relative h-[340px] xl:h-[440px] w-full max-w-3xl overflow-hidden">
            {/* Fixed Center Spotlight Box Frame (with tick pulse) */}
            <div
              ref={spotlightBoxRef}
              style={{
                transform: "translate3d(-50%, -50%, 0) scale(1)",
                transition: "transform 70ms ease-out, border-color 300ms, box-shadow 300ms",
              }}
              className={`pointer-events-none absolute left-1/2 top-1/2 z-30 h-[168px] w-[94%] rounded-[2rem] border-2 ${
                winner
                  ? "border-[#F5C451] gogi-spotlight-glow bg-gradient-to-r from-[#E62E2D]/16 via-transparent to-[#F5C451]/16"
                  : isSpinning
                  ? "border-[#E62E2D]/85 shadow-[0_0_45px_rgba(230,46,45,0.45)]"
                  : "border-[#F5C451]/45 shadow-[0_0_24px_rgba(245,196,81,0.2)]"
              }`}
            >
              {/* Side Spotlight Pointers */}
              <div className="absolute -left-2.5 top-1/2 h-6 w-2.5 -translate-y-1/2 rounded-full bg-[#F5C451] shadow-[0_0_12px_#F5C451]" />
              <div className="absolute -right-2.5 top-1/2 h-6 w-2.5 -translate-y-1/2 rounded-full bg-[#F5C451] shadow-[0_0_12px_#F5C451]" />

              {/* Inline Winner Badge above Spotlight Box (No screen-blocking popup!) */}
              <AnimatePresence>
                {winner && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute -top-5 left-1/2 -translate-x-1/2 inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-gradient-to-r from-[#E62E2D] via-[#F97316] to-[#F5C451] px-5 py-1.5 text-base font-extrabold uppercase tracking-wider text-white shadow-[0_6px_24px_rgba(230,46,45,0.6)]"
                  >
                    <Crown className="h-5 w-5 text-[#FEF08A]" />
                    Chúc mừng người trúng giải!
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Masked Vertical Reel Viewport */}
            <div className="gogi-reel-mask relative h-full w-full overflow-hidden">
              <div
                ref={stripRef}
                className="gpu-accelerated absolute left-0 right-0 top-1/2"
                style={{ marginTop: `-${ITEM_HEIGHT / 2}px` }}
              >
                {reelTrack.map((person, idx) => {
                  const isWinnerCard =
                    Boolean(winner) &&
                    !isSpinning &&
                    idx === activeCenterIndex &&
                    person.id === winner?.id;
                  const { main, role } = splitDisplayName(person.name);

                  return (
                    <div
                      key={`${person.id}-${idx}`}
                      style={{ height: `${ITEM_HEIGHT}px` }}
                      className="flex items-center justify-center px-6"
                    >
                      <div
                        ref={(el) => {
                          cardRefs.current[idx] = el;
                        }}
                        className={`gpu-accelerated flex h-[144px] w-[88%] items-center gap-6 rounded-3xl px-6 transition-colors duration-200 ${
                          isWinnerCard
                            ? "bg-gradient-to-r from-[#18181C]/95 via-[#271214]/95 to-[#18181C]/95 border border-[#F5C451]/70"
                            : "gogi-glass border-white/10"
                        }`}
                      >
                        <div
                          className={`h-[122px] w-[122px] shrink-0 rounded-full p-[3px] ${
                            isWinnerCard
                              ? "bg-gradient-to-tr from-[#E62E2D] via-[#F97316] to-[#F5C451] shadow-[0_0_28px_rgba(245,196,81,0.55)]"
                              : "bg-gradient-to-tr from-[#E62E2D]/70 to-[#F5C451]/60"
                          }`}
                        >
                          <img
                            src={person.avatar_url}
                            alt={person.name}
                            className="h-full w-full rounded-full object-cover bg-[#09090B]"
                          />
                        </div>

                        <div className="min-w-0 flex-1 text-left">
                          <p
                            className={`truncate font-extrabold leading-tight tracking-tight ${
                              isWinnerCard
                                ? "text-4xl xl:text-[44px] text-[#F5C451]"
                                : "text-4xl xl:text-[40px] text-[#FAFAFA]"
                            }`}
                          >
                            {main}
                          </p>
                          {(role || isWinnerCard) && (
                            <p
                              className={`mt-1 truncate text-lg font-bold ${
                                isWinnerCard
                                  ? "text-[#FAFAFA]"
                                  : "text-[#A1A1AA]"
                              }`}
                            >
                              {role ? `${role}` : ""}
                              {role && isWinnerCard ? " • " : ""}
                              {isWinnerCard
                                ? "Ngôi sao may mắn GoGi Võ Thị Sáu"
                                : ""}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM CONTROLS (z-50: always cleanly clickable above confetti z-30) */}
      <div className="relative z-50 flex flex-wrap items-center justify-center gap-4">
        <button
          type="button"
          onKeyDown={preventSpaceTrigger}
          onClick={(e) => {
            e.currentTarget.blur();
            void handleSpin();
          }}
          disabled={
            isSpinning || isPreloading || eligibleParticipants.length === 0
          }
          className="flex items-center gap-3 rounded-2xl px-8 py-4 text-lg font-extrabold text-white shadow-[0_8px_32px_rgba(230,46,45,0.55)] transition-transform active:scale-95 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
          style={{
            background: "linear-gradient(135deg, #E62E2D 0%, #F97316 100%)",
          }}
        >
          <Shuffle className={`h-5 w-5 ${isSpinning ? "animate-spin" : ""}`} />
          {isPreloading
            ? "Đang chuẩn bị ảnh..."
            : isSpinning
            ? "Đang quay thưởng..."
            : "Quay thưởng"}
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={excludeWinners}
          disabled={isSpinning}
          onKeyDown={preventSpaceTrigger}
          onClick={(e) => {
            e.currentTarget.blur();
            setExcludeWinners((prev) => !prev);
          }}
          className="gogi-glass flex items-center gap-3 rounded-2xl px-5 py-3.5 text-base font-bold text-[#FAFAFA] transition-colors hover:border-[#F5C451]/45 cursor-pointer disabled:opacity-50"
        >
          <span
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              excludeWinners ? "bg-[#E62E2D]" : "bg-zinc-700"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                excludeWinners ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </span>
          <span>Loại tạm thời người đã trúng</span>
        </button>

        <button
          type="button"
          disabled={isSpinning || (eliminatedIds.length === 0 && !winner)}
          onKeyDown={preventSpaceTrigger}
          onClick={(e) => {
            e.currentTarget.blur();
            setConfirmResetOpen(true);
          }}
          className="gogi-glass flex items-center gap-2 rounded-2xl px-5 py-3.5 text-base font-bold text-[#FAFAFA] transition-colors hover:border-[#E62E2D]/60 hover:text-[#F5C451] cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="h-5 w-5" />
          Reset vòng quay
        </button>
      </div>

      {/* Reset Confirmation Modal (defaults focus to Cancel, closes on Esc) */}
      <AnimatePresence>
        {confirmResetOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setConfirmResetOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="reset-dialog-title"
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="gogi-glass w-full max-w-md rounded-3xl border-[#F5C451]/40 p-7 text-center shadow-[0_24px_70px_rgba(0,0,0,0.85)]"
            >
              <h3
                id="reset-dialog-title"
                className="text-2xl font-extrabold text-[#FAFAFA]"
              >
                Xác nhận Reset vòng quay?
              </h3>
              <p className="mt-3 text-base leading-relaxed text-[#A1A1AA]">
                Toàn bộ{" "}
                <span className="font-bold text-[#F5C451]">
                  {eliminatedIds.length} người
                </span>{" "}
                đã trúng giải sẽ được đưa trở lại dải cuộn quay thưởng. Dữ liệu
                điểm danh ở Scene 1 vẫn giữ nguyên.
              </p>

              <div className="mt-6 flex items-center justify-center gap-3">
                <button
                  ref={cancelResetBtnRef}
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="rounded-2xl border border-white/15 bg-white/5 px-6 py-3 text-base font-bold text-[#FAFAFA] hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-[#F5C451] cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="rounded-2xl bg-[#E62E2D] px-6 py-3 text-base font-extrabold text-white shadow-[0_6px_22px_rgba(230,46,45,0.5)] hover:bg-[#dc2626] cursor-pointer"
                >
                  Xác nhận Reset
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
