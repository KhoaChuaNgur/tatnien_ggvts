"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, QrCode, Sparkles, Users } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { SmartGoGiLogo } from "@/components/stage/SmartGoGiLogo";
import { useCarouselQueue } from "@/hooks/useCarouselQueue";
import { splitDisplayName } from "@/lib/display-name";
import type { Participant } from "@/types/participant";

interface Scene1CheckinProps {
  participants: Participant[];
  isLoading: boolean;
  connectionMode?: "supabase-realtime" | "local-fallback";
}

interface HaloSlot {
  xPct: number;
  yPct: number;
  floatDelay: number;
  ring: number;
}

/**
 * Computes deterministic non-overlapping concentric octagonal/elliptical halo
 * coordinates centered slightly higher (y=44%) to reserve clean bottom stage
 * clearance for the Carousel Queue banner.
 */
function computeHaloSlots(count: number): HaloSlot[] {
  const slots: HaloSlot[] = [];
  const rings = [
    { capacity: 10, rx: 23, ry: 17 },
    { capacity: 16, rx: 34, ry: 24.5 },
    { capacity: 20, rx: 45, ry: 31 },
  ];

  let assigned = 0;
  let ringIdx = 0;

  while (assigned < count) {
    const ring = rings[Math.min(ringIdx, rings.length - 1)];
    const itemsInRing =
      ringIdx < rings.length - 1
        ? Math.min(ring.capacity, count - assigned)
        : count - assigned;

    const angleOffset =
      (ringIdx * Math.PI) / Math.max(itemsInRing, 6) - Math.PI / 2;

    for (let i = 0; i < itemsInRing; i += 1) {
      const theta = angleOffset + (i / itemsInRing) * Math.PI * 2;
      const octMod = 1 + 0.03 * Math.cos(8 * theta);
      const xPct = 50 + Math.cos(theta) * ring.rx * octMod;
      const yPct = 41.5 + Math.sin(theta) * ring.ry * octMod;

      slots.push({
        xPct,
        yPct,
        floatDelay: ((assigned + i) % 9) * 0.35,
        ring: ringIdx,
      });
    }

    assigned += itemsInRing;
    ringIdx += 1;
  }

  return slots;
}

export function Scene1Checkin({
  participants,
  isLoading,
  connectionMode = "local-fallback",
}: Scene1CheckinProps) {
  const [originUrl, setOriginUrl] = useState<string>("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const { currentItem, pendingCount, upcoming, dwellMs } = useCarouselQueue(
    participants,
    isLoading
  );

  useEffect(() => {
    setOriginUrl(`${window.location.origin}/checkin`);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Show up to 46 evenly spaced avatars around the central octagonal halo;
  // full attendance list remains available in Counter & Dropdown.
  const haloParticipants = useMemo(() => {
    const recent = participants.slice(-46);
    // Keep currently welcomed participant visible in the halo if they arrived earlier
    if (
      currentItem &&
      recent.length === 46 &&
      !recent.some((p) => p.id === currentItem.id)
    ) {
      return [...recent.slice(1), currentItem];
    }
    return recent;
  }, [participants, currentItem]);

  const haloSlots = useMemo(
    () => computeHaloSlots(haloParticipants.length),
    [haloParticipants.length]
  );

  const compactMode = haloParticipants.length > 24;
  const currentSplit = useMemo(
    () => (currentItem ? splitDisplayName(currentItem.name) : null),
    [currentItem]
  );

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* LEFT PANEL: Dynamic QR Code Check-in Card */}
      <aside className="gogi-glass absolute left-5 top-20 z-30 w-[236px] xl:w-[272px] rounded-3xl p-4 xl:p-5 shadow-[0_16px_50px_rgba(0,0,0,0.65)] border-white/10">
        <div className="flex items-center gap-2 text-[#F5C451]">
          <QrCode className="h-5 w-5 shrink-0" />
          <span className="text-base font-extrabold uppercase tracking-wider">
            Check-in QR
          </span>
        </div>

        <div className="mt-3 rounded-2xl bg-white p-3 shadow-inner flex items-center justify-center">
          {originUrl ? (
            <QRCodeSVG
              value={originUrl}
              size={188}
              level="M"
              bgColor="#FFFFFF"
              fgColor="#09090B"
              className="h-auto w-full max-w-[188px]"
            />
          ) : (
            <div className="h-[188px] w-[188px] animate-pulse rounded-xl bg-zinc-200" />
          )}
        </div>

        <p className="mt-3 text-base font-bold leading-snug text-[#FAFAFA]">
          Quét mã bằng Camera hoặc Zalo để điểm danh lên sân khấu
        </p>

        {originUrl && (
          <p className="mt-2 truncate rounded-xl bg-black/40 px-3 py-1.5 text-sm font-medium text-[#A1A1AA] border border-white/5">
            {originUrl}
          </p>
        )}
      </aside>

      {/* RIGHT PANEL: Live Attendance Counter + Expandable Dropdown List */}
      <aside
        ref={dropdownRef}
        className="absolute right-5 top-20 z-30 w-[270px] xl:w-[320px] flex flex-col items-end"
      >
        <div className="gogi-glass w-full rounded-3xl p-4 shadow-[0_16px_50px_rgba(0,0,0,0.65)] border-white/10">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E62E2D]/20 border border-[#E62E2D]/40 text-[#F5C451]">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <p className="text-base font-medium text-[#A1A1AA]">
                  Đã điểm danh
                </p>
                <p className="text-2xl font-extrabold tabular-nums text-[#F5C451]">
                  {participants.length} người
                </p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold border ${
                connectionMode === "supabase-realtime"
                  ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                  : "border-[#F5C451]/30 bg-[#F5C451]/10 text-[#F5C451]"
              }`}
              title={
                connectionMode === "supabase-realtime"
                  ? "Đang đồng bộ trực tiếp qua Supabase Realtime"
                  : "Chế độ đồng bộ cục bộ (Local Sync)"
              }
            >
              <span
                className={`h-2 w-2 rounded-full animate-pulse ${
                  connectionMode === "supabase-realtime"
                    ? "bg-emerald-400"
                    : "bg-[#F5C451]"
                }`}
              />
              {connectionMode === "supabase-realtime" ? "Realtime" : "Local"}
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setDropdownOpen((prev) => !prev);
            }}
            className="mt-3 flex w-full items-center justify-between rounded-2xl border border-white/15 bg-white/5 px-4 py-2.5 text-base font-bold text-[#FAFAFA] transition-colors hover:border-[#F5C451]/50 hover:bg-white/10 cursor-pointer"
          >
            <span>Danh sách ({participants.length})</span>
            <ChevronDown
              className={`h-5 w-5 text-[#F5C451] transition-transform duration-200 ${
                dropdownOpen ? "rotate-180" : ""
              }`}
            />
          </button>
        </div>

        <AnimatePresence>
          {dropdownOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 8, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className="gogi-glass gogi-scrollbar mt-1 max-h-[54vh] w-full overflow-y-auto rounded-3xl p-3 shadow-[0_24px_60px_rgba(0,0,0,0.8)] border-[#F5C451]/25"
            >
              {participants.length === 0 ? (
                <p className="py-6 text-center text-base text-[#A1A1AA]">
                  Chưa có khách nào điểm danh.
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {[...participants].reverse().map((person, revIdx) => (
                    <li
                      key={person.id}
                      className="flex items-center gap-3 rounded-2xl bg-white/[0.04] px-3 py-2 border border-white/5"
                    >
                      <span className="w-7 text-center text-base font-bold tabular-nums text-[#A1A1AA]">
                        {participants.length - revIdx}
                      </span>
                      <img
                        src={person.avatar_url}
                        alt={person.name}
                        className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-[#F5C451]/50"
                      />
                      <span className="truncate text-base font-semibold text-[#FAFAFA]">
                        {person.name}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </aside>

      {/* CENTER STAGE: Octagonal Halo Frame + SmartGoGiLogo + Gathering Avatars */}
      <div className="relative flex h-full w-full items-center justify-center pl-[268px] pr-[302px] xl:pl-[312px] xl:pr-[356px]">
        <div className="relative flex h-full w-full max-w-[1140px] items-center justify-center">
          {/* Glowing Octagonal Stage Aura */}
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center -translate-y-[8%]"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 600 600"
              className="animate-gogi-pulse h-[58vh] w-[58vh] max-h-[600px] max-w-[600px] opacity-70"
            >
              <defs>
                <linearGradient id="octGlow" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#E62E2D" stopOpacity="0.6" />
                  <stop offset="50%" stopColor="#F97316" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#F5C451" stopOpacity="0.65" />
                </linearGradient>
              </defs>
              <polygon
                points="185,24 415,24 576,185 576,415 415,576 185,576 24,415 24,185"
                fill="rgba(24, 24, 28, 0.28)"
                stroke="url(#octGlow)"
                strokeWidth="2.5"
              />
              <polygon
                points="204,64 396,64 536,204 536,396 396,536 204,536 64,396 64,204"
                fill="none"
                stroke="rgba(245, 196, 81, 0.22)"
                strokeWidth="1.5"
                strokeDasharray="8 8"
              />
            </svg>
          </div>

          {/* Central Processed GoGi House Logo */}
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="relative z-20 -translate-y-[8%] flex flex-col items-center justify-center rounded-full px-6 py-4"
          >
            <div
              className="pointer-events-none absolute inset-0 rounded-full blur-2xl"
              style={{
                background:
                  "radial-gradient(circle, rgba(230,46,45,0.28) 0%, rgba(245,196,81,0.12) 45%, transparent 72%)",
              }}
            />
            <SmartGoGiLogo
              tone="ivory"
              className="relative z-10 h-[145px] xl:h-[185px] w-auto"
            />
            {participants.length === 0 && (
              <p className="relative z-10 mt-3 rounded-full bg-white/5 px-4 py-1 text-base font-medium text-[#A1A1AA] border border-white/10">
                Đang chờ những gương mặt đầu tiên check-in...
              </p>
            )}
          </motion.div>

          {/* Gathering Avatars Inside / Around the Octagonal Halo */}
          <div className="pointer-events-none absolute inset-0 z-10">
            <AnimatePresence>
              {haloParticipants.map((person, index) => {
                const slot = haloSlots[index];
                if (!slot) return null;

                const isHighlighted = currentItem?.id === person.id;
                const { main: shortName } = splitDisplayName(person.name);

                return (
                  <motion.div
                    key={person.id}
                    initial={{ opacity: 0, scale: 0, y: 34 }}
                    animate={{
                      opacity: 1,
                      scale: isHighlighted ? 1.28 : 1,
                      y: [0, -5, 0],
                    }}
                    exit={{ opacity: 0, scale: 0.2 }}
                    transition={{
                      opacity: { duration: 0.35 },
                      scale: { type: "spring", stiffness: 340, damping: 14, mass: 0.78 },
                      y: {
                        duration: 3.6 + (index % 3) * 0.6,
                        repeat: Infinity,
                        ease: "easeInOut",
                        delay: slot.floatDelay,
                      },
                    }}
                    style={{
                      left: `${slot.xPct}%`,
                      top: `${slot.yPct}%`,
                      transform: "translate3d(-50%, -50%, 0)",
                      zIndex: isHighlighted ? 28 : 10 + slot.ring,
                    }}
                    className="gpu-accelerated absolute flex flex-col items-center"
                  >
                    <div
                      className={`rounded-full p-[2px] bg-gradient-to-tr from-[#E62E2D] via-[#F97316] to-[#F5C451] transition-shadow duration-300 ${
                        isHighlighted
                          ? "ring-2 ring-[#F5C451] shadow-[0_0_32px_rgba(245,196,81,0.95)]"
                          : "shadow-[0_0_16px_rgba(245,196,81,0.35)]"
                      } ${
                        compactMode
                          ? "h-11 w-11 xl:h-13 xl:w-13"
                          : "h-14 w-14 xl:h-16 xl:w-16"
                      }`}
                    >
                      <img
                        src={person.avatar_url}
                        alt={person.name}
                        className="h-full w-full rounded-full object-cover bg-[#18181C]"
                      />
                    </div>
                    <span
                      className={`mt-1 max-w-[144px] truncate rounded-full px-2.5 py-0.5 text-base font-bold shadow-md transition-colors duration-300 ${
                        isHighlighted
                          ? "bg-[#F5C451] text-[#09090B] border border-white/60 shadow-[0_0_18px_rgba(245,196,81,0.7)]"
                          : "bg-[#09090B]/92 text-[#FAFAFA] border border-white/15"
                      }`}
                    >
                      {shortName}
                    </span>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* BOTTOM EDGE: FIFO Carousel Queue Welcome Notification (with progress & next-up preview) */}
      <div className="pointer-events-none absolute bottom-4 left-1/2 z-30 w-full max-w-[540px] -translate-x-1/2 px-3">
        <AnimatePresence mode="wait">
          {currentItem && currentSplit && (
            <motion.div
              key={currentItem.id}
              initial={{ opacity: 0, y: 24, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -16, scale: 0.96 }}
              transition={{ duration: 0.32, ease: "easeOut" }}
              className="gogi-glass gpu-accelerated relative overflow-hidden rounded-3xl px-5 py-3.5 shadow-[0_0_40px_rgba(230,46,45,0.4)] border-[#F5C451]/50"
            >
              <div className="flex items-center gap-4">
                <div className="h-14 w-14 shrink-0 rounded-full p-[2px] bg-gradient-to-tr from-[#E62E2D] to-[#F5C451] shadow-[0_0_18px_rgba(245,196,81,0.5)]">
                  <img
                    src={currentItem.avatar_url}
                    alt={currentItem.name}
                    className="h-full w-full rounded-full object-cover"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-base font-bold text-[#F5C451]">
                    <Sparkles className="h-4 w-4 shrink-0" />
                    <span>Chào mừng thành viên mới!</span>
                  </div>
                  <p className="truncate text-xl font-extrabold text-[#FAFAFA]">
                    {currentSplit.main}
                    {currentSplit.role && (
                      <span className="ml-2 text-base font-semibold text-[#A1A1AA]">
                        • {currentSplit.role}
                      </span>
                    )}
                  </p>
                </div>

                {pendingCount > 0 && (
                  <div className="flex shrink-0 items-center gap-2">
                    <div className="hidden sm:flex -space-x-2">
                      {upcoming.slice(0, 2).map((nextGuest) => (
                        <img
                          key={nextGuest.id}
                          src={nextGuest.avatar_url}
                          alt={nextGuest.name}
                          className="h-7 w-7 rounded-full object-cover ring-2 ring-[#09090B]"
                        />
                      ))}
                    </div>
                    <span className="rounded-full bg-[#E62E2D]/25 px-3 py-1 text-base font-bold tabular-nums text-[#F5C451] border border-[#E62E2D]/50">
                      +{pendingCount} chờ
                    </span>
                  </div>
                )}
              </div>

              {/* Adaptive Dwell Progress Bar */}
              <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
                <motion.div
                  key={`bar-${currentItem.id}`}
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: dwellMs / 1000, ease: "linear" }}
                  style={{ transformOrigin: "left center" }}
                  className="h-full w-full bg-gradient-to-r from-[#E62E2D] via-[#F97316] to-[#F5C451]"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
