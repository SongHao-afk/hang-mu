import * as THREE from 'three';
import { seededRandom } from './noise.js';

// 1 "pixel" của nhân vật = 0.05625m → cao 32px = 1.8m (tỉ lệ kiểu nhân vật khối vuông)
const PX = 0.05625;
const px = (n) => n * PX;

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.min(255, Math.max(0, Math.round(v * f)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

/** Vẽ texture pixel-art lên canvas. paint nhận các hàm vẽ theo toạ độ pixel. */
function makeTex(w, h, paint, { scale = 1, seed = 1, smoothText = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w * scale;
  c.height = h * scale;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  const rand = seededRandom(seed);
  const P = {
    g,
    scale,
    rect(x, y, rw, rh, color) {
      g.fillStyle = color;
      g.fillRect(x * scale, y * scale, rw * scale, rh * scale);
    },
    // tô vùng với độ sáng hơi khác nhau từng pixel cho có "chất liệu"
    noisy(x, y, rw, rh, hex, amount = 0.08, base = 1) {
      for (let yy = y; yy < y + rh; yy++) {
        for (let xx = x; xx < x + rw; xx++) {
          g.fillStyle = shade(hex, base * (1 + (rand() - 0.5) * amount));
          g.fillRect(xx * scale, yy * scale, scale, scale);
        }
      }
    },
  };
  paint(P);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = smoothText ? THREE.LinearFilter : THREE.NearestFilter;
  t.minFilter = smoothText ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter;
  t.generateMipmaps = smoothText;
  return t;
}

function mirror(t) {
  const m = t.clone();
  m.repeat.x = -1;
  m.offset.x = 1;
  m.needsUpdate = true;
  return m;
}

// ---------- Texture từng bộ phận ----------
// Quy ước mặt bên: cột 0 = phía trước. Mặt trên: hàng 0 = phía sau.

function headTextures(c) {
  const style = c.hairStyle;
  const front = makeTex(8, 8, (P) => {
    P.noisy(0, 0, 8, 8, c.skin, 0.05);
    if (style === 'ngan') { P.noisy(0, 0, 8, 2, c.hair); P.noisy(0, 2, 1, 1, c.hair); P.noisy(7, 2, 1, 1, c.hair); }
    if (style === 'dai') { P.noisy(0, 0, 8, 2, c.hair); P.noisy(0, 2, 1, 6, c.hair); P.noisy(7, 2, 1, 6, c.hair); }
    if (style === 'mohican') P.noisy(3, 0, 2, 1, c.hair);
    P.rect(1, 3, 2, 1, shade(c.hair, 0.85)); // lông mày
    P.rect(5, 3, 2, 1, shade(c.hair, 0.85));
    P.rect(1, 4, 1, 1, '#ffffff'); // mắt
    P.rect(2, 4, 1, 1, c.eyes);
    P.rect(5, 4, 1, 1, c.eyes);
    P.rect(6, 4, 1, 1, '#ffffff');
    P.rect(3, 5, 2, 1, shade(c.skin, 0.86)); // mũi
    P.rect(3, 6, 2, 1, '#7a3b2e'); // miệng
  }, { seed: 11 });

  const side = makeTex(8, 8, (P) => {
    P.noisy(0, 0, 8, 8, c.skin, 0.05);
    if (style === 'ngan') { P.noisy(0, 0, 8, 2, c.hair); P.noisy(3, 2, 5, 2, c.hair); }
    if (style === 'dai') { P.noisy(0, 0, 8, 2, c.hair); P.noisy(2, 2, 6, 6, c.hair); }
    if (style !== 'dai') P.rect(3, 4, 1, 2, shade(c.skin, 0.85)); // tai
  }, { seed: 12 });

  const top = makeTex(8, 8, (P) => {
    if (style === 'troc') P.noisy(0, 0, 8, 8, c.skin, 0.05, 1.03);
    else if (style === 'mohican') { P.noisy(0, 0, 8, 8, c.skin, 0.05); P.noisy(3, 0, 2, 8, c.hair); }
    else P.noisy(0, 0, 8, 8, c.hair);
  }, { seed: 13 });

  const back = makeTex(8, 8, (P) => {
    P.noisy(0, 0, 8, 8, c.skin, 0.05);
    if (style === 'ngan') P.noisy(0, 0, 8, 6, c.hair);
    if (style === 'dai') P.noisy(0, 0, 8, 8, c.hair);
    if (style === 'mohican') P.noisy(3, 0, 2, 7, c.hair);
  }, { seed: 14 });

  const bottom = makeTex(8, 8, (P) => P.noisy(0, 0, 8, 8, c.skin, 0.05, 0.9), { seed: 15 });
  return { front, side, top, back, bottom };
}

function bodyTextures(c) {
  const front = makeTex(8, 12, (P) => {
    P.noisy(0, 0, 8, 10, c.shirt);
    P.noisy(0, 10, 8, 2, c.shorts);
    P.rect(2, 0, 1, 1, c.trim); // cổ áo chữ V
    P.rect(5, 0, 1, 1, c.trim);
    P.rect(3, 0, 2, 1, c.skin);
    P.rect(3, 1, 2, 1, c.trim);
    P.rect(5, 2, 1, 1, '#fbe122'); // logo nhỏ bên ngực trái
  }, { seed: 21 });

  // lưng áo vẽ độ phân giải cao hơn để in tên + số
  const back = makeTex(8, 12, (P) => {
    const s = P.scale;
    P.noisy(0, 0, 8, 10, c.shirt);
    P.noisy(0, 10, 8, 2, c.shorts);
    P.rect(2, 0, 4, 0.5, c.trim);
    const g = P.g;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = c.trim;
    g.font = `800 ${Math.round(s * 1.2)}px "Segoe UI", system-ui, sans-serif`;
    g.fillText(c.name.toUpperCase(), 4 * s, 2.4 * s, 7.2 * s);
    g.font = `900 ${Math.round(s * 4.6)}px "Segoe UI", system-ui, sans-serif`;
    g.lineWidth = s * 0.25;
    g.strokeStyle = shade(c.shirt, 0.55);
    g.strokeText(String(c.number), 4 * s, 6.4 * s);
    g.fillText(String(c.number), 4 * s, 6.4 * s);
  }, { scale: 16, seed: 22, smoothText: true });

  const side = makeTex(4, 12, (P) => { P.noisy(0, 0, 4, 10, c.shirt); P.noisy(0, 10, 4, 2, c.shorts); }, { seed: 23 });
  const top = makeTex(8, 4, (P) => { P.noisy(0, 0, 8, 4, c.shirt); P.rect(3, 1, 2, 2, c.skin); }, { seed: 24 });
  const bottom = makeTex(8, 4, (P) => P.noisy(0, 0, 8, 4, c.shorts), { seed: 25 });
  return { front, back, side, top, bottom };
}

function armTextures(c) {
  const side = makeTex(4, 12, (P) => {
    P.noisy(0, 0, 4, 3, c.shirt);
    P.rect(0, 3, 4, 1, c.trim);
    P.noisy(0, 4, 4, 8, c.skin, 0.05);
    P.noisy(0, 10, 4, 2, c.skin, 0.04, 0.94);
  }, { seed: 31 });
  const top = makeTex(4, 4, (P) => P.noisy(0, 0, 4, 4, c.shirt), { seed: 32 });
  const bottom = makeTex(4, 4, (P) => P.noisy(0, 0, 4, 4, c.skin, 0.05), { seed: 33 });
  return { front: side, back: side, side, top, bottom };
}

function legTextures(c) {
  const side = makeTex(4, 12, (P) => {
    P.noisy(0, 0, 4, 4, c.shorts);
    P.rect(0, 4, 4, 1, shade(c.shorts, 0.82));
    P.noisy(0, 5, 4, 2, c.skin, 0.05);
    P.rect(0, 7, 4, 1, shade(c.socks, 0.75));
    P.noisy(0, 8, 4, 3, c.socks);
    P.noisy(0, 11, 4, 1, '#1a1a1a', 0.2);
  }, { seed: 41 });
  const top = makeTex(4, 4, (P) => P.noisy(0, 0, 4, 4, c.shorts), { seed: 42 });
  const bottom = makeTex(4, 4, (P) => P.noisy(0, 0, 4, 4, '#1a1a1a', 0.2), { seed: 43 });
  return { front: side, back: side, side, top, bottom };
}

function makeMaterials(tex, bag) {
  // thứ tự mặt BoxGeometry: +x, -x, +y, -y, +z (trước), -z (sau)
  const maps = [tex.side, mirror(tex.side), tex.top, tex.bottom, tex.front, tex.back];
  const mats = maps.map((map) => new THREE.MeshStandardMaterial({ map, roughness: 0.85 }));
  bag.textures.push(...new Set(maps));
  bag.materials.push(...mats);
  return mats;
}

function makeNameTag(c, bag) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128;
  const g = cv.getContext('2d');
  g.font = '800 54px "Segoe UI", system-ui, sans-serif';
  const label = c.name;
  const numLabel = ` #${c.number}`;
  const w = g.measureText(label).width + g.measureText(numLabel).width + 60;
  const x0 = (512 - w) / 2;
  g.fillStyle = 'rgba(10,0,0,0.6)';
  g.beginPath();
  g.roundRect(x0, 22, w, 84, 42);
  g.fill();
  g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.fillText(label, x0 + 30, 66);
  g.fillStyle = '#fbe122';
  g.fillText(numLabel, x0 + 30 + g.measureText(label).width, 66);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, color: '#b4b4b4' });
  bag.textures.push(t);
  bag.materials.push(mat);
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.8, 0.45, 1);
  return sprite;
}

function makeShadow(bag) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(0,0,0,0.65)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv);
  const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
  bag.textures.push(t);
  bag.materials.push(mat);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.015;
  return m;
}

/**
 * Tạo nhân vật khối vuông từ cấu hình. Trả về { group, update, dispose }.
 * Nhân vật nhìn về hướng +z, chân ở y = 0.
 */
export function createCharacter(cfg) {
  const bag = { textures: [], materials: [], geometries: [] };
  const group = new THREE.Group();
  const model = new THREE.Group();
  group.add(model);

  const box = (w, h, d, mats) => {
    const geo = new THREE.BoxGeometry(px(w), px(h), px(d));
    bag.geometries.push(geo);
    return new THREE.Mesh(geo, mats);
  };

  const body = box(8, 12, 4, makeMaterials(bodyTextures(cfg), bag));
  body.position.y = px(18);
  model.add(body);

  const headPivot = new THREE.Group();
  headPivot.position.y = px(24);
  const head = box(8, 8, 8, makeMaterials(headTextures(cfg), bag));
  head.position.y = px(4);
  headPivot.add(head);
  model.add(headPivot);

  const armMats = makeMaterials(armTextures(cfg), bag);
  const legMats = makeMaterials(legTextures(cfg), bag);
  const limb = (x, y, mats) => {
    const pivot = new THREE.Group();
    pivot.position.set(px(x), px(y), 0);
    const mesh = box(4, 12, 4, mats);
    mesh.position.y = px(-6);
    pivot.add(mesh);
    model.add(pivot);
    return pivot;
  };
  // nhân vật nhìn về +z nên tay/chân phải nằm ở phía -x
  const armR = limb(-6, 24, armMats);
  const armL = limb(6, 24, armMats);
  const legR = limb(-2, 12, legMats);
  const legL = limb(2, 12, legMats);

  const tag = makeNameTag(cfg, bag);
  tag.position.y = px(32) + 0.4;
  group.add(tag);
  const shadow = makeShadow(bag);
  bag.geometries.push(shadow.geometry);
  group.add(shadow);

  model.traverse((o) => {
    if (o.isMesh) o.castShadow = false;
  });

  let phase = 0;
  function update(dt, t, moveAmount = 0, airborne = false) {
    const moving = Math.min(1, moveAmount * 1.6);
    if (moving > 0.02) phase += dt * (5 + 7 * moveAmount);
    const swing = Math.sin(phase) * moving * 0.9;
    legL.rotation.x = swing;
    legR.rotation.x = -swing;
    armL.rotation.x = -swing * 0.85;
    armR.rotation.x = swing * 0.85;
    const idle = Math.sin(t * 1.6) * 0.04;
    const lift = airborne ? 0.6 : 0;
    armL.rotation.z = 0.05 + idle + lift;
    armR.rotation.z = -0.05 - idle - lift;
    model.position.y = Math.abs(Math.sin(phase)) * 0.05 * moving;
    headPivot.rotation.y = Math.sin(t * 0.7) * 0.08 * (1 - moving);
    updateBubble(dt);
  }

  // ---------- Bong bóng chat trên đầu ----------
  let bubble = null;
  let bubbleUntil = 0; // mốc thời gian thật (ms) — không phụ thuộc số khung hình
  let bubbleScale = 1;

  function clearBubble() {
    if (!bubble) return;
    group.remove(bubble);
    bubble.material.map.dispose();
    bubble.material.dispose();
    bubble = null;
  }

  /** Hiện tin nhắn trên đầu trong `seconds` giây (tin mới thay tin cũ). */
  function say(text, seconds = 10) {
    clearBubble();
    const { canvas, aspect } = drawBubble(text);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color: '#d2d2d2' });
    bubble = new THREE.Sprite(mat);
    bubble.renderOrder = 10;
    const w = 2.6;
    const h = w / aspect;
    bubble.userData.size = [w, h];
    bubble.position.y = tag.position.y + 0.2 + h / 2;
    group.add(bubble);
    bubbleUntil = performance.now() + seconds * 1000;
    bubbleScale = 0.6;
  }

  function updateBubble(dt) {
    if (!bubble) return;
    const bubbleLeft = (bubbleUntil - performance.now()) / 1000;
    if (bubbleLeft <= 0) {
      clearBubble();
      return;
    }
    bubbleScale += (1 - bubbleScale) * (1 - Math.exp(-dt * 14)); // bật lên
    const [w, h] = bubble.userData.size;
    bubble.scale.set(w * bubbleScale, h * bubbleScale, 1);
    bubble.material.opacity = Math.min(1, bubbleLeft / 0.8); // mờ dần ở giây cuối
  }

  function dispose() {
    clearBubble();
    bag.geometries.forEach((g) => g.dispose());
    bag.materials.forEach((m) => m.dispose());
    bag.textures.forEach((t) => t.dispose());
  }

  return { group, update, dispose, say };
}

// ---------- Vẽ bong bóng chat ----------
const BUBBLE_FONT = '600 36px "Segoe UI", system-ui, sans-serif';

function wrapChat(g, text, maxWidth) {
  const lines = [];
  let line = '';
  const push = (word) => {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width <= maxWidth) {
      line = test;
      return;
    }
    if (line) lines.push(line);
    // từ quá dài (vd "hahahaha...") thì cắt theo ký tự
    line = '';
    for (const ch of word) {
      if (g.measureText(line + ch).width > maxWidth) {
        lines.push(line);
        line = ch;
      } else line += ch;
    }
  };
  text.split(/\s+/).filter(Boolean).forEach(push);
  if (line) lines.push(line);
  return lines;
}

function drawBubble(text) {
  const W = 640, PAD = 26, LINE = 46, TAIL = 20, MAX_LINES = 3;
  const g0 = document.createElement('canvas').getContext('2d');
  g0.font = BUBBLE_FONT;
  let lines = wrapChat(g0, text, W - PAD * 2);
  if (lines.length > MAX_LINES) {
    lines = lines.slice(0, MAX_LINES);
    lines[MAX_LINES - 1] = lines[MAX_LINES - 1].replace(/.{0,2}$/, '…');
  }
  const textW = Math.max(...lines.map((l) => g0.measureText(l).width));
  const bw = Math.min(W - 4, textW + PAD * 2);
  const bh = lines.length * LINE + PAD * 1.3;
  const H = Math.ceil(bh + TAIL + 4);

  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const x0 = (W - bw) / 2;
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.strokeStyle = '#da020e';
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(x0, 2, bw, bh, 22);
  g.fill();
  g.stroke();
  // đuôi bong bóng
  g.beginPath();
  g.moveTo(W / 2 - 16, bh);
  g.lineTo(W / 2, bh + TAIL);
  g.lineTo(W / 2 + 16, bh);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(W / 2 - 16, bh + 2);
  g.lineTo(W / 2, bh + TAIL);
  g.lineTo(W / 2 + 16, bh + 2);
  g.stroke();

  g.font = BUBBLE_FONT;
  g.fillStyle = '#1a0a0a';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, W / 2, 2 + PAD * 0.65 + LINE * (i + 0.5)));
  return { canvas: c, aspect: W / H };
}
