# CourtLab V3.8.1 — Badminton tactics board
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

## V3.2 — hướng sân và ảnh người chơi
- Chọn **Ngang / Dọc** ở chế độ 2D; tọa độ, đường vẽ, timeline, quỹ đạo và phím mũi tên được chuyển theo hướng hiển thị. 3D vẫn độc lập, trở về 2D giữ hướng đã chọn.
- Đổi tên (tối đa 24 ký tự) và tải ảnh từng người chơi ở khung Người chơi. Ảnh JPG/PNG/WebP tối đa 8 MB, được cắt vuông và thu nhỏ thành JPEG 160×160, không gửi lên máy chủ. Ảnh và tên dùng chung suốt một chiến thuật; có thể đổi/xóa ảnh, hoàn tác, lưu, tải lại và xuất JSON.
- PNG xuất theo hướng/góc nhìn đang dùng, có tên và ảnh người chơi. JSON chứa ảnh đại diện: chỉ chia sẻ nếu có quyền chia sẻ ảnh.

## V3.3 — Soft Clay 3D
- Nhân vật clay hình khối bo tròn, tô bóng theo phép chiếu camera, áo thể thao theo bốn màu, vợt, giày, tóc và nét mặt.
- Mỗi người chọn mẫu nam/nữ độc lập với tên và ảnh; lựa chọn lưu cùng chiến thuật, tương thích bản lưu V3.2.
- Khi phát hoặc tua pha cầu, mô hình hướng theo hướng di chuyển, minh họa bước chạy, vung vợt, bật nhảy khi Smash của người đánh. Đây là hoạt ảnh minh họa chiến thuật, không phải motion capture hay mô phỏng vật lý.
- Các mô hình được dựng thủ tục trên canvas, không phụ thuộc thư viện 3D hay tải texture bên ngoài; chi tiết được tối giản để giữ khả năng thao tác.

## V3.4 — Soft Clay Studio
- Mesh 3D gốc có bề mặt cong, lưới tam giác, normal mượt và chiếu sáng WebGL; vợt có mặt dây, tóc vuốt mềm, áo thể thao có đường viền, mắt và giày. Có bộ dựng mesh CPU dùng z-buffer cho trình duyệt không hỗ trợ WebGL; Canvas V3.3 là chế độ tương thích cuối cùng.
- Khớp tay/chân giải động học ngược hai đoạn với độ dài cố định. Tư thế sẵn sàng, cú đánh và bước chân khác nhau theo 8 kỹ thuật; chuẩn bị, chạm cầu, theo đà và hồi vị. Đường cầu giữ tại điểm xuất phát trong lúc chuẩn bị nếu đã chọn người đánh. Khi điểm chạm là Người đánh, quỹ đạo 3D bắt đầu từ mặt vợt tại pose tiếp xúc; tọa độ 2D và các bước đã lưu không đổi.
- 3D → Xem cận cảnh: xoay, chọn người chơi/kỹ thuật, phát chậm và tua động tác; không sửa chiến thuật. Chuyển động là minh họa được tạo theo keyframe, không có dữ liệu motion capture hay mô phỏng tiếp xúc vật lý.
- clay-rig.js: mô hình khớp, pose và đồng bộ thời gian; clay-mesh.js: mesh WebGL, ánh sáng và góc cận cảnh.


## V3.5 — Soft Clay Blender GLB
- Mô hình nam/nữ gốc dựng bằng Blender: bề mặt bo mềm, tóc tạo hình, mắt, áo thể thao, giày có dây, bàn tay có ngón và vợt căng dây; màu áo theo từng người chơi.
- Hai mức chi tiết cho mỗi mẫu: Court (~10 nghìn đỉnh, ~825 KB) và Studio (~30 nghìn đỉnh, ~1,9 MB). Chỉ tải Court khi mở 3D; mở **Xem cận cảnh** mới tải Studio. Có xoay và thu phóng.
- Skeleton 16 khớp, skin weights, 10 clip keyframe (sẵn sàng, chạy và 8 kỹ thuật). Nội suy quaternion, phối hợp xoay hông, vai, cổ tay, bước chân và tiếp đất; đồng bộ theo pha cầu. Chuyển động nghệ thuật được tạo theo keyframe, không phải motion capture; không mô phỏng vật lý tiếp xúc chính xác.
- `clay-asset.js`: đọc GLB 2.0, nội suy pose, skinning và vật liệu; `clay-mesh.js`: chiếu và dựng lưới WebGL hoặc CPU, dùng mô hình thủ tục khi không tải được GLB.
- Tái tạo bộ asset gốc bằng Blender 4.3 và Node: `node generate-studio-poses.cjs`, sau đó `blender -b --python studio-build.py -- male court`, lặp lại với `male studio`, `female court`, `female studio`. Không cần Blender khi chạy website. Mô hình được tạo riêng cho CourtLab, không dùng asset bên thứ ba.
- Kiểm thử: `node tests.cjs`. Các chiến thuật, tên và ảnh trước đây vẫn dùng schema cũ.

## V3.6 — Motion Capture Studio
- Trong 3D, chọn **Motion Capture**, chọn kỹ thuật và tay cầm vợt, tải video MP4/WebM/MOV (trình duyệt phải hỗ trợ codec; 0,3–12 giây, tối đa 100 MB). Chỉ dùng video tự quay/có quyền sử dụng; tốt nhất quay một người toàn thân, không bị che và máy quay ổn định.
- Khi bấm Phân tích, trình duyệt tải MediaPipe Tasks Vision 0.10.21 và Pose Landmarker Full từ CDN (cần Internet). Nếu WebGL không khả dụng, dùng BlazePose Full với TensorFlow.js 4.22.0 / pose-detection 2.1.3, backend WASM hoặc CPU. Video đọc bằng Object URL tại thiết bị, không tải video lên máy chủ. Tối đa khoảng 20 khung hình lấy mẫu mỗi giây, 33 điểm WORLD 3D; kiểm tra đủ điểm, sửa khoảng mất khớp ngắn và lọc nhiễu.
- Retarget thân, tay, chân, đầu và bàn chân vào skeleton 16 khớp của GLB. Tỷ lệ nhân vật giữ nguyên; tay trái được đảo sang tay phải vì model gốc cầm vợt tay phải. Góc nhìn gốc được căn theo vai/hông đầu clip; điểm chạm cầu do người dùng đánh dấu.
- Xem song song video/nhân vật, xoay model, tua và phát. Lưu tối đa một clip mỗi kỹ thuật vào localStorage (chỉ landmark, không lưu video); đánh dấu dùng trên sân để thay clip mặc định, bỏ đánh dấu và lưu để tắt. Clip áp dụng cho kỹ thuật tương ứng trong tất cả chiến thuật trên trình duyệt, không đi kèm JSON chiến thuật. Xuất/nhập riêng pose JSON để sao lưu. Không lưu/chia sẻ video hay landmark vào repo.
- Độ sâu và góc khớp là ước lượng monocular; không đo chính xác bước di chuyển tuyệt đối, bật nhảy, tiếp xúc cầu, vợt hay cổ tay xoay nhanh. Giữ toạ độ tactical và đích cầu. Ở đầu/cuối clip trên sân, pha trộn animation mặc định để hồi vị. Chưa có dữ liệu vận động viên mặc định; người dùng tải video của mình.
- Tài liệu MediaPipe: https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker
- `clay-capture.js`: chuẩn hóa landmark, dẫn xuất skeleton và nội suy; `capture-studio.js`: chọn video, phân tích, xem/tua, quản lý clip. `node tests.cjs`: 32 kiểm thử, gồm fixture pose tổng hợp kiểm tra toán học, không phải motion capture vận động viên.

## V3.7 — Quick Rally Builder

- Quick mode (default): add starting positions, choose a shot in Favorites, Recent or one of 4 technique groups; previous receiver becomes next striker, with suggested opponent, landing and duration. Tap court or drag shuttle; Ctrl+Enter (or Enter outside editing controls) saves the shot. Pro mode keeps full manual controls. Favorites (up to 8) and recent techniques are saved locally.
- 22 techniques share one catalogue (`shots.js`) across 2D flight, 3D animation, timeline, preview and Motion Capture Studio. Original eight GLB technique clips remain; 14 new techniques and the backhand variants use authored joint targets and runtime retargeting to the original rig. Motion is illustrative, not measured athlete motion, and an enabled user clip overrides the illustrative stroke for that technique.
- Existing V3 JSON, saved tactics, names, portraits and court orientation remain compatible. Each step stores optional `stroke` (forehand by default). No server is required for the builder. Motion Capture video analysis still needs access to its external pose runtime/model and a suitable user video.
- Run `node tests.cjs` for model, asset, shot, and capture validation tests.

## V3.8 — Mobile Tactical Workspace

Quick mode opens a real modal: a bottom sheet on narrow screens, a side-aligned popup on tablets and a centered dialog on desktop. Select a shot, optionally choose direction/stroke or smart target, then Save & next (opens a **selection-only** popup, no unfinished extra step) or Save & close. Choose "Chỉnh trên sân" to keep the draft and place the shuttle/players; use the bottom action bar to save. Pro mode remains manual. Existing V3 data format is unchanged.

- Portrait court default on first mobile portrait visit; an existing orientation preference is preserved. Touch: tap a marker then tap the court, drag a player, two-finger zoom, drag empty court to pan when zoomed, rotate 3D by touch, use zoom buttons as an accessible alternative.
- Coverage grid uses nearest teammate in court-distance metres, orange indicates a point farther than illustrative 2.35m. Smart Target scores candidates on the opposite side by distance from opponents and preferred technique depth. These are heuristic visual aids, not measured coverage or automatic strategy.
- Ghost Position shows previous saved coordinates; Storyboard displays frames; long-press a step for operations (button alternative). 3D Eco uses procedural characters, Balanced and Detail use lazy-loaded court GLBs at capped pixel density; close-up Studio still lazy loads detailed GLB.
- Web manifest and service worker cache the static builder shell, with GLB caching on demand. No video is uploaded; offline Motion Capture inference needs its external model/runtime and may be unavailable. Installation depends on browser support.
- `responsive-check.html` is a noindex developer QA harness with actual iframe viewports and a separate `?qa=1` storage namespace. The QA reset only clears that namespace. This is responsive layout simulation, not physical device/GPU testing.

## V3.8.1 — Always-visible shot actions

The shot dock stays fixed on desktop, tablet and mobile (including focused court mode), independent of scroll position. Start a new rally with **+ Thêm cú đánh**: it records the initial positions and opens the Quick picker, or starts the manual Pro editor. During an unsaved shot the same button becomes **Lưu cú & tiếp**. It is hidden behind the Quick dialog to avoid competing actions. Bottom scroll space preserves access to content and controls.
