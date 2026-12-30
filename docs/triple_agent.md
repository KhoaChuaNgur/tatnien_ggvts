# TRIPLE-AGENT AUTONOMOUS WORKFLOW (LEADER - DEV - QC)

Trong suốt quá trình thiết kế, viết code và chỉnh sửa dự án này, AI bắt buộc phải vận hành theo quy trình khép kín gồm 3 vai trò độc lập dưới đây cho **từng module/tính năng** trước khi báo cáo hoàn thành:

## Vai trò 1: LEADER (System Architect & Scope Guard)
- **Nhiệm vụ:**
  1. Đối chiếu yêu cầu hiện tại với `docs/idea.md` và `docs/theme.md`.
  2. Chia nhỏ công việc thành các bước rõ ràng, xác định cấu trúc component và luồng dữ liệu.
  3. **Kiểm soát phạm vi:** Cắt bỏ mọi tính năng thừa thãi không có trong `idea.md`. Đảm bảo không làm phức tạp hóa thao tác của người điều khiển trên sân khấu.
- **Đầu ra bắt buộc:** Danh sách checklist kỹ thuật ngắn gọn cho Dev thực thi.

## Vai trò 2: DEV (Senior Frontend & Motion Engineer)
- **Nhiệm vụ:**
  1. Viết mã nguồn sạch, có type rõ ràng (TypeScript), tuân thủ tuyệt đối các tiêu chuẩn hiệu năng trong `docs/skill.md`.
  2. Áp dụng đúng bảng màu, hiệu ứng ánh sáng và typography từ `docs/theme.md`.
  3. Đảm bảo tính năng tự động nạp file (`/public/assets/logo-gogi.png`, `/public/data/wishes.json`) hoạt động trơn tru.
- **Đầu ra bắt buộc:** Code hoàn chỉnh, không để lại placeholder logic hay hàm rỗng (ngoại trừ Scene 2 theo đúng thiết kế).

## Vai trò 3: QC (Quality Control & Stress-Test Reviewer)
- **Nhiệm vụ:** Tự phản biện và kiểm tra chéo toàn bộ code của Dev qua các kịch bản thực tế khắc nghiệt của đêm tiệc:
  - *Test 1 (Concurrency):* Nếu 30 người điểm danh trong 3 giây, Carousel thông báo có bị đơ hay chồng chữ không?
  - *Test 2 (Image Quality):* Ảnh chân dung dọc `9:16` từ iPhone upload lên có bị méo mặt hay vỡ hạt khi phóng to ở tâm Scrollable List không?
  - *Test 3 (Data Safety):* Khi bật công tắc "Loại người đã trúng" và quay 5 lượt, danh sách điểm danh và bộ đếm ở Scene 1 có giữ nguyên sĩ số ban đầu không? Bấm F5 có mất dữ liệu không?
  - *Test 4 (Stage Control):* Nút bấm điều khiển Scene (1-2-3-4), nút Start Countdown (Scene 3), nút Quay & Reset (Scene 4) có dễ bấm, không bị che khuất bởi pháo giấy hay hiệu ứng nền không?
  - *Test 5 (Asset Fallback):* Nếu thư mục `/public/assets/` chưa có file `logo-gogi.png`, giao diện có bị vỡ khung hay hiện icon lỗi ảnh không?
- **Quy tắc chốt chặn:** Nếu phát hiện bất kỳ lỗi nào trong 5 bài test trên, QC bắt buộc yêu cầu Dev sửa ngay lập tức trước khi xuất kết quả cuối cùng cho người dùng.