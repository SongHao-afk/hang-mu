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

WASD / phím mũi tên để đi · Shift chạy · Space nhảy · kéo chuột xoay camera · lăn chuột zoom ·
E (khi đứng gần) hoặc click vào khung để xem to · Esc để đóng · M tắt/bật nhạc.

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
| `src/player.js`, `src/controls.js` | Di chuyển, va chạm, camera góc nhìn thứ ba |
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
