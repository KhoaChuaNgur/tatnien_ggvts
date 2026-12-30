"use client";

import React, { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { motion } from "framer-motion";
import { Camera, CheckCircle2, Loader2, MonitorUp, Sparkles, UserCheck } from "lucide-react";
import { EmberBackground } from "@/components/stage/EmberBackground";
import { SmartGoGiLogo } from "@/components/stage/SmartGoGiLogo";
import {
  getOrCreateDeviceFingerprint,
  getStoredCheckinRecord,
  saveStoredCheckinRecord,
} from "@/lib/fingerprint";
import { processAvatarToWebP, type ProcessedAvatar } from "@/lib/image-processor";
import {
  findParticipantByFingerprint,
  registerParticipant,
} from "@/lib/participants-store";
import type { Participant } from "@/types/participant";

export default function MobileCheckinPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const submitBtnRef = useRef<HTMLButtonElement | null>(null);

  const [fingerprint, setFingerprint] = useState<string>("");
  const [checkedInParticipant, setCheckedInParticipant] =
    useState<Participant | null>(null);
  const [isCheckingLock, setIsCheckingLock] = useState(true);

  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState<ProcessedAvatar | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function verifyLock() {
      const fp = getOrCreateDeviceFingerprint();
      if (!active) return;
      setFingerprint(fp);

      const localRecord = getStoredCheckinRecord();
      if (localRecord && localRecord.device_fingerprint === fp) {
        setCheckedInParticipant(localRecord);
        setIsCheckingLock(false);
        return;
      }

      const existing = await findParticipantByFingerprint(fp);
      if (!active) return;

      if (existing) {
        saveStoredCheckinRecord(existing);
        setCheckedInParticipant(existing);
      }
      setIsCheckingLock(false);
    }

    void verifyLock();
    return () => {
      active = false;
    };
  }, []);

  // Keep the CTA reachable above virtual keyboards (~300px) when typing on mobile
  useEffect(() => {
    if (!isInputFocused) return;
    const timer = window.setTimeout(() => {
      submitBtnRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [isInputFocused]);

  const handleOpenPicker = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setErrorMessage(null);
    setIsProcessingImage(true);
    try {
      const processed = await processAvatarToWebP(file);
      setAvatar(processed);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Không thể xử lý ảnh. Vui lòng thử lại.";
      setErrorMessage(message);
    } finally {
      setIsProcessingImage(false);
    }
  };

  const triggerSuccessFeedback = () => {
    try {
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate([40, 30, 80]);
      }
      confetti({
        particleCount: 65,
        spread: 75,
        origin: { x: 0.5, y: 0.55 },
        colors: ["#E62E2D", "#F97316", "#F5C451", "#FAFAFA"],
      });
    } catch {
      // Ignore haptic/confetti unavailability
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!avatar) {
      setErrorMessage("Vui lòng chọn hoặc chụp ảnh đại diện của bạn.");
      return;
    }

    const trimmedName = name.trim().slice(0, 25);
    if (trimmedName.length < 2) {
      setErrorMessage("Vui lòng nhập Tên hiển thị (từ 2 ký tự trở lên).");
      return;
    }

    setIsSubmitting(true);
    try {
      const fp = fingerprint || getOrCreateDeviceFingerprint();
      const { participant, alreadyRegistered } = await registerParticipant({
        name: trimmedName,
        avatar_url: avatar.dataUrl,
        device_fingerprint: fp,
      });

      saveStoredCheckinRecord(participant);
      setCheckedInParticipant(participant);
      setIsInputFocused(false);
      if (!alreadyRegistered) {
        triggerSuccessFeedback();
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Đã xảy ra lỗi khi gửi điểm danh. Vui lòng thử lại.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const trimmedNameLength = name.trim().length;
  const canSubmit =
    Boolean(avatar) && trimmedNameLength >= 2 && !isProcessingImage && !isSubmitting;

  const getCtaLabel = (): string => {
    if (isSubmitting) return "Đang xác nhận...";
    if (isProcessingImage) return "Đang tối ưu ảnh...";
    if (!avatar && trimmedNameLength < 2) return "Chọn ảnh & nhập tên để tiếp tục";
    if (!avatar) return "Vui lòng chọn ảnh đại diện ở trên";
    if (trimmedNameLength < 2) return "Nhập tên hiển thị (tối thiểu 2 ký tự)";
    return "Xác nhận tham gia";
  };

  return (
    <main className="relative min-h-[100dvh] w-full overflow-x-hidden bg-[#09090B] text-[#FAFAFA] flex flex-col">
      <EmberBackground />

      <div
        className={`relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col px-5 transition-all duration-200 ${
          isInputFocused ? "justify-start pb-4 pt-3" : "justify-between pb-10 pt-5"
        }`}
      >
        {/* Top Brand Header (compacts cleanly when virtual keyboard opens) */}
        <header className="flex flex-col items-center text-center transition-all duration-200">
          <SmartGoGiLogo
            className={`w-auto transition-all duration-200 ${
              isInputFocused ? "h-12 mb-1" : "h-24 mb-2"
            }`}
            tone="ivory"
          />
          {!isInputFocused && (
            <>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#F5C451]">
                GoGi House Võ Thị Sáu
              </p>
              <h1 className="mt-1 text-xl font-extrabold tracking-tight text-[#FAFAFA]">
                YEAR END PARTY • CHECK-IN
              </h1>
            </>
          )}
        </header>

        {/* Main Card Area */}
        <section
          className={`flex-1 flex justify-center ${
            isInputFocused ? "mt-2 items-start" : "my-3 items-center"
          }`}
        >
          {isCheckingLock ? (
            <div className="gogi-glass w-full rounded-3xl p-8 flex flex-col items-center justify-center gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-[#F5C451]" />
              <p className="text-sm text-[#A1A1AA]">
                Đang kiểm tra trạng thái điểm danh...
              </p>
            </div>
          ) : checkedInParticipant ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.38, ease: "easeOut" }}
              className="gogi-glass w-full rounded-3xl p-6 text-center shadow-[0_0_50px_rgba(230,46,45,0.22)] border-[#F5C451]/30"
            >
              <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full bg-[#E62E2D]/20 px-4 py-1.5 border border-[#E62E2D]/40 text-[#F5C451] text-xs font-bold uppercase tracking-wider">
                <CheckCircle2 className="h-4 w-4 text-[#F5C451]" />
                Đã khóa thiết bị (1 lượt)
              </div>

              <div className="relative mx-auto my-3 h-36 w-36 rounded-full p-1 bg-gradient-to-tr from-[#E62E2D] via-[#F97316] to-[#F5C451] shadow-[0_0_32px_rgba(245,196,81,0.35)]">
                <img
                  src={checkedInParticipant.avatar_url}
                  alt={checkedInParticipant.name}
                  className="h-full w-full rounded-full object-cover bg-[#18181C]"
                />
              </div>

              <h2 className="mt-4 text-2xl font-extrabold text-[#FAFAFA]">
                {checkedInParticipant.name}
              </h2>

              <p className="mt-2 inline-flex items-center justify-center gap-1.5 text-base font-bold text-[#F5C451]">
                <Sparkles className="h-4 w-4" />
                Điểm danh thành công!
              </p>

              <div className="mt-4 flex items-center justify-center gap-2.5 rounded-2xl border border-[#F5C451]/35 bg-[#F5C451]/10 px-4 py-3 text-sm font-bold text-[#FAFAFA]">
                <MonitorUp className="h-5 w-5 shrink-0 text-[#F5C451]" />
                <span>Hãy nhìn lên màn hình lớn để thấy bạn xuất hiện!</span>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-[#A1A1AA]">
                Chúc bạn một đêm tiệc tất niên GoGi House Võ Thị Sáu thật bùng
                nổ và rinh quà lớn!
              </p>
            </motion.div>
          ) : (
            <motion.form
              onSubmit={handleSubmit}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32 }}
              className={`gogi-glass w-full rounded-3xl flex flex-col shadow-[0_20px_60px_rgba(0,0,0,0.6)] transition-all duration-200 ${
                isInputFocused ? "p-4 gap-3" : "p-6 gap-4"
              }`}
            >
              {/* Hidden File Input (supports Camera + Gallery seamlessly on iOS/Android) */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
                aria-label="Chọn ảnh từ thư viện hoặc chụp ảnh"
              />

              {/* Step 1: Circular Avatar Picker & Preview */}
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={handleOpenPicker}
                  disabled={isProcessingImage || isSubmitting}
                  className={`group relative flex items-center justify-center rounded-full p-1 transition-all duration-200 active:scale-95 focus:outline-none ${
                    isInputFocused ? "h-24 w-24" : "h-36 w-36"
                  }`}
                  style={{
                    background: avatar
                      ? "linear-gradient(135deg, #E62E2D, #F97316, #F5C451)"
                      : "linear-gradient(135deg, rgba(255,255,255,0.22), rgba(245,196,81,0.35))",
                  }}
                >
                  <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-[#121216]">
                    {isProcessingImage ? (
                      <div className="flex flex-col items-center gap-1.5">
                        <Loader2 className="h-7 w-7 animate-spin text-[#F5C451]" />
                        <span className="text-xs text-[#A1A1AA]">Đang nén...</span>
                      </div>
                    ) : avatar ? (
                      <img
                        src={avatar.dataUrl}
                        alt="Avatar Preview"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 px-3 text-center">
                        <div className="rounded-full bg-[#E62E2D]/20 p-2.5 text-[#F5C451] group-hover:bg-[#E62E2D]/30 transition-colors">
                          <Camera className={isInputFocused ? "h-5 w-5" : "h-7 w-7"} />
                        </div>
                        {!isInputFocused && (
                          <span className="text-xs font-semibold text-[#FAFAFA]">
                            Chạm để chọn ảnh
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleOpenPicker}
                  disabled={isProcessingImage || isSubmitting}
                  className="mt-2.5 text-xs font-semibold text-[#F5C451] underline underline-offset-4 hover:text-[#FAFAFA]"
                >
                  {avatar
                    ? "Đổi ảnh khác (Thư viện / Camera)"
                    : "Mở Thư viện ảnh hoặc Camera"}
                </button>

                {/* Reserved single-line constant-height status slot (0px layout jump on upload) */}
                <p className="mt-1 h-[18px] leading-[18px] whitespace-nowrap text-[11px] text-[#A1A1AA]">
                  {avatar
                    ? `Chuẩn sân khấu ${avatar.width}×${avatar.height}px • ${(
                        avatar.byteSize / 1024
                      ).toFixed(1)} KB`
                    : "Chuẩn 400×400px • Tự động cắt vuông 1:1"}
                </p>
              </div>

              {/* Step 2: Display Name Input (max 25 chars) */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="participant-name"
                    className="text-xs font-bold uppercase tracking-wider text-[#A1A1AA]"
                  >
                    Tên / biệt danh trên sân khấu
                  </label>
                  <span className="text-[11px] font-semibold tabular-nums text-[#A1A1AA]/80">
                    {name.length}/25
                  </span>
                </div>
                <input
                  id="participant-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value.slice(0, 25))}
                  onFocus={() => setIsInputFocused(true)}
                  onBlur={() => setIsInputFocused(false)}
                  maxLength={25}
                  autoComplete="name"
                  enterKeyHint="go"
                  placeholder="VD: Minh Thư - Bếp Nóng"
                  disabled={isSubmitting}
                  className="h-13 w-full rounded-2xl border border-white/15 bg-[#09090B]/80 px-4 text-base font-semibold text-[#FAFAFA] placeholder:text-[#A1A1AA]/50 focus:border-[#F5C451] focus:outline-none focus:ring-2 focus:ring-[#F5C451]/25"
                />
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-2xl border border-[#E62E2D]/50 bg-[#E62E2D]/15 px-4 py-2.5 text-xs font-medium text-[#FAFAFA]"
                >
                  {errorMessage}
                </div>
              )}

              {/* Step 3: One-Hand Thumb Reachable CTA */}
              <button
                ref={submitBtnRef}
                type="submit"
                disabled={!canSubmit}
                className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl font-extrabold text-base text-white shadow-[0_8px_28px_rgba(230,46,45,0.45)] transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none"
                style={{
                  background: canSubmit
                    ? "linear-gradient(135deg, #E62E2D 0%, #F97316 100%)"
                    : "linear-gradient(135deg, rgba(230,46,45,0.45) 0%, rgba(249,115,22,0.35) 100%)",
                }}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    {getCtaLabel()}
                  </>
                ) : (
                  <>
                    <UserCheck className="h-5 w-5" />
                    {getCtaLabel()}
                  </>
                )}
              </button>
            </motion.form>
          )}
        </section>

        {!isInputFocused && (
          <footer className="text-center text-[11px] text-[#A1A1AA]/80 px-4">
            Mỗi thiết bị chỉ điểm danh 1 lần để đảm bảo công bằng vòng quay may
            mắn.
          </footer>
        )}
      </div>
    </main>
  );
}
