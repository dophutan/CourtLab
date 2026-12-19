# CourtLab — Badminton tactics board

Bảng chiến thuật cầu lông đánh đôi tương tác. Mở index.html trong trình duyệt, dùng VS Code Live Server hoặc GitHub Pages. Không cần cài đặt thư viện hay backend.

## Bảng chiến thuật
- Kéo thả 4 người chơi và quả cầu bằng chuột, cảm ứng hoặc phím mũi tên.
- Chọn hướng chạy, đường cầu, vẽ nét và hoàn tác.
- Sử dụng đội hình mẫu và vùng bao sân minh họa.

## Mô phỏng pha cầu (Rally)
1. Sắp xếp vị trí 4 người chơi và quả cầu rồi chọn **Thêm bước** để tạo bước xuất phát.
2. Kéo vị trí và quả cầu đến trạng thái tiếp theo, chọn kỹ thuật cú đánh từ bước trước, quỹ đạo, thời lượng và ghi chú. Chọn **Thêm bước**.
3. Chọn bước để xem; thay đổi và chọn **Cập nhật bước** để lưu chỉnh sửa; có thể xóa bước.
4. Phát, tạm dừng, tua thời gian, chuyển bước, đổi tốc độ hoặc phát lặp. Thư viện cung cấp 4 pha cầu mẫu có thể chỉnh sửa.
5. Lưu/mở dữ liệu trên thiết bị và xuất ảnh PNG. Dữ liệu lưu cục bộ, phiên bản cũ được đọc tương thích.

Đường cầu là quỹ đạo 2D minh họa; không phải mô hình vật lý cầu thực.

## GitHub Pages
Đưa index.html, style.css, app.js và README.md vào repository. Chọn Settings → Pages → Deploy from a branch, main, /(root).
