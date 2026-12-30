# DESIGN SYSTEM: GOGI HOUSE NIGHT GALA (DARK LUXURY & BBQ EMBER)

## 1. Cảm hứng & Phong cách tổng thể
- **Chủ đề:** *Korean BBQ Night Gala* – Sang trọng, ấm cúng, bùng nổ năng lượng tiệc cuối năm nhưng vẫn giữ nét tinh tế, hiện đại trên màn hình chiếu lớn.
- **Bố cục:** Dark-mode sâu thẳm kết hợp hiệu ứng kính mờ (Glassmorphism) và ánh sáng viền Neon ấm (Warm Amber/Crimson Glow) giúp chữ và ảnh Avatar của nhân viên nổi bật tuyệt đối từ khoảng cách xa trong khán phòng.

## 2. Bảng màu chuẩn (CSS Variables)
- **Nền chính (Deep Charcoal Black):** `#09090B` (Giúp màn chiếu không bị chói lóa, làm nổi bật màu sắc ảnh avatar).
- **Nền phụ / Thẻ kính (Obsidian Glass):** `rgba(24, 24, 28, 0.72)` kèm `backdrop-filter: blur(16px)` và viền `1px solid rgba(255, 255, 255, 0.1)`.
- **Màu chủ đạo 1 (GoGi Crimson Red):** `#E62E2D` (Dùng cho điểm nhấn thương hiệu, nút hành động chính, khung tiêu điểm quay thưởng).
- **Màu chủ đạo 2 (Ember Orange / Flame):** `#F97316` (Dùng cho dải chuyển sắc gradient lửa than hồng và hiệu ứng chuyển động).
- **Màu nhấn vinh danh (Champagne Gold):** `#F5C451` (Dùng cho số đếm Countdown, tên người trúng giải, viền hào quang tâm điểm).
- **Màu chữ chính:** `#FAFAFA` (Trắng ngà sắc nét).
- **Màu chữ phụ:** `#A1A1AA` (Xám bạc).

## 3. Quy tắc Typography & Khả năng đọc trên Sân khấu
- **Font chữ:** `Plus Jakarta Sans` hoặc `Be Vietnam Pro` (Hỗ trợ dấu tiếng Việt hoàn hảo, nét dày dặn, hiện đại).
- **Tỷ lệ chữ màn chiếu:** Không dùng chữ nhỏ hơn `16px` cho nội dung hiển thị cho khán giả. Tên người tham gia trong Scrollable List khi vào tâm điểm phải đạt kích thước lớn (`32px - 48px`, `font-weight: 800`) để ngồi cuối bàn tiệc vẫn đọc rõ.

## 4. Hiệu ứng đặc trưng từng Scene
- **Nền động toàn cục:** Các hạt đốm lửa (Ember Particles) bay nhẹ từ dưới lên với opacity thấp (`0.15 - 0.3`) tạo không khí ấm áp của bếp nướng GoGi mà không làm rối mắt.
- **Scene 4 Spotlight Mask:** Dải Scrollable List áp dụng mặt nạ mờ dần ở 2 đầu (`mask-image: linear-gradient(...)`), phần tử ở chính giữa có hào quang đỏ-vàng (`box-shadow: 0 0 40px rgba(230, 46, 45, 0.5), 0 0 15px rgba(245, 196, 81, 0.4)`).