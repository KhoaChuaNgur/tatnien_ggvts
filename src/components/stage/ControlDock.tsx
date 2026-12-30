"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, EyeOff, Trash2, Users } from "lucide-react";
import type { StageScene } from "@/types/participant";

interface ControlDockProps {
  activeScene: StageScene;
  onSelectScene: (scene: StageScene) => void;
  isVisible: boolean;
  onToggleVisibility: () => void;
  onLoadDemoGuests: () => void;
  onClearDemoGuests: () => void;
  isMutating: boolean;
  demoCount: number;
  realCount: number;
  statusNote: string | null;
  onShowNote: (note: string) => void;
}

const SCENE_OPTIONS: Array<{ id: StageScene; label: string }> = [
  { id: 1, label: "Scene 1" },
  { id: 2, label: "Scene 2" },
  { id: 3, label: "Scene 3" },
  { id: 4, label: "Scene 4" },
];

export function ControlDock({
  activeScene,
  onSelectScene,
  isVisible,
  onToggleVisibility,
  onLoadDemoGuests,
  onClearDemoGuests,
  isMutating,
  demoCount,
  realCount,
  statusNote,
  onShowNote,
}: ControlDockProps) {
  const [armedDemoSeed, setArmedDemoSeed] = useState(false);
  const armTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (armTimerRef.current !== null) {
        window.clearTimeout(armTimerRef.current);
      }
    };
  }, []);

  // Disarm confirmation when real guests drop to 0 or demo seed finishes
  useEffect(() => {
    if (realCount === 0) {
      setArmedDemoSeed(false);
    }
  }, [realCount]);

  const preventSpaceTrigger = (
    event: React.KeyboardEvent<HTMLButtonElement>
  ) => {
    if (event.code === "Space") {
      event.preventDefault();
    }
  };

  const handleLoadClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.currentTarget.blur();
    if (realCount > 0 && !armedDemoSeed) {
      setArmedDemoSeed(true);
      onShowNote(
        `Đã có ${realCount} khách thật — bấm lại lần nữa để xác nhận nạp 45 khách mẫu`
      );
      if (armTimerRef.current !== null) {
        window.clearTimeout(armTimerRef.current);
      }
      armTimerRef.current = window.setTimeout(() => {
        setArmedDemoSeed(false);
      }, 4500);
      return;
    }

    if (armTimerRef.current !== null) {
      window.clearTimeout(armTimerRef.current);
    }
    setArmedDemoSeed(false);
    onLoadDemoGuests();
  };

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2">
      <AnimatePresence>
        {statusNote && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="gogi-glass pointer-events-auto rounded-2xl border-[#F5C451]/40 px-4 py-2 text-sm xl:text-base font-semibold text-[#F5C451] shadow-lg"
          >
            {statusNote}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isVisible && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="gogi-glass pointer-events-auto flex w-[372px] flex-col gap-2 rounded-3xl p-2.5 shadow-[0_16px_50px_rgba(0,0,0,0.85)] border-white/15"
          >
            {/* Row 1: Scene Switcher (1-4) + Hide Shortcut (H) */}
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex flex-1 items-center gap-1 rounded-2xl bg-black/45 p-1 border border-white/5">
                {SCENE_OPTIONS.map((item) => {
                  const isActive = activeScene === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onKeyDown={preventSpaceTrigger}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSelectScene(item.id);
                      }}
                      className={`flex-1 rounded-xl px-2 py-1.5 text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                        isActive
                          ? "bg-gradient-to-r from-[#E62E2D] to-[#F97316] text-white shadow-[0_4px_14px_rgba(230,46,45,0.45)]"
                          : "text-[#A1A1AA] hover:bg-white/10 hover:text-[#FAFAFA]"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onKeyDown={preventSpaceTrigger}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleVisibility();
                }}
                title="Ẩn bảng điều khiển (Phím H)"
                aria-label="Ẩn bảng điều khiển (Phím H)"
                className="flex items-center gap-1 rounded-2xl border border-white/15 bg-white/5 px-2.5 py-2 text-sm font-bold text-[#A1A1AA] transition-colors hover:bg-white/10 hover:text-[#FAFAFA] cursor-pointer"
              >
                <EyeOff className="h-4 w-4" />
                <span>H</span>
              </button>
            </div>

            {/* Row 2: Demo Data Controls */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isMutating}
                onKeyDown={preventSpaceTrigger}
                onClick={handleLoadClick}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-2xl border px-3 py-1.5 text-sm font-bold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                  armedDemoSeed
                    ? "animate-pulse border-[#F97316] bg-[#F97316]/25 text-[#FAFAFA]"
                    : "border-[#F5C451]/35 bg-[#F5C451]/15 text-[#F5C451] hover:bg-[#F5C451]/25"
                }`}
              >
                {armedDemoSeed ? (
                  <>
                    <AlertTriangle className="h-4 w-4 shrink-0 text-[#F5C451]" />
                    <span>Bấm lại để xác nhận</span>
                  </>
                ) : (
                  <>
                    <Users className="h-4 w-4 shrink-0" />
                    <span>Nạp 45 khách mẫu</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isMutating || demoCount === 0}
                onKeyDown={preventSpaceTrigger}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onClearDemoGuests();
                }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-[#E62E2D]/40 bg-[#E62E2D]/15 px-3 py-1.5 text-sm font-bold text-[#FAFAFA] transition-colors hover:bg-[#E62E2D]/30 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
              >
                <Trash2 className="h-4 w-4 shrink-0 text-[#E62E2D]" />
                <span>Xóa dữ liệu test</span>
              </button>
            </div>

            {/* Row 3: Operator Shortcut Hint */}
            <p className="whitespace-nowrap px-1 text-center text-[10.5px] font-medium tracking-tight text-[#A1A1AA]/85">
              Phím tắt: <span className="text-[#F5C451]">1–4</span> Scene •{" "}
              <span className="text-[#F5C451]">Space</span> Bắt đầu/Quay •{" "}
              <span className="text-[#F5C451]">H</span> Ẩn/Hiện Dock
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
