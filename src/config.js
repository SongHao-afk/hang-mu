// Cấu hình multiplayer (Supabase Realtime — https://supabase.com).
// Đây là khoá CÔNG KHAI (publishable / anon key): nó vốn nằm trong mã JS gửi tới trình duyệt,
// ai mở web cũng thấy, nên để ở đây được. TUYỆT ĐỐI không dán secret key / service_role vào.
// Có thể ghi đè bằng biến môi trường VITE_SUPABASE_URL / VITE_SUPABASE_KEY khi build.
// Để trống = chơi một mình (không kết nối).

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://ezqphaiwcezimrutwfkr.supabase.co';
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_g5gXLhTRkNoSQTHqisVf5Q_eiYKw4qZ';

/** Tên phòng chung: mọi người vào web đều chung một hang. */
export const ROOM = 'hang-mu-cave';
