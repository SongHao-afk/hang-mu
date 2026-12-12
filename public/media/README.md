# Ảnh, video và nhạc trong hang

## Thêm / đổi ảnh, video

1. Chép file vào thư mục này (`public/media/`).
2. Sửa `media.json`: mỗi mục là một khung trên vách hang (tối đa 16).

```json
{
  "type": "image",
  "src": "media/ten-file.jpg",
  "title": "Tiêu đề",
  "caption": "Chú thích",
  "credit": { "author": "Tác giả", "license": "CC BY 2.0", "url": "https://..." }
}
```

- Ảnh: jpg, png, webp. Video: webm hoặc mp4 (H.264). Link YouTube không dùng được, cần file video.
- `credit` không bắt buộc; có thì hiện dưới ảnh khi xem phóng to.
- Khung nào chưa có file sẽ hiện poster đỏ ghi tên file cần thêm.
- GitHub chặn file trên 100MB, nên nén video trước khi thêm.

## Nhạc nền

`"music": "assets/mandan.mp3"` trong `media.json` trỏ tới `public/assets/mandan.mp3`.
Nhạc tự phát khi bấm "Vào hang", bấm 🔊 hoặc phím **M** để tắt/bật (nhớ trong cookie).
Xoá dòng `music` nếu không muốn có nhạc.

## Nguồn ảnh / video hiện có

Tất cả lấy từ [Wikimedia Commons](https://commons.wikimedia.org), giấy phép cho phép dùng lại kèm ghi công
(bản CC BY-SA yêu cầu giữ cùng giấy phép nếu chỉnh sửa rồi chia sẻ lại).

| File | Tác giả | Giấy phép |
|---|---|---|
| [old-trafford.jpg](https://commons.wikimedia.org/wiki/File:Old_Trafford_(interior),_Manchester_United.jpg) | Stacey MacNaught | CC BY 2.0 |
| [trophy-cabinet.jpg](https://commons.wikimedia.org/wiki/File:Manchester_United_trophy_cabinet.jpg) | Kskhh | CC BY-SA 4.0 |
| [sir-alex.jpg](https://commons.wikimedia.org/wiki/File:Sir_Alex_Ferguson_statue_at_Old_Trafford.jpg) | Seanpaune | CC BY-SA 3.0 |
| [garnacho-hojlund.webm](https://commons.wikimedia.org/wiki/File:Alejandro_Garnacho_e_Rasmus_H%C3%B8jlund_marcam_gols_contra_o_Aston_Villa.webm) | Locked Down Spectator | CC BY 3.0 |
| [united-trinity.jpg](https://commons.wikimedia.org/wiki/File:The_United_Trinity_statue_outside_Manchester_United_football_ground_-_geograph.org.uk_-_8107597.jpg) | Eirian Evans | CC BY-SA 2.0 |
| [manchester.jpg](https://commons.wikimedia.org/wiki/File:Manchester_Skyline_-_geograph.org.uk_-_3810636.jpg) | Anthony Parkes | CC BY-SA 2.0 |
| [cl-medals.jpg](https://commons.wikimedia.org/wiki/File:Manchester_United_Champions_League_Medals.jpg) | Reubentg | CC BY-SA 3.0 |
| [training-2011.webm](https://commons.wikimedia.org/wiki/File:Manchester_United_Practice_Session_at_Red_Bull_Arena.webm) | cbetancourt | CC BY 3.0 |
| [stretford-end.jpg](https://commons.wikimedia.org/wiki/File:Stretford_End,_Old_Trafford.jpg) | HonorTheKing | CC BY-SA 4.0 |
| [munich-clock.jpg](https://commons.wikimedia.org/wiki/File:Munich_clock.JPG) | Øyvind Vik | Public domain |
| [ronaldo.jpg](https://commons.wikimedia.org/wiki/File:Cristiano_Ronaldo_~_Manchester_United.jpg) | Paolo Camera | CC BY 2.0 |
| [rooney.jpg](https://commons.wikimedia.org/wiki/File:Wayne_Rooney_vs_Everton_2009.jpg) | Gordon Flood | CC BY 2.0 |
| [manchester-1901.webm](https://commons.wikimedia.org/wiki/File:Manchester_Street_Scene_(1901).webm) | Mitchell & Kenyon / BFI | Public domain |

Ảnh được thu nhỏ còn rộng 1280px, video là bản 480p do Commons cung cấp.
