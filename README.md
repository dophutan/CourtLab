# CourtLab V3.1 — Badminton tactics board
Ứng dụng chiến thuật cầu lông đánh đôi chạy hoàn toàn trên trình duyệt, không cần backend.
Giữ nguyên sân đánh đôi và bốn chấm kéo thả, hỗ trợ chuột, cảm ứng và bàn phím.

## Quy trình
1. Đặt tên và phân loại chiến thuật. Kéo bốn người chơi để bố trí vị trí xuất phát. Bấm **+ Vị trí xuất phát**.
2. Bấm **+ Cú tiếp theo** để tạo một cú đánh từ bước đang chọn; kéo vị trí đến trạng thái cuối, chọn kỹ thuật, người đánh/người nhận, điểm chạm, điểm đến, quỹ đạo, thời lượng và ghi chú. Bấm **+ Lưu cú đánh**.
3. Chọn một bước để chỉnh sửa. **Cập nhật bước** chốt thay đổi; chuyển bước tự chốt chỉnh sửa hiện tại. Cú mới phải lưu hoặc hủy trước khi tua/chuyển bước. Nhân bản, xóa, chèn và kéo đổi thứ tự (bước xuất phát cố định), hoặc dùng nút trái/phải.
4. Phát, dừng, tua, chọn tốc độ, phát lặp. Khi đang ở giữa hai bước, chọn một bước cụ thể để chỉnh sửa.
5. Bản nháp được tự lưu trên trình duyệt. **Lưu** cập nhật chiến thuật đã mở hoặc tạo mới; **Lưu bản sao** tạo mục riêng. Thư viện cá nhân hỗ trợ tìm kiếm/lọc, mở, sao chép, xóa và tải JSON. Nhập JSON để chuyển thiết bị; xuất PNG để chia sẻ hình ảnh.
6. Toàn màn hình mở rộng sân và vẫn có các công cụ. Phím mũi tên di chuyển người chơi, Shift để di chuyển nhanh hơn; chọn công cụ vẽ rồi Tab đến sân, Space chọn hai điểm. Ctrl/Cmd+Z hoàn tác; Ctrl/Cmd+Shift+Z làm lại.

Bản lưu V1/V2 được sao chép sang thư viện V3 khi mở lần đầu, không xóa bản gốc. Dữ liệu không được đồng bộ cloud; sao lưu JSON định kỳ. Chế độ 3D dùng phối cảnh camera và hình người đơn giản, có góc xoay 360° và độ cao camera. Chuyển 2D/3D không thay đổi chiến thuật; kéo vị trí trên mặt sân, vẽ, phát/tua và xuất PNG theo góc hiện tại. Độ cao cầu là minh họa theo kỹ thuật, không phải mô phỏng vật lý chính xác. Khi chọn điểm chạm theo người đánh, quỹ đạo xuất phát tại vị trí của người đó ở bước trước; chọn quả cầu để giữ liên tục theo tọa độ cầu.

## Source
- model.js: chuẩn hóa dữ liệu, timeline và đường cầu.
- court.js: canvas 2D.
- court3d.js: camera phối cảnh, hình học sân và độ cao đường cầu.
- samples.js: các tình huống mẫu.
- storage.js: kho bản nháp + thư viện cục bộ.
- app.js: tương tác và điều phối giao diện.
- tests.cjs: kiểm thử model bằng `node tests.cjs`.

## Hosting
Đưa các tệp trong thư mục này vào root repo. GitHub Pages: main / root. Không cần cài dependency.
