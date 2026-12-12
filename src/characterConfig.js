// Dữ liệu cấu hình nhân vật (không phụ thuộc three.js) — dùng chung cho UI, storage và model 3D.

export const HAIR_STYLES = {
  ngan: 'Ngắn',
  dai: 'Dài',
  troc: 'Trọc',
  mohican: 'Mohican',
};

export const KITS = {
  home: { label: 'Sân nhà', shirt: '#da020e', shorts: '#ffffff', socks: '#111111', trim: '#ffffff' },
  away: { label: 'Sân khách', shirt: '#f2f2f2', shorts: '#111111', socks: '#f2f2f2', trim: '#da020e' },
  third: { label: 'Áo thứ ba', shirt: '#151515', shorts: '#151515', socks: '#151515', trim: '#fbe122' },
  gk: { label: 'Thủ môn', shirt: '#1f9d55', shorts: '#1f9d55', socks: '#1f9d55', trim: '#111111' },
};

export const SKIN_TONES = ['#ffdbac', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5c3a21'];
export const HAIR_COLORS = ['#1b120b', '#3b2414', '#6b4423', '#c9a15a', '#e8d9a8', '#a52a1a', '#222222'];
export const EYE_COLORS = ['#3b6ea5', '#2e7d4f', '#5a3b22', '#222222', '#6b8fb3'];

export const DEFAULT_CHARACTER = {
  name: 'Fan MU',
  number: 7,
  skin: '#e0ac69',
  hair: '#1b120b',
  hairStyle: 'ngan',
  eyes: '#3b6ea5',
  shirt: KITS.home.shirt,
  shorts: KITS.home.shorts,
  socks: KITS.home.socks,
  trim: KITS.home.trim,
};

const HEX = /^#[0-9a-f]{6}$/i;

/** Làm sạch dữ liệu (từ cookie hoặc form) — luôn trả về object hợp lệ. */
export function normalizeCharacter(input) {
  const src = input && typeof input === 'object' ? input : {};
  const out = { ...DEFAULT_CHARACTER };
  const name = typeof src.name === 'string' ? src.name.trim().slice(0, 16) : '';
  if (name) out.name = name;
  const num = Math.round(Number(src.number));
  if (Number.isFinite(num) && num >= 1 && num <= 99) out.number = num;
  for (const key of ['skin', 'hair', 'eyes', 'shirt', 'shorts', 'socks', 'trim']) {
    if (typeof src[key] === 'string' && HEX.test(src[key])) out[key] = src[key].toLowerCase();
  }
  if (src.hairStyle in HAIR_STYLES) out.hairStyle = src.hairStyle;
  return out;
}

export function randomCharacter() {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const kit = KITS[pick(Object.keys(KITS))];
  return normalizeCharacter({
    name: pick(['Quỷ Đỏ', 'Red Devil', 'Fan Cứng', 'Số 7', 'Stretford', 'Glory MU', 'Mancunian']),
    number: 1 + Math.floor(Math.random() * 99),
    skin: pick(SKIN_TONES),
    hair: pick(HAIR_COLORS),
    hairStyle: pick(Object.keys(HAIR_STYLES)),
    eyes: pick(EYE_COLORS),
    shirt: kit.shirt,
    shorts: kit.shorts,
    socks: kit.socks,
    trim: kit.trim,
  });
}
