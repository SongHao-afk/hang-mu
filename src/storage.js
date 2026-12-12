// Lớp lưu trữ nhân vật.
//
// Hiện tại: lưu JSON vào cookie của trình duyệt (không cần server).
// Sau này có backend: chỉ cần sửa 3 hàm dưới đây thành gọi API, ví dụ
//   loadCharacter  -> GET  /api/me/character
//   saveCharacter  -> PUT  /api/me/character
//   clearCharacter -> DELETE /api/me/character
// Phần còn lại của app không phải đổi vì các hàm đã là async.

import { normalizeCharacter } from './characterConfig.js';

const COOKIE_NAME = 'hangmu_character';
const MAX_AGE_DAYS = 30;
const SCHEMA_VERSION = 1;
const COOKIE_LIMIT = 4000; // trình duyệt giới hạn ~4KB mỗi cookie

function readCookie(name) {
  const prefix = name + '=';
  for (const part of document.cookie.split(';')) {
    const p = part.trim();
    if (p.startsWith(prefix)) return decodeURIComponent(p.slice(prefix.length));
  }
  return null;
}

function writeCookie(name, value, maxAgeSeconds) {
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; Max-Age=${maxAgeSeconds}; Path=/; SameSite=Lax${secure}`;
}

/** Trả về nhân vật đã lưu, hoặc null nếu chưa có / dữ liệu hỏng. */
export async function loadCharacter() {
  const raw = readCookie(COOKIE_NAME);
  if (!raw) return null;
  try {
    const data = JSON.parse(raw);
    if (data?.v !== SCHEMA_VERSION) return null;
    return normalizeCharacter(data.character);
  } catch {
    return null;
  }
}

export async function saveCharacter(character) {
  const payload = JSON.stringify({ v: SCHEMA_VERSION, savedAt: Date.now(), character: normalizeCharacter(character) });
  if (encodeURIComponent(payload).length > COOKIE_LIMIT) {
    throw new Error('Dữ liệu nhân vật quá lớn để lưu vào cookie');
  }
  writeCookie(COOKIE_NAME, payload, MAX_AGE_DAYS * 86400);
}

export async function clearCharacter() {
  writeCookie(COOKIE_NAME, '', 0);
}

// Tắt/bật nhạc nền — cookie riêng, nhỏ, đọc đồng bộ.
const MUTE_COOKIE = 'hangmu_muted';
export function loadMuted() {
  return readCookie(MUTE_COOKIE) === '1';
}
export function saveMuted(muted) {
  writeCookie(MUTE_COOKIE, muted ? '1' : '0', 365 * 86400);
}
