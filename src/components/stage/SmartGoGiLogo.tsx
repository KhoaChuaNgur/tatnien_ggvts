"use client";

import React, { useEffect, useState } from "react";

interface SmartGoGiLogoProps {
  src?: string;
  tone?: "ivory" | "gold";
  className?: string;
  alt?: string;
}

const TARGET_COLORS = {
  ivory: { r: 250, g: 250, b: 250 },
  gold: { r: 245, g: 196, b: 81 },
} as const;

function processLogoImageToDataUrl(
  img: HTMLImageElement,
  tone: "ivory" | "gold"
): string | null {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) return null;

  // Cap processing resolution to keep BFS flood-fill sub-15ms
  const maxDim = 800;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const workCanvas = document.createElement("canvas");
  workCanvas.width = w;
  workCanvas.height = h;
  const workCtx = workCanvas.getContext("2d", { willReadFrequently: true });
  if (!workCtx) return null;

  workCtx.drawImage(img, 0, 0, w, h);
  const imageData = workCtx.getImageData(0, 0, w, h);
  const data = imageData.data;
  const total = w * h;

  const isRedPixel = (idx: number): boolean => {
    const off = idx * 4;
    const r = data[off];
    const g = data[off + 1];
    const b = data[off + 2];
    const a = data[off + 3];
    return a > 40 && r >= 120 && r - Math.max(g, b) >= 40;
  };

  // Flood-fill from image edges over non-red pixels so white Korean text
  // trapped inside the red seal stays crisp white instead of turning transparent.
  const outsideRed = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (idx: number) => {
    if (outsideRed[idx] === 0 && !isRedPixel(idx)) {
      outsideRed[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x += 1) {
    tryEnqueue(x);
    tryEnqueue((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y += 1) {
    tryEnqueue(y * w);
    tryEnqueue(y * w + (w - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;

    if (x > 0) tryEnqueue(idx - 1);
    if (x < w - 1) tryEnqueue(idx + 1);
    if (y > 0) tryEnqueue(idx - w);
    if (y < h - 1) tryEnqueue(idx + w);
  }

  const ink = TARGET_COLORS[tone];
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let idx = 0; idx < total; idx += 1) {
    const off = idx * 4;
    const r = data[off];
    const g = data[off + 1];
    const b = data[off + 2];
    const origA = data[off + 3];

    if (origA < 15) {
      data[off + 3] = 0;
      continue;
    }

    const maxGB = Math.max(g, b);
    const redness = r - maxGB;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    if (redness >= 40 && r >= 120) {
      // Preserve authentic crimson Korean seal (#E62E2D family)
      data[off] = Math.min(255, Math.max(215, r));
      data[off + 1] = Math.min(68, g);
      data[off + 2] = Math.min(68, b);
      data[off + 3] = origA;
    } else if (outsideRed[idx] === 0) {
      // Inside the red seal: crisp white Korean characters + smooth red/white AA
      const t = Math.min(1, Math.max(0, redness / 40));
      data[off] = Math.round(250 * (1 - t) + 230 * t);
      data[off + 1] = Math.round(250 * (1 - t) + 46 * t);
      data[off + 2] = Math.round(250 * (1 - t) + 45 * t);
      data[off + 3] = origA;
    } else if (redness >= 14 && lum >= 140) {
      // Outer anti-aliased fringe of the red seal -> smooth red alpha fade
      const fringeAlpha = Math.round(
        origA * Math.min(1, (redness - 10) / 30)
      );
      data[off] = 230;
      data[off + 1] = 46;
      data[off + 2] = 45;
      data[off + 3] = fringeAlpha;
    } else if (r > 230 && g > 230 && b > 230) {
      // Remove white background pixels cleanly
      data[off + 3] = 0;
    } else if (lum >= 230) {
      data[off + 3] = 0;
    } else {
      // Convert black/dark-gray emblem & GOGI HOUSE text to crisp ivory or gold
      const opacityFactor =
        lum <= 42 ? 1 : Math.max(0, Math.pow(1 - (lum - 42) / 188, 1.15));
      data[off] = ink.r;
      data[off + 1] = ink.g;
      data[off + 2] = ink.b;
      data[off + 3] = Math.round(origA * opacityFactor);
    }

    if (data[off + 3] > 12) {
      const x = idx % w;
      const y = (idx - x) / w;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  if (maxX < minX || maxY < minY) return null;

  workCtx.putImageData(imageData, 0, 0);

  // Tight-crop around visible artwork with small breathing margin
  const pad = 8;
  const cropX = Math.max(0, minX - pad);
  const cropY = Math.max(0, minY - pad);
  const cropW = Math.min(w - cropX, maxX - minX + 1 + pad * 2);
  const cropH = Math.min(h - cropY, maxY - minY + 1 + pad * 2);

  const outCanvas = document.createElement("canvas");
  outCanvas.width = cropW;
  outCanvas.height = cropH;
  const outCtx = outCanvas.getContext("2d");
  if (!outCtx) return null;

  outCtx.drawImage(workCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
  return outCanvas.toDataURL("image/png");
}

function FallbackGoGiVector({
  tone,
  className,
}: {
  tone: "ivory" | "gold";
  className?: string;
}) {
  const strokeColor = tone === "gold" ? "#F5C451" : "#FAFAFA";
  return (
    <svg
      viewBox="0 0 320 300"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="GoGi House Võ Thị Sáu Logo"
    >
      {/* Outer Octagon Frame */}
      <polygon
        points="114,16 206,16 264,74 264,146 206,204 114,204 56,146 56,74"
        stroke={strokeColor}
        strokeWidth="7"
        strokeLinejoin="round"
      />
      {/* Inner Filled Octagon */}
      <polygon
        points="119,28 201,28 252,79 252,141 201,192 119,192 68,141 68,79"
        fill={strokeColor}
      />
      {/* Stylized Bull/Cow Outline Cutout */}
      <path
        d="M126 60L138 90M194 60L182 90M108 86C116 112 130 120 140 120V148C140 160 150 168 160 168C170 168 180 160 180 148V120C190 120 204 112 212 86C198 84 186 90 176 92H144C134 90 122 84 108 86Z"
        stroke="#09090B"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* GOGI HOUSE Wordmark */}
      <text
        x="140"
        y="248"
        textAnchor="middle"
        fill={strokeColor}
        fontSize="44"
        fontWeight="800"
        letterSpacing="2"
      >
        GOGI
      </text>
      <circle cx="226" cy="232" r="22" fill="#E62E2D" />
      <text
        x="226"
        y="229"
        textAnchor="middle"
        fill="#FAFAFA"
        fontSize="10"
        fontWeight="700"
      >
        고기
      </text>
      <text
        x="226"
        y="241"
        textAnchor="middle"
        fill="#FAFAFA"
        fontSize="9"
        fontWeight="700"
      >
        하우스
      </text>
      <text
        x="160"
        y="290"
        textAnchor="middle"
        fill={strokeColor}
        fontSize="42"
        fontWeight="800"
        letterSpacing="3"
      >
        HOUSE
      </text>
    </svg>
  );
}

export function SmartGoGiLogo({
  src = "/assets/logo-gogi.png",
  tone = "ivory",
  className = "w-48 h-auto",
  alt = "GoGi House Logo",
}: SmartGoGiLogoProps) {
  const [processedUrl, setProcessedUrl] = useState<string | null>(null);
  const [useFallback, setUseFallback] = useState(false);

  useEffect(() => {
    let active = true;
    setProcessedUrl(null);
    setUseFallback(false);

    const img = new Image();
    img.crossOrigin = "anonymous";

    img.onload = () => {
      if (!active) return;
      try {
        const result = processLogoImageToDataUrl(img, tone);
        if (result && active) {
          setProcessedUrl(result);
        } else if (active) {
          setUseFallback(true);
        }
      } catch {
        if (active) setUseFallback(true);
      }
    };

    img.onerror = () => {
      if (active) setUseFallback(true);
    };

    img.src = src;

    return () => {
      active = false;
    };
  }, [src, tone]);

  if (useFallback) {
    return <FallbackGoGiVector tone={tone} className={className} />;
  }

  if (!processedUrl) {
    // Invisible placeholder keeping layout dimensions steady while canvas processes (<15ms)
    return (
      <div
        className={`flex items-center justify-center opacity-0 ${className}`}
        aria-hidden="true"
      />
    );
  }

  return (
    <img
      src={processedUrl}
      alt={alt}
      draggable={false}
      className={`select-none object-contain drop-shadow-[0_0_24px_rgba(245,196,81,0.22)] ${className}`}
    />
  );
}
