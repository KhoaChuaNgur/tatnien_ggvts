# PROJECT BLUEPRINT: GOGI HOUSE VÕ THỊ SÁU - YEAR END PARTY INTERACTIVE STAGE

## 1. Bối cảnh & Mục tiêu
- **Sự kiện:** Tiệc Tất Niên (Year End Party) nội bộ nhà hàng **GoGi House Võ Thị Sáu**.
- **Quy mô:** ~40 nhân viên nhà hàng + ~10-15 khách mời (tổng ~45-55 người).
- **Mục tiêu:** Xây dựng hệ thống web trình chiếu trực tiếp trên màn hình lớn (máy chiếu/TV sân khấu) đồng bộ thời gian thực (Realtime) với điện thoại cá nhân của người tham gia thông qua mã QR.

## 2. Hai luồng trải nghiệm chính

### Luồng A: Mobile Check-in (Trên điện thoại người tham gia)
1. Quét mã QR hiển thị trên màn hình chiếu để mở trang điểm danh.
2. **Upload Avatar ảnh thật:** Người dùng chọn ảnh từ thư viện điện thoại (hoặc chụp selfie). Hệ thống tự động crop vuông 1:1 và thu nhỏ thành avatar sắc nét.
3. **Nhập Tên hiển thị:** Nhập tên/biệt danh của bản thân.
4. **Chống điểm danh trùng lặp (Anti-spam 1 người / 1 lượt):** Khóa trình duyệt bằng `localStorage` + `Device Fingerprint` và kiểm tra trùng lặp trên database để mỗi người chỉ được điểm danh duy nhất 1 lần.

### Luồng B: Màn hình Trình chiếu Sân khấu (4 Scene chuyển cảnh mượt mà)
- **Scene 1: Màn hình Chào mừng & Điểm danh Trực tuyến (Live Check-in)**
  - **Trung tâm:** Logo **GoGi House** kích thước lớn (tự động nạp từ `/public/assets/logo-gogi.png`). Ngay khi có người điểm danh thành công, cụm `Avatar + Tên` tự động bay vào và hiện dần bên trong khu vực logo trung tâm.
  - **Quản lý danh sách:** Hiển thị bộ đếm tổng số người đã đăng ký thành công kèm nút **Dropdown sổ xuống** để xem danh sách chi tiết từng người (`Avatar + Tên`).
  - **Thông báo chúc mừng dạng Carousel Queue:** Khi có người check-in thành công, hiển thị thẻ thông báo chúc mừng đẹp mắt. Bắt buộc dùng cơ chế **hàng đợi (Queue) chạy dạng Slider/Carousel** tuần tự để khi 15-20 người quét cùng lúc không bị giật lag, đè popup hay trôi mất tên.
- **Scene 2: Vinh danh & Khoảnh khắc (Placeholder)**
  - Tạo sẵn khung giao diện và chuyển cảnh (Scene 2) ở trạng thái chờ (Coming Soon / Ready for Content) để chủ dự án tự bổ sung hình ảnh/video kỷ niệm sau.
- **Scene 3: Vũ trụ Lời chúc Năm mới & Countdown (New Year Wish Galaxy)**
  - **Vũ trụ lời chúc:** Đọc dữ liệu từ `/public/data/wishes.json`, tự động nhân đôi mảng dữ liệu để tạo mật độ dày vừa phải, các thẻ lời chúc chuyển động xoay quỹ đạo 2.5D/3D quanh tâm màn hình.
  - **Countdown trung tâm:** Đồng hồ đếm ngược đặt ngay chính giữa vũ trụ lời chúc. **Chỉ bắt đầu đếm ngược khi người điều khiển nhấn nút "Bắt đầu" (Start)**.
- **Scene 4: Quay thưởng May mắn dạng Scrollable List (Lucky Draw Reel)**
  - Lấy toàn bộ dữ liệu `Avatar + Tên` từ danh sách điểm danh Scene 1.
  - **Hiển thị dạng Scrollable List (Dải cuộn tự động):** Dải danh sách chạy mượt mà qua khung tiêu điểm (Spotlight Zone) ở chính giữa màn hình. Thẻ nằm ở tâm tự động phóng to, phát sáng viền; các thẻ ở rìa thu nhỏ và mờ dần.
  - **Vinh danh trực diện:** Khi dải cuộn dừng lại, chính thẻ `Avatar + Tên` dừng ngay tâm màn hình sẽ là người trúng giải kèm **hiệu ứng pháo hoa giấy (Confetti)** rơi từ trên xuống. **Không bật thêm hộp thoại popup đè lên giao diện.**
  - **Công tắc loại tạm thời (Non-destructive Elimination):** Tùy chọn ẩn tạm thời người đã trúng giải khỏi dải cuộn ở lượt quay kế tiếp. **Tuyệt đối không xóa dữ liệu điểm danh gốc** của người đó ở Scene 1.
  - **Nút Reset vòng quay:** Đưa toàn bộ người đã bị loại tạm thời quay trở lại dải cuộn (có hộp thoại xác nhận tránh bấm nhầm).

## 3. Out of Scope (Nghiêm cấm làm thừa)
- Không làm hệ thống đăng nhập phức tạp bằng email/mật khẩu cho nhân viên.
- Không làm trang quản trị Admin rườm rà nhiều trang; chỉ dùng một thanh điều khiển gọn nhẹ (Control Dock) ẩn/hiện được hoặc phím tắt (`1`, `2`, `3`, `4`, `Space`) ngay trên màn hình trình chiếu.
- Không dùng bánh xe quay hình tròn truyền thống ở Scene 4 (bắt buộc dùng Scrollable List).