"use client";

import React from "react";
import { motion } from "framer-motion";
import { Film, Flame, Sparkles } from "lucide-react";
import { SmartGoGiLogo } from "@/components/stage/SmartGoGiLogo";

export function Scene2Moments() {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden px-8 pt-12 pb-16">
      {/* Cinematic Stage Frame */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="gogi-glass relative flex h-[70vh] w-full max-w-5xl flex-col items-center justify-center overflow-hidden rounded-[2rem] border-[#F5C451]/30 p-10 text-center shadow-[0_0_80px_rgba(230,46,45,0.22)]"
      >
        {/* Decorative Corner Glows */}
        <div
          className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full blur-3xl"
          style={{ background: "rgba(230, 46, 45, 0.2)" }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full blur-3xl"
          style={{ background: "rgba(245, 196, 81, 0.16)" }}
        />

        {/* Subtle Corner Ornamental Brackets */}
        <div className="pointer-events-none absolute left-6 top-6 h-10 w-10 border-l-2 border-t-2 border-[#F5C451]/50 rounded-tl-xl" />
        <div className="pointer-events-none absolute right-6 top-6 h-10 w-10 border-r-2 border-t-2 border-[#F5C451]/50 rounded-tr-xl" />
        <div className="pointer-events-none absolute bottom-6 left-6 h-10 w-10 border-b-2 border-l-2 border-[#E62E2D]/50 rounded-bl-xl" />
        <div className="pointer-events-none absolute bottom-6 right-6 h-10 w-10 border-b-2 border-r-2 border-[#E62E2D]/50 rounded-br-xl" />

        <div className="relative z-10 flex flex-col items-center">
          <SmartGoGiLogo tone="gold" className="mb-4 h-24 w-auto opacity-90" />

          <div className="inline-flex items-center gap-2 rounded-full border border-[#F5C451]/35 bg-[#E62E2D]/15 px-5 py-2 text-base font-bold uppercase tracking-[0.22em] text-[#F5C451]">
            <Flame className="h-5 w-5 text-[#F97316]" />
            Coming Soon
            <Sparkles className="h-5 w-5 text-[#F5C451]" />
          </div>

          <h2 className="mt-6 text-4xl xl:text-5xl font-extrabold tracking-tight text-[#FAFAFA]">
            Vinh Danh & Khoảnh Khắc GoGi Võ Thị Sáu
          </h2>

          <p className="mt-4 max-w-2xl text-xl leading-relaxed text-[#A1A1AA]">
            Không gian sân khấu trình chiếu hình ảnh & thước phim kỷ niệm đáng
            nhớ trong năm qua của đại gia đình GoGi House Võ Thị Sáu.
          </p>

          <div className="mt-8 inline-flex items-center gap-3 rounded-2xl border border-white/15 bg-white/[0.04] px-6 py-3 text-base font-semibold text-[#FAFAFA]">
            <Film className="h-5 w-5 text-[#F5C451]" />
            <span>Ready for Stage Media • Sẵn sàng bổ sung Ảnh / Video</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
