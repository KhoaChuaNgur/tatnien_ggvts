import type { Participant } from "@/types/participant";

export interface ProcessedAvatar {
  dataUrl: string;
  byteSize: number;
  width: number;
  height: number;
}

const TARGET_SIZE = 400;
const MAX_BYTES = 50 * 1024; // Strictly under 50KB

function estimateBase64Bytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return dataUrl.length;
  const base64 = dataUrl.slice(commaIdx + 1);
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

async function decodeImageSource(
  file: File
): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall back to HTMLImageElement below
    }
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Không thể đọc định dạng ảnh này. Vui lòng chọn ảnh khác."));
    };
    img.src = objectUrl;
  });
}

/**
 * Center-crops any portrait/landscape photo to 1:1, resizes to 400x400px,
 * and encodes as WebP (< 50KB) for crisp Retina rendering on stage.
 */
export async function processAvatarToWebP(
  file: File
): Promise<ProcessedAvatar> {
  // Some mobile in-app browsers (e.g. Zalo) leave file.type empty for camera photos
  if (file.type && !file.type.startsWith("image/")) {
    throw new Error("Vui lòng chọn tệp hình ảnh hợp lệ.");
  }

  const { source, width, height, cleanup } = await decodeImageSource(file);

  try {
    if (width <= 0 || height <= 0) {
      throw new Error("Ảnh không hợp lệ hoặc bị hỏng.");
    }

    const canvas = document.createElement("canvas");
    canvas.width = TARGET_SIZE;
    canvas.height = TARGET_SIZE;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Trình duyệt không hỗ trợ xử lý ảnh Canvas.");
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const side = Math.min(width, height);
    const sx = Math.floor((width - side) / 2);
    const sy = Math.floor((height - side) / 2);

    ctx.drawImage(source, sx, sy, side, side, 0, 0, TARGET_SIZE, TARGET_SIZE);

    let mimeType = "image/webp";
    let quality = 0.85;
    let dataUrl = canvas.toDataURL(mimeType, quality);

    // Older WebKit implementations may return image/png when WebP canvas encoding is unsupported
    if (!dataUrl.startsWith("data:image/webp")) {
      mimeType = "image/jpeg";
      quality = 0.82;
      dataUrl = canvas.toDataURL(mimeType, quality);
    }

    let byteSize = estimateBase64Bytes(dataUrl);
    while (byteSize >= MAX_BYTES && quality > 0.36) {
      quality = Number((quality - 0.08).toFixed(2));
      dataUrl = canvas.toDataURL(mimeType, quality);
      byteSize = estimateBase64Bytes(dataUrl);
    }

    return {
      dataUrl,
      byteSize,
      width: TARGET_SIZE,
      height: TARGET_SIZE,
    };
  } finally {
    cleanup();
  }
}

const DEMO_PALETTES: Array<[string, string, string]> = [
  ["#E62E2D", "#991B1B", "#FDE68A"],
  ["#F97316", "#C2410C", "#FEF3C7"],
  ["#D97706", "#78350F", "#FEF9C3"],
  ["#DC2626", "#7F1D1D", "#FAFAFA"],
  ["#EA580C", "#7C2D12", "#FDE047"],
  ["#B91C1C", "#450A0A", "#F5C451"],
  ["#E11D48", "#881337", "#FFE4E6"],
  ["#C026D3", "#701A75", "#FAE8FF"],
  ["#2563EB", "#1E3A8A", "#DBEAFE"],
  ["#059669", "#064E3B", "#D1FAE5"],
];

function extractInitials(name: string): string {
  const clean = name.replace(/\([^)]*\)/g, "").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "GG";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  const first = parts[0][0] ?? "";
  const last = parts[parts.length - 1][0] ?? "";
  return `${first}${last}`.toUpperCase();
}

/**
 * Generates a sharp 400x400px WebP avatar for demo guests so testing Scene 1 & Scene 4
 * exercises the exact same HiDPI image rendering pipeline.
 */
export function generateDemoAvatarWebP(name: string, index: number): string {
  const palette = DEMO_PALETTES[index % DEMO_PALETTES.length];
  const initials = extractInitials(name);

  if (typeof document === "undefined") {
    return "";
  }

  const canvas = document.createElement("canvas");
  canvas.width = TARGET_SIZE;
  canvas.height = TARGET_SIZE;
  const ctx = canvas.getContext("2d");

  if (!ctx) return "";

  const grad = ctx.createLinearGradient(0, 0, TARGET_SIZE, TARGET_SIZE);
  grad.addColorStop(0, palette[0]);
  grad.addColorStop(1, palette[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, TARGET_SIZE, TARGET_SIZE);

  // Subtle radial highlight
  const glow = ctx.createRadialGradient(
    TARGET_SIZE * 0.3,
    TARGET_SIZE * 0.25,
    12,
    TARGET_SIZE * 0.5,
    TARGET_SIZE * 0.5,
    TARGET_SIZE * 0.72
  );
  glow.addColorStop(0, "rgba(255, 255, 255, 0.26)");
  glow.addColorStop(1, "rgba(0, 0, 0, 0.18)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, TARGET_SIZE, TARGET_SIZE);

  // Inner metallic ring
  ctx.strokeStyle = "rgba(245, 196, 81, 0.55)";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(TARGET_SIZE / 2, TARGET_SIZE / 2, TARGET_SIZE / 2 - 18, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp Vietnamese initials
  ctx.fillStyle = palette[2];
  ctx.font = '800 144px "Be Vietnam Pro", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.fillText(initials, TARGET_SIZE / 2, TARGET_SIZE / 2 + 6);

  const webp = canvas.toDataURL("image/webp", 0.85);
  if (webp.startsWith("data:image/webp")) return webp;
  return canvas.toDataURL("image/jpeg", 0.82);
}

/**
 * Preloads and decodes all participant avatars into browser cache before Scene 4 spin.
 */
export async function preloadAvatarImages(
  participants: Participant[]
): Promise<void> {
  if (typeof window === "undefined") return;
  const uniqueUrls = Array.from(
    new Set(participants.map((p) => p.avatar_url).filter(Boolean))
  );

  await Promise.all(
    uniqueUrls.map(
      (src) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            if (typeof img.decode === "function") {
              img.decode().then(resolve).catch(resolve);
            } else {
              resolve();
            }
          };
          img.onerror = () => resolve();
          img.src = src;
        })
    )
  );
}
