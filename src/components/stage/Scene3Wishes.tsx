"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { AnimatePresence, motion } from "framer-motion";
import { Play, RotateCcw, Sparkles } from "lucide-react";
import type { WishItem, WishesPayload } from "@/types/participant";

interface OrbitWishItem {
  key: string;
  wish: WishItem;
  layer: "foreground" | "background";
  baseAngle: number;
  speed: number;
  rxVw: number;
  ryVh: number;
  tiltY: number;
}

const PRESET_SECONDS = [5, 10, 15] as const;
const RING_RADIUS = 88;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function Scene3Wishes() {
  const [wishes, setWishes] = useState<OrbitWishItem[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedDuration, setSelectedDuration] = useState<number>(10);
  const [secondsLeft, setSecondsLeft] = useState<number>(10);
  const [progressFraction, setProgressFraction] = useState<number>(1);
  const [countdownStatus, setCountdownStatus] = useState<
    "idle" | "running" | "finished"
  >("idle");
  const [showBurst, setShowBurst] = useState(false);

  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const rafRef = useRef<number>(0);
  const countdownEndAtRef = useRef<number>(0);
  const speedFactorRef = useRef<number>(1);
  const targetSpeedFactorRef = useRef<number>(1);

  // Load /data/wishes.json with no-store and duplicate by duplicateFactor
  useEffect(() => {
    let active = true;

    async function loadWishes() {
      try {
        const res = await fetch("/data/wishes.json", { cache: "no-store" });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const payload = (await res.json()) as WishesPayload;
        if (!active) return;

        const factor = Math.max(1, Number(payload.duplicateFactor) || 1);
        const rawList = Array.isArray(payload.wishes) ? payload.wishes : [];

        const expanded: Array<{ key: string; wish: WishItem }> = [];
        for (let copy = 0; copy < factor; copy += 1) {
          for (const wish of rawList) {
            expanded.push({
              key: `${wish.id}-copy-${copy}`,
              wish,
            });
          }
        }

        // Split cleanly into 2 non-colliding synchronized depth layers
        const fgCount = Math.ceil(expanded.length / 2);
        const bgCount = expanded.length - fgCount;

        const orbital: OrbitWishItem[] = expanded.map((entry, idx) => {
          const isForeground = idx < fgCount;
          if (isForeground) {
            return {
              key: entry.key,
              wish: entry.wish,
              layer: "foreground",
              baseAngle: (idx / Math.max(1, fgCount)) * Math.PI * 2,
              speed: 0.062,
              rxVw: 39,
              ryVh: 37,
              tiltY: 0.16,
            };
          }
          const bgIdx = idx - fgCount;
          return {
            key: entry.key,
            wish: entry.wish,
            layer: "background",
            baseAngle:
              (bgIdx / Math.max(1, bgCount)) * Math.PI * 2 + Math.PI / bgCount,
            speed: 0.044,
            rxVw: 30,
            ryVh: 30,
            tiltY: -0.22,
          };
        });

        setWishes(orbital);
      } catch {
        if (active) {
          setLoadError("Không thể tải dữ liệu lời chúc từ /data/wishes.json");
        }
      }
    }

    void loadWishes();
    return () => {
      active = false;
    };
  }, []);

  // Modulate galaxy rotation speed smoothly with countdown tension
  useEffect(() => {
    if (countdownStatus === "finished") {
      targetSpeedFactorRef.current = 2.1;
    } else if (countdownStatus === "running" && secondsLeft <= 3) {
      targetSpeedFactorRef.current = 0.24;
    } else {
      targetSpeedFactorRef.current = 1.0;
    }
  }, [countdownStatus, secondsLeft]);

  // 60fps GPU-accelerated 2.5D/3D orbital motion with center safe-zone attenuation
  useEffect(() => {
    if (wishes.length === 0) return;

    let lastMs = performance.now();
    let accumulatedOrbitSec = 0;

    const animate = (now: number) => {
      const dtSec = Math.min(0.05, (now - lastMs) / 1000);
      lastMs = now;

      // Smoothly ease speed factor toward target
      speedFactorRef.current +=
        (targetSpeedFactorRef.current - speedFactorRef.current) * 0.06;
      accumulatedOrbitSec += dtSec * speedFactorRef.current;

      const vw = window.innerWidth;
      const vh = window.innerHeight;

      for (let i = 0; i < wishes.length; i += 1) {
        const el = cardRefs.current[i];
        if (!el) continue;
        const item = wishes[i];

        const theta = item.baseAngle + accumulatedOrbitSec * item.speed;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        const rx = (item.rxVw / 100) * vw;
        const ry = (item.ryVh / 100) * vh;

        const x = cosT * rx;
        const y = sinT * ry * 0.9 + cosT * (item.tiltY * 130);

        // Center sanctuary protection: dim cards crossing behind/near the central Countdown panel
        const nx = Math.abs(x) / 275;
        const ny = Math.abs(y) / 235;
        const centerDist = Math.max(nx, ny);
        const centerClearance =
          centerDist < 1 ? 0.16 + Math.pow(centerDist, 2) * 0.84 : 1;

        if (item.layer === "foreground") {
          const depth = (sinT + 1) / 2;
          const scale = 0.88 + depth * 0.16;
          const opacity = (0.68 + depth * 0.3) * centerClearance;
          const zIndex = centerDist < 1.05 ? 16 : Math.round(22 + depth * 10);

          el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(
            1
          )}px, 0) scale(${scale.toFixed(3)})`;
          el.style.opacity = opacity.toFixed(3);
          el.style.zIndex = String(zIndex);
        } else {
          const depth = (sinT + 1) / 2;
          const scale = 0.62 + depth * 0.12;
          const opacity = (0.16 + depth * 0.18) * centerClearance;

          el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(
            1
          )}px, 0) scale(${scale.toFixed(3)})`;
          el.style.opacity = opacity.toFixed(3);
          el.style.zIndex = String(Math.round(3 + depth * 6));
        }
      }

      rafRef.current = window.requestAnimationFrame(animate);
    };

    rafRef.current = window.requestAnimationFrame(animate);
    return () => {
      window.cancelAnimationFrame(rafRef.current);
      try {
        confetti.reset();
      } catch {
        // Ignore
      }
    };
  }, [wishes]);

  const fireNewYearCelebration = useCallback(() => {
    setShowBurst(true);
    const colors = ["#E62E2D", "#F97316", "#F5C451", "#FAFAFA"];

    try {
      confetti({
        particleCount: 120,
        spread: 110,
        origin: { x: 0.5, y: 0.5 },
        colors,
        zIndex: 35,
      });
      window.setTimeout(() => {
        confetti({
          particleCount: 75,
          angle: 60,
          spread: 75,
          origin: { x: 0.15, y: 0.65 },
          colors,
          zIndex: 35,
        });
        confetti({
          particleCount: 75,
          angle: 120,
          spread: 75,
          origin: { x: 0.85, y: 0.65 },
          colors,
          zIndex: 35,
        });
      }, 260);
      window.setTimeout(() => {
        confetti({
          particleCount: 90,
          spread: 130,
          startVelocity: 40,
          origin: { x: 0.5, y: 0.35 },
          colors,
          zIndex: 35,
        });
      }, 620);
    } catch {
      // Ignore confetti errors in headless environments
    }
  }, []);

  // Accurate timestamp-based countdown tick + continuous progress fraction
  useEffect(() => {
    if (countdownStatus !== "running") return;

    const totalMs = selectedDuration * 1000;
    const timer = window.setInterval(() => {
      const remainingMs = Math.max(0, countdownEndAtRef.current - Date.now());
      const nextSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
      setSecondsLeft(nextSeconds);
      setProgressFraction(totalMs > 0 ? remainingMs / totalMs : 0);

      if (remainingMs <= 0) {
        window.clearInterval(timer);
        setCountdownStatus("finished");
        setProgressFraction(0);
        fireNewYearCelebration();
      }
    }, 50);

    return () => {
      window.clearInterval(timer);
    };
  }, [countdownStatus, selectedDuration, fireNewYearCelebration]);

  const handleStartCountdown = useCallback(() => {
    if (countdownStatus === "running") return;
    setShowBurst(false);
    countdownEndAtRef.current = Date.now() + selectedDuration * 1000;
    setSecondsLeft(selectedDuration);
    setProgressFraction(1);
    setCountdownStatus("running");
  }, [countdownStatus, selectedDuration]);

  const handleSelectDuration = useCallback(
    (sec: number) => {
      if (countdownStatus === "running") return;
      setSelectedDuration(sec);
      setSecondsLeft(sec);
      setProgressFraction(1);
      setCountdownStatus("idle");
      setShowBurst(false);
    },
    [countdownStatus]
  );

  const handleResetCountdown = useCallback(() => {
    setCountdownStatus("idle");
    setSecondsLeft(selectedDuration);
    setProgressFraction(1);
    setShowBurst(false);
  }, [selectedDuration]);

  // Listen for stage Space shortcut while Scene 3 is active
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
      if (event.code === "Space") {
        event.preventDefault();
        if (countdownStatus !== "running") {
          handleStartCountdown();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [countdownStatus, handleStartCountdown]);

  const isFinalTension = countdownStatus === "running" && secondsLeft <= 3;

  const numeralColorClass = useMemo(() => {
    if (countdownStatus !== "running") {
      return "text-[#F5C451] drop-shadow-[0_0_36px_rgba(230,46,45,0.45)]";
    }
    if (secondsLeft <= 1) {
      return "text-[#E62E2D] drop-shadow-[0_0_48px_rgba(230,46,45,0.95)]";
    }
    if (secondsLeft <= 3) {
      return "text-[#F97316] drop-shadow-[0_0_42px_rgba(249,115,22,0.85)]";
    }
    return "text-[#F5C451] drop-shadow-[0_0_36px_rgba(230,46,45,0.5)]";
  }, [countdownStatus, secondsLeft]);

  const ringStrokeColor =
    countdownStatus === "running" && secondsLeft <= 1
      ? "#E62E2D"
      : countdownStatus === "running" && secondsLeft <= 3
      ? "#F97316"
      : "#F5C451";

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
      {/* 2.5D/3D Orbiting Wishes Galaxy (2 non-colliding depth layers) */}
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
        aria-live="off"
      >
        {wishes.map((item, idx) => (
          <div
            key={item.key}
            ref={(el) => {
              cardRefs.current[idx] = el;
            }}
            className={`gpu-accelerated absolute w-[225px] xl:w-[258px] rounded-2xl border p-3.5 transition-[filter] duration-500 ${
              item.layer === "foreground"
                ? "bg-[#131318]/95 backdrop-blur-md border-[#F5C451]/30 shadow-[0_16px_42px_rgba(0,0,0,0.85)]"
                : "bg-[#111115]/75 border-white/10 blur-[1px]"
            }`}
          >
            <p className="text-base font-bold text-[#F5C451] mb-1 truncate">
              {item.wish.author}
            </p>
            <p className="text-base font-medium leading-snug text-[#FAFAFA] line-clamp-3">
              “{item.wish.text}”
            </p>
          </div>
        ))}
      </div>

      {/* Dramatic Final-3s Backdrop Dimming Overlay */}
      <div
        className={`pointer-events-none fixed inset-0 z-25 bg-black transition-opacity duration-500 ${
          isFinalTension ? "opacity-55" : "opacity-0"
        }`}
        aria-hidden="true"
      />

      {/* White-Gold Flash + Radial Starburst Celebration Flash when reaching 0 */}
      <AnimatePresence>
        {showBurst && (
          <>
            <motion.div
              initial={{ opacity: 0.78 }}
              animate={{ opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="pointer-events-none fixed inset-0 z-35 bg-gradient-radial from-[#FEF08A]/70 via-[#F5C451]/30 to-transparent bg-white/30"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.35 }}
              animate={{ opacity: [0, 0.95, 0.35], scale: [0.35, 1.45, 1.75] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.6, ease: "easeOut" }}
              className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
            >
              <div
                className="h-[740px] w-[740px] rounded-full blur-3xl"
                style={{
                  background:
                    "radial-gradient(circle, rgba(245,196,81,0.6) 0%, rgba(230,46,45,0.45) 35%, rgba(249,115,22,0.15) 60%, transparent 75%)",
                }}
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* CENTRAL COUNTDOWN SANCTUARY (z-40 above orbiting cards) */}
      <div className="relative z-40 flex flex-col items-center justify-center px-6 text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
          className={`gogi-glass relative flex flex-col items-center rounded-[2.25rem] px-10 py-8 xl:px-14 xl:py-10 shadow-[0_0_90px_rgba(9,9,11,0.95)] transition-all duration-300 ${
            countdownStatus === "finished"
              ? "border-[#F5C451] gogi-spotlight-glow"
              : isFinalTension
              ? "border-[#E62E2D] shadow-[0_0_70px_rgba(230,46,45,0.65)]"
              : "border-[#F5C451]/35"
          }`}
        >
          <p className="inline-flex items-center gap-2 text-base font-bold uppercase tracking-[0.22em] text-[#F5C451]">
            <Sparkles className="h-5 w-5" />
            Vũ Trụ Lời Chúc & Đếm Ngược
          </p>

          {loadError && (
            <p className="mt-2 text-base text-[#E62E2D]">{loadError}</p>
          )}

          {/* Main Countdown Numeral with Circular Progress Ring & Heartbeat */}
          <div className="relative my-4 flex min-h-[196px] xl:min-h-[212px] items-center justify-center">
            {countdownStatus !== "finished" && (
              <svg
                viewBox="0 0 200 200"
                className="pointer-events-none absolute h-[196px] w-[196px] xl:h-[212px] xl:w-[212px] -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="100"
                  cy="100"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="6"
                />
                <circle
                  cx="100"
                  cy="100"
                  r={RING_RADIUS}
                  fill="none"
                  stroke={ringStrokeColor}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={
                    RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, progressFraction)))
                  }
                  style={{ transition: "stroke 200ms ease" }}
                />
              </svg>
            )}

            {/* Heartbeat Expanding Pulse Wave in Final 3 Seconds */}
            {isFinalTension && (
              <motion.div
                key={`pulse-${secondsLeft}`}
                initial={{ scale: 0.85, opacity: 0.75 }}
                animate={{ scale: 1.55, opacity: 0 }}
                transition={{ duration: 0.85, ease: "easeOut" }}
                className="pointer-events-none absolute h-44 w-44 rounded-full border-2 border-[#E62E2D]"
              />
            )}

            <AnimatePresence mode="wait">
              {countdownStatus === "finished" ? (
                <motion.div
                  key="new-year"
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: "spring", stiffness: 220, damping: 16 }}
                  className="flex flex-col items-center px-2"
                >
                  <span className="bg-gradient-to-r from-[#F5C451] via-[#FAFAFA] to-[#F97316] bg-clip-text text-5xl xl:text-6xl font-extrabold tracking-tight text-transparent drop-shadow-[0_0_30px_rgba(245,196,81,0.65)]">
                    CHÚC MỪNG NĂM MỚI!
                  </span>
                  <span className="mt-3 text-xl xl:text-2xl font-bold text-[#FAFAFA]">
                    GoGi House Võ Thị Sáu • Bùng Nổ Thành Công
                  </span>
                </motion.div>
              ) : (
                <motion.div
                  key={secondsLeft}
                  initial={
                    countdownStatus === "running"
                      ? { scale: isFinalTension ? 1.38 : 1.2, opacity: 0.6 }
                      : { scale: 1, opacity: 1 }
                  }
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.24, ease: "easeOut" }}
                  className={`select-none text-[100px] xl:text-[124px] font-extrabold leading-none tabular-nums transition-colors duration-200 ${numeralColorClass}`}
                >
                  {secondsLeft}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Preset Duration Selector (5s / 10s / 15s) */}
          <div className="flex items-center gap-2.5">
            {PRESET_SECONDS.map((sec) => {
              const active = selectedDuration === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  disabled={countdownStatus === "running"}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    handleSelectDuration(sec);
                  }}
                  className={`rounded-xl px-4 py-2 text-base font-bold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
                    active
                      ? "bg-[#F5C451] text-[#09090B] shadow-[0_0_20px_rgba(245,196,81,0.45)]"
                      : "border border-white/15 bg-white/5 text-[#FAFAFA] hover:border-[#F5C451]/50"
                  }`}
                >
                  {sec}s
                </button>
              );
            })}
          </div>

          {/* Primary Countdown Trigger (z-50) */}
          <div className="relative z-50 mt-5 flex items-center gap-3">
            {countdownStatus !== "finished" ? (
              <button
                type="button"
                disabled={countdownStatus === "running"}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleStartCountdown();
                }}
                className="flex items-center gap-2.5 rounded-2xl px-8 py-4 text-lg font-extrabold text-white shadow-[0_8px_30px_rgba(230,46,45,0.55)] transition-transform active:scale-95 cursor-pointer disabled:cursor-not-allowed disabled:opacity-55"
                style={{
                  background:
                    "linear-gradient(135deg, #E62E2D 0%, #F97316 100%)",
                }}
              >
                <Play className="h-5 w-5 fill-current" />
                {countdownStatus === "running"
                  ? "Đang đếm ngược..."
                  : "Bắt đầu Countdown"}
              </button>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleResetCountdown();
                }}
                className="flex items-center gap-2 rounded-2xl border border-[#F5C451]/50 bg-[#F5C451]/15 px-7 py-3.5 text-lg font-bold text-[#F5C451] transition-colors hover:bg-[#F5C451]/25 cursor-pointer"
              >
                <RotateCcw className="h-5 w-5" />
                Chuẩn bị lượt đếm mới
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
