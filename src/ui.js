import { HAIR_STYLES, KITS, SKIN_TONES, normalizeCharacter, randomCharacter } from './characterConfig.js';

const $ = (id) => document.getElementById(id);

/**
 * Gắn form tạo nhân vật. onChange(cfg) gọi mỗi khi đổi; onEnter(cfg) khi bấm "Vào hang".
 */
export function createCreatorUI({ onChange, onEnter }) {
  let cfg = normalizeCharacter({});

  const fields = {
    name: $('f-name'),
    number: $('f-number'),
    shirt: $('f-shirt'),
    shorts: $('f-shorts'),
    socks: $('f-socks'),
    trim: $('f-trim'),
    hair: $('f-hair'),
    eyes: $('f-eyes'),
  };

  // nút bộ áo
  const kitsEl = $('kits');
  for (const [key, kit] of Object.entries(KITS)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = kit.label;
    b.dataset.kit = key;
    b.addEventListener('click', () => set({ shirt: kit.shirt, shorts: kit.shorts, socks: kit.socks, trim: kit.trim }));
    kitsEl.append(b);
  }

  // màu da
  const skinsEl = $('skins');
  for (const tone of SKIN_TONES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.style.background = tone;
    b.dataset.skin = tone;
    b.title = tone;
    b.addEventListener('click', () => set({ skin: tone }));
    skinsEl.append(b);
  }
  const skinPicker = document.createElement('input');
  skinPicker.type = 'color';
  skinPicker.title = 'Màu khác';
  skinPicker.addEventListener('input', () => set({ skin: skinPicker.value }));
  skinsEl.append(skinPicker);

  // kiểu tóc
  const hairEl = $('hairstyles');
  for (const [key, label] of Object.entries(HAIR_STYLES)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.dataset.hair = key;
    b.addEventListener('click', () => set({ hairStyle: key }));
    hairEl.append(b);
  }

  fields.name.addEventListener('input', () => set({ name: fields.name.value }, { keepInputs: true }));
  fields.number.addEventListener('input', () => set({ number: fields.number.value }, { keepInputs: true }));
  for (const key of ['shirt', 'shorts', 'socks', 'trim', 'hair', 'eyes']) {
    fields[key].addEventListener('input', () => set({ [key]: fields[key].value }));
  }

  $('btn-random').addEventListener('click', () => set(randomCharacter()));
  $('btn-enter').addEventListener('click', () => onEnter(cfg));

  function render(keepInputs) {
    if (!keepInputs) {
      fields.name.value = cfg.name;
      fields.number.value = cfg.number;
    }
    for (const key of ['shirt', 'shorts', 'socks', 'trim', 'hair', 'eyes']) fields[key].value = cfg[key];
    skinPicker.value = cfg.skin;
    for (const b of kitsEl.children) {
      const k = KITS[b.dataset.kit];
      b.classList.toggle('active', k.shirt === cfg.shirt && k.shorts === cfg.shorts && k.socks === cfg.socks && k.trim === cfg.trim);
    }
    for (const b of skinsEl.querySelectorAll('button')) b.classList.toggle('active', b.dataset.skin === cfg.skin);
    for (const b of hairEl.children) b.classList.toggle('active', b.dataset.hair === cfg.hairStyle);
  }

  function set(patch, { keepInputs = false, silent = false } = {}) {
    cfg = normalizeCharacter({ ...cfg, ...patch });
    render(keepInputs);
    if (!silent) onChange(cfg);
  }

  return {
    get config() {
      return cfg;
    },
    load(c, returning) {
      set(c, { silent: true });
      $('creator-sub').textContent = returning
        ? `Chào mừng trở lại, ${cfg.name}! Sửa nhân vật hoặc vào hang luôn.`
        : 'Tạo nhân vật để bước vào hang Quỷ Đỏ';
    },
  };
}
