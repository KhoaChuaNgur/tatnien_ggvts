"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ControlDock } from "@/components/stage/ControlDock";
import { EmberBackground } from "@/components/stage/EmberBackground";
import { Scene1Checkin } from "@/components/stage/Scene1Checkin";
import { Scene2Moments } from "@/components/stage/Scene2Moments";
import { Scene3Wishes } from "@/components/stage/Scene3Wishes";
import { Scene4LuckyDraw } from "@/components/stage/Scene4LuckyDraw";
import { useParticipants } from "@/hooks/useParticipants";
import { isDemoParticipant } from "@/lib/demo-guests";
import type { StageScene } from "@/types/participant";

export default function StagePage() {
  const {
    participants,
    isLoading,
    connectionMode,
    isMutating,
    loadDemoGuests,
    removeDemoGuests,
  } = useParticipants();

  const [activeScene, setActiveScene] = useState<StageScene>(1);
  const [dockVisible, setDockVisible] = useState<boolean>(true);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const noteTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setStatusNote(message);
    if (noteTimerRef.current !== null) {
      window.clearTimeout(noteTimerRef.current);
    }
    noteTimerRef.current = window.setTimeout(() => {
      setStatusNote(null);
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (noteTimerRef.current !== null) {
        window.clearTimeout(noteTimerRef.current);
      }
    };
  }, []);

  const demoCount = useMemo(
    () => participants.filter(isDemoParticipant).length,
    [participants]
  );
  const realCount = participants.length - demoCount;

  // Keyboard shortcuts: 1-4 switch scenes, H toggles Control Dock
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

      if (event.key === "1") setActiveScene(1);
      else if (event.key === "2") setActiveScene(2);
      else if (event.key === "3") setActiveScene(3);
      else if (event.key === "4") setActiveScene(4);
      else if (event.key === "h" || event.key === "H") {
        setDockVisible((prev) => {
          const next = !prev;
          if (!next) {
            showToast("Đã ẩn bảng điều khiển (Nhấn H để hiện lại)");
          }
          return next;
        });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showToast]);

  const handleLoadDemoGuests = useCallback(async () => {
    try {
      const total = await loadDemoGuests();
      showToast(`Đã nạp 45 khách mẫu • Tổng: ${total} người`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Lỗi khi nạp dữ liệu khách mẫu"
      );
    }
  }, [loadDemoGuests, showToast]);

  const handleClearDemoGuests = useCallback(async () => {
    try {
      const removed = await removeDemoGuests();
      showToast(
        removed > 0
          ? `Đã xóa ${removed} khách mẫu (giữ nguyên khách check-in thật)`
          : "Không có dữ liệu test mẫu để xóa"
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Lỗi khi xóa dữ liệu test"
      );
    }
  }, [removeDemoGuests, showToast]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#09090B] text-[#FAFAFA] select-none">
      <EmberBackground />

      {/* Minimal Persistent Stage Header */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-center px-6">
        <div className="gogi-glass flex items-center gap-3 rounded-full px-6 py-1.5 border-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.45)]">
          <span className="h-2.5 w-2.5 rounded-full bg-[#E62E2D] shadow-[0_0_10px_#E62E2D]" />
          <h1 className="text-base xl:text-lg font-extrabold tracking-[0.2em] text-[#FAFAFA] uppercase">
            GOGI HOUSE VÕ THỊ SÁU • YEAR END PARTY
          </h1>
          <span className="h-2.5 w-2.5 rounded-full bg-[#F5C451] shadow-[0_0_10px_#F5C451]" />
        </div>
      </header>

      {/* Active Scene Stage */}
      <div className="relative z-10 h-full w-full">
        <AnimatePresence mode="wait">
          {activeScene === 1 && (
            <motion.section
              key="scene-1"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="h-full w-full"
            >
              <Scene1Checkin
                participants={participants}
                isLoading={isLoading}
                connectionMode={connectionMode}
              />
            </motion.section>
          )}

          {activeScene === 2 && (
            <motion.section
              key="scene-2"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="h-full w-full"
            >
              <Scene2Moments />
            </motion.section>
          )}

          {activeScene === 3 && (
            <motion.section
              key="scene-3"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="h-full w-full"
            >
              <Scene3Wishes />
            </motion.section>
          )}

          {activeScene === 4 && (
            <motion.section
              key="scene-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="h-full w-full"
            >
              <Scene4LuckyDraw participants={participants} />
            </motion.section>
          )}
        </AnimatePresence>
      </div>

      {/* Stage Control Dock (Toggle with H) */}
      <ControlDock
        activeScene={activeScene}
        onSelectScene={setActiveScene}
        isVisible={dockVisible}
        onToggleVisibility={() => {
          setDockVisible((prev) => {
            const next = !prev;
            if (!next) {
              showToast("Đã ẩn bảng điều khiển (Nhấn H để hiện lại)");
            }
            return next;
          });
        }}
        onLoadDemoGuests={() => void handleLoadDemoGuests()}
        onClearDemoGuests={() => void handleClearDemoGuests()}
        isMutating={isMutating}
        demoCount={demoCount}
        realCount={realCount}
        statusNote={statusNote}
        onShowNote={showToast}
      />
    </main>
  );
}
