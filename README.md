# Hang MU 🔥

Hang động 3D theo chủ đề Manchester United: cột lửa ở giữa, ảnh/video treo quanh vách,
người chơi tạo nhân vật khối vuông rồi đi dạo trong hang.

## Chạy

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # bản build tĩnh trong dist/
```

## Điều khiển

**Máy tính:** WASD / phím mũi tên để đi · Shift chạy · Space nhảy · kéo chuột xoay camera · lăn chuột zoom ·
E (khi đứng gần) hoặc click vào khung để xem to · Esc để đóng · Enter chat · M tắt/bật nhạc.

**Điện thoại / máy tính bảng** (dựng đứng hay xoay ngang đều được):
chạm nửa trái màn hình là cần gạt hiện ra dưới ngón tay, kéo để đi, đẩy hết cỡ để chạy (núm chuyển vàng) ·
nút **Nhảy** góc phải · vuốt màn hình để xoay camera · chụm/banh 2 ngón để zoom · chạm vào khung để xem ·
💬 chat · nút ⛶ toàn màn hình (Android; iPhone không hỗ trợ).

**Ẩn thanh địa chỉ trên điện thoại:** bấm "Vào hang" là tự bật toàn màn hình (Android). Muốn mở như app
(cả Android lẫn iPhone): Android dùng nút **📲 Cài như app** trong màn tạo nhân vật hoặc menu ⋮ →
*Thêm vào màn hình chính*; iPhone bấm **Chia sẻ** → *Thêm vào MH chính*. Mở từ icon sẽ không còn thanh
trình duyệt (`public/manifest.webmanifest`, icon trong `public/icons/`).

## Nhiều người chơi (multiplayer)

Mọi người vào web chung một hang: thấy nhân vật của nhau đi lại, nhảy, chat (bong bóng trên đầu 10 giây),
có thông báo ai vào/rời hang và bộ đếm 👥 số người.

Chạy bằng **Supabase Realtime** (gói miễn phí, không cần viết server, không cần tạo bảng):

1. Tạo project trên [supabase.com](https://supabase.com) (đăng nhập bằng GitHub, region Singapore).
2. Lấy **Project URL** và **publishable key** (hoặc anon key) ở *Project Settings → API Keys*.
3. Điền vào `src/config.js` (hoặc đặt biến môi trường `VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY` khi build).
   Đây là khoá công khai, để trong mã được. **Không bao giờ** dùng secret key / service_role.

Chưa điền thì game chạy một mình như cũ. Thử nhiều người không cần Supabase: mở 2 tab với
`http://localhost:5173/?net=local` (đi qua BroadcastChannel của trình duyệt). `?net=off` để tắt hẳn.

Cách tiết kiệm hạn mức miễn phí (~100 tin/giây, 2 triệu tin/tháng, 200 kết nối, mỗi người nhận tính 1 tin):
chỉ gửi vị trí khi đang di chuyển; tần suất tự giảm khi đông người (8 lần/giây khi 2–3 người, ~1,5 lần/giây
khi 8 người); bên nhận nội suy nên vẫn mượt. Project miễn phí bị Supabase tạm dừng nếu bỏ không quá 1 tuần
— khi đó game tự quay về chơi một mình, vào dashboard bấm *Restore* là chạy lại.

## Ảnh, video, nhạc nền

- 10 ảnh + 3 video lấy từ Wikimedia Commons (giấy phép tự do, ghi nguồn trong `public/media/README.md`
  và hiện dưới mỗi ảnh khi xem phóng to).
- Nhạc nền `public/assets/mandan.mp3` tự phát khi vào hang; nút 🔊 hoặc phím **M** để tắt/bật.
- Thêm/đổi: chép file vào `public/media/` và khai báo trong `public/media/media.json`.

## Cấu trúc

| File | Việc |
|---|---|
| `src/main.js` | Ghép mọi thứ, vòng lặp game, camera, khung xem phóng to |
| `src/cave.js` | Vách + vòm đá, nền, thạch nhũ, vòng chữ quanh cột lửa |
| `src/fire.js` | Cột lửa (shader), tàn lửa, ánh sáng, đuốc |
| `src/gallery.js` | Đọc `media.json`, treo khung ảnh/video, poster thay thế |
| `src/character.js` | Model nhân vật khối vuông + animation đi |
| `src/characterConfig.js` | Các lựa chọn (bộ áo, da, tóc...) và hàm làm sạch dữ liệu |
| `src/ui.js` | Form tạo nhân vật |
| `src/player.js`, `src/controls.js` | Di chuyển, va chạm, camera góc nhìn thứ ba, chụm 2 ngón để zoom |
| `src/touch.js` | Cần gạt + nút nhảy trên màn cảm ứng |
| `src/multiplayer.js` | Người chơi khác: hiện nhân vật, nội suy vị trí, chat, vào/ra |
| `src/net.js`, `src/config.js` | Kết nối Supabase Realtime (hoặc BroadcastChannel khi thử) |
| `src/chat.js` | Ô chat + lịch sử tin nhắn |
| `src/storage.js` | Lưu/đọc nhân vật (hiện là cookie) |

## Lưu dữ liệu

Hiện tại nhân vật được lưu trong cookie `hangmu_character` (JSON khoảng 300 byte, hạn 30 ngày,
`SameSite=Lax`). Không cần server, nhưng mỗi trình duyệt có một nhân vật riêng và xóa cookie là mất.

Khi cần DB thật, chỉ sửa `src/storage.js` cho 3 hàm gọi API; phần còn lại giữ nguyên. Gợi ý bảng:

```
users       (id, session_id, created_at)
characters  (id, user_id, name, number, skin, hair, hair_style, eyes,
             shirt, shorts, socks, trim, updated_at)
media       (id, type, url, title, caption, sort_order)
```

Lúc đó cookie chỉ giữ `session_id` (HttpOnly), còn file ảnh/video nên đặt ở storage riêng (S3, R2...).
