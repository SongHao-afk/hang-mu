# Ảnh & video trong hang

1. Chép file vào thư mục này (`public/media/`).
2. Sửa `media.json`: mỗi mục là một khung trên vách hang.

```json
{ "type": "image", "src": "media/ten-file.jpg", "title": "Tiêu đề", "caption": "Chú thích" }
{ "type": "video", "src": "media/ten-file.mp4", "title": "Tiêu đề", "caption": "Chú thích" }
```

- Ảnh: jpg, png, webp. Video: mp4 (H.264) hoặc webm. Link YouTube không dùng được, cần file video.
- Tối đa 16 khung. Khung nào chưa có file sẽ hiện poster đỏ ghi tên file cần thêm.
- Video trên vách tự phát, không tiếng; bấm vào để xem có tiếng.
