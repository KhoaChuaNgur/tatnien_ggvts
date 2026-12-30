# TECHNICAL SKILLS & ENGINEERING STANDARDS

## 1. Tech Stack & Database Schema (Supabase)
- **Framework:** Next.js (App Router), React, TypeScript, Tailwind CSS.
- **Animation:** Framer Motion kết hợp CSS GPU Hardware Acceleration (`transform: translate3d`, `will-change: transform`, `backface-visibility: hidden`).
- **Supabase Realtime & Schema:** Kết nối trực tiếp tới bảng `public.participants` đã bật Realtime với đúng 5 cột sau:
  - `id`: `uuid` (Primary Key)
  - `name`: `text` (Tên hiển thị người tham gia)
  - `avatar_url`: `text` (Chuỗi Base64 WebP `400x400px` đã nén < 50KB)
  - `device_fingerprint`: `text` (Unique - khóa chống điểm danh trùng lặp 1 người / 1 lượt)
  - `created_at`: `timestamptz`
- **Persistence Fallback:** Kết hợp lưu đồng bộ danh sách và trạng thái vòng quay vào `localStorage` để đảm bảo nếu bấm F5 hoặc rớt mạng chớp nhoáng trên sân khấu thì toàn bộ dữ liệu vẫn giữ nguyên.

## 2. Xử lý thông minh Logo GoGi House (`<SmartGoGiLogo />`)
- Nguồn ảnh: `/public/assets/logo-gogi.png` (ảnh gốc có nền trắng `#FFFFFF`, chữ/khung bát giác màu đen `#000000` và con dấu tròn tiếng Hàn màu đỏ `#E62E2D`).
- Component `<SmartGoGiLogo />` bắt buộc dùng HTML5 `<canvas>` xử lý pixel tự động khi nạp ảnh:
  1. Chuyển các pixel nền trắng (`R > 230, G > 230, B > 230`) thành trong suốt (`alpha = 0`).
  2. Giữ nguyên sắc đỏ nguyên bản của con dấu tròn tiếng Hàn (những pixel có kênh `R` vượt trội hẳn so với `G` và `B`).
  3. Chuyển các pixel nét đen/xám tối của chữ `"GOGI HOUSE"` và khung bát giác thành màu trắng sáng (`#FAFAFA`) hoặc vàng ánh kim (`#F5C451`) để nổi bật sắc nét trên nền tối Dark Luxury mà không bị đóng khung vuông trắng.
  4. Có SVG vector dự phòng nếu không tải được file ảnh.

## 3. Xử lý Ảnh Avatar Chống Vỡ Nét (HiDPI Client-Side Pipeline)
- Dùng HTML5 `<canvas>` trên điện thoại khách để:
  1. Tự động cắt lấy vùng vuông chính giữa (`center-crop 1:1`) từ ảnh dọc/ngang bất kỳ.
  2. Resize về kích thước chuẩn **`400x400px`** (đủ nét gấp đôi chuẩn Retina khi phóng to ở tâm Scrollable List trên màn chiếu Full HD/4K).
  3. Xuất định dạng `image/webp` (quality `0.85`) để dung lượng file dưới `50KB`.
- Preload toàn bộ `avatar_url` vào bộ nhớ đệm trình duyệt (`new Image()`) trước khi quay thưởng ở Scene 4 để dải cuộn chạy 60fps không bị nhấp nháy hay vỡ hạt.

## 4. Cơ chế Hàng đợi Thông báo (Carousel Queue System - Scene 1)
- Sử dụng cấu trúc **FIFO Queue (First-In, First-Out)** cho thông báo điểm danh mới.
- Khi nhiều người quét QR cùng lúc qua Supabase Realtime, đưa vào `notificationQueue` và hiển thị lần lượt dạng Slider/Carousel (mỗi thẻ hiển thị tối thiểu `2.5s`) để tránh giật lag hoặc chồng chéo popup.

## 5. Cơ chế Tự động Nạp Lời chúc & State Vòng quay An toàn
- **Lời chúc Scene 3:** Fetch trực tiếp từ `/public/data/wishes.json` (`cache: 'no-store'`) và nhân đôi mảng theo `duplicateFactor`.
- **Non-destructive Elimination (Scene 4):** Tách biệt `participants` (dữ liệu gốc từ Supabase, tuyệt đối không xóa) và `eliminatedIds: string[]` (lưu trong `localStorage`). Nút **Reset vòng quay** chỉ xóa mảng `eliminatedIds` về rỗng `[]`.