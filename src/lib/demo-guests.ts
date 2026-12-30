import { generateDemoAvatarWebP } from "@/lib/image-processor";
import type { Participant } from "@/types/participant";

export const DEMO_FINGERPRINT_PREFIX = "demo-guest-";

const DEMO_GUEST_NAMES: string[] = [
  "Anh Tuấn (Quản Lý)",
  "Minh Thư (Thu Ngân)",
  "Quốc Bảo (Bếp Nóng)",
  "Ngọc Hân (Phục Vụ)",
  "Hoàng Nam (Bếp Nướng)",
  "Phương Thảo (Pha Chế)",
  "Gia Huy (Keeon)",
  "Khánh Linh (Phục Vụ)",
  "Đức Thịnh (Bếp Nóng)",
  "Thanh Trúc (Lễ Tân)",
  "Văn Khánh (Ca Tối)",
  "Thùy Dương (Thu Ngân)",
  "Nhật Minh (Phục Vụ)",
  "Bảo Ngọc (Part-time)",
  "Trung Kiên (Bếp Lạnh)",
  "Hồng Nhung (Phục Vụ)",
  "Phúc Lâm (Pha Chế)",
  "Mỹ Duyên (Tạp Vụ)",
  "Hữu Phước (Bếp Nóng)",
  "Lan Anh (Lễ Tân)",
  "Tấn Phát (Keeon)",
  "Yến Nhi (Phục Vụ)",
  "Quang Vinh (Kho & Tiếp Phẩm)",
  "Hà My (Part-time)",
  "Thế Anh (Ca Tối)",
  "Kim Ngân (Thu Ngân)",
  "Thành Đạt (Bếp Nướng)",
  "Tú Anh (Phục Vụ)",
  "Mạnh Hùng (Giám Sát)",
  "Thảo Vy (Pha Chế)",
  "Chí Công (Bếp Nóng)",
  "Mai Phương (Phục Vụ)",
  "Đăng Khoa (Kỹ Thuật)",
  "Bích Ngọc (Part-time)",
  "Hoài Phong (Keeon)",
  "Thu Hiền (Tạp Vụ)",
  "Việt Hoàng (Bếp Nóng)",
  "Diễm My (Khách Mời)",
  "Thanh Tùng (Khách Mời)",
  "Kiều Trinh (Khách Mời)",
  "Xuân Bách (Khách Mời)",
  "Ánh Tuyết (Khách Mời)",
  "Hải Đăng (Khách Mời)",
  "Cẩm Tú (Khách Mời)",
  "Trọng Nghĩa (Khách Mời)",
];

function createDeterministicUuid(index: number): string {
  const suffix = (index + 1).toString(16).padStart(12, "0");
  return `00000000-0000-4000-8000-${suffix}`;
}

export function isDemoParticipant(participant: Participant): boolean {
  return participant.device_fingerprint.startsWith(DEMO_FINGERPRINT_PREFIX);
}

export function buildDemoParticipants(): Participant[] {
  const baseTime = Date.now();
  return DEMO_GUEST_NAMES.map((name, index) => ({
    id: createDeterministicUuid(index),
    name,
    avatar_url: generateDemoAvatarWebP(name, index),
    device_fingerprint: `${DEMO_FINGERPRINT_PREFIX}${String(index + 1).padStart(2, "0")}`,
    created_at: new Date(baseTime + index * 50).toISOString(),
  }));
}
