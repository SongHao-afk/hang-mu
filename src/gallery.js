import * as THREE from 'three';

const MAX_W = 4.8;
const MAX_H = 2.8;
export const FRAME_Y = 3.0;
export const MAX_FRAMES = 16;

const DEFAULT_ITEMS = [
  { type: 'image', src: 'media/old-trafford.jpg', title: 'Old Trafford', caption: 'Nhà hát của những giấc mơ' },
];

/** Đọc public/media/media.json → { items: ảnh/video treo trên vách, music: đường dẫn nhạc nền hoặc null } */
export async function loadMediaManifest() {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}media/media.json`, { cache: 'no-cache' });
    const data = await res.json();
    const items = (Array.isArray(data) ? data : data.items || []).filter(
      (it) => it && (it.type === 'image' || it.type === 'video') && typeof it.src === 'string'
    );
    if (items.length > MAX_FRAMES) console.warn(`Chỉ treo được ${MAX_FRAMES} khung, bỏ qua ${items.length - MAX_FRAMES} mục.`);
    return {
      items: items.length ? items.slice(0, MAX_FRAMES) : DEFAULT_ITEMS,
      music: typeof data.music === 'string' && data.music ? data.music : null,
    };
  } catch (err) {
    console.warn('Không đọc được media/media.json, dùng danh sách mặc định.', err);
    return { items: DEFAULT_ITEMS, music: null };
  }
}

/** Vị trí các khung chia đều quanh vách hang. */
export function computeSlots(count) {
  return Array.from({ length: count }, (_, i) => ({
    angle: (i / count) * Math.PI * 2,
    y: FRAME_Y,
    halfW: MAX_W / 2 + 0.2,
    halfH: MAX_H / 2 + 0.2,
  }));
}

export function resolveSrc(src) {
  return /^(https?:)?\/\//.test(src) || src.startsWith('data:') ? src : `${import.meta.env.BASE_URL}${src.replace(/^\/+/, '')}`;
}

function wrapLines(g, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/** Ảnh "poster" thay thế khi chưa có file thật. */
export function makePosterCanvas(item) {
  const W = 1024, H = 576;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#9b0710');
  grad.addColorStop(0.55, '#3a0306');
  grad.addColorStop(1, '#0c0102');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  g.save();
  g.globalAlpha = 0.07;
  g.fillStyle = '#ffffff';
  for (let x = -H; x < W; x += 56) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + 26, 0);
    g.lineTo(x + 26 + H, H);
    g.lineTo(x + H, H);
    g.fill();
  }
  g.restore();

  g.strokeStyle = '#fbe122';
  g.lineWidth = 5;
  g.strokeRect(22, 22, W - 44, H - 44);

  // biểu tượng
  g.fillStyle = 'rgba(255,255,255,0.92)';
  g.strokeStyle = 'rgba(255,255,255,0.92)';
  g.lineWidth = 8;
  if (item.type === 'video') {
    g.beginPath();
    g.arc(W / 2, 150, 58, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(W / 2 - 18, 120);
    g.lineTo(W / 2 + 30, 150);
    g.lineTo(W / 2 - 18, 180);
    g.closePath();
    g.fill();
  } else {
    g.strokeRect(W / 2 - 70, 100, 140, 100);
    g.beginPath();
    g.moveTo(W / 2 - 62, 192);
    g.lineTo(W / 2 - 15, 140);
    g.lineTo(W / 2 + 15, 170);
    g.lineTo(W / 2 + 35, 150);
    g.lineTo(W / 2 + 62, 192);
    g.closePath();
    g.fill();
    g.beginPath();
    g.arc(W / 2 + 35, 125, 11, 0, Math.PI * 2);
    g.fill();
  }

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.font = '800 62px "Segoe UI", system-ui, sans-serif';
  const lines = wrapLines(g, item.title || 'Manchester United', W - 140).slice(0, 2);
  lines.forEach((l, i) => g.fillText(l, W / 2, 285 + i * 70));
  if (item.caption) {
    g.font = '400 32px "Segoe UI", system-ui, sans-serif';
    g.fillStyle = '#f0c9c9';
    g.fillText(item.caption, W / 2, 285 + lines.length * 70 + 10, W - 140);
  }
  g.font = '500 24px Consolas, monospace';
  g.fillStyle = '#fbe122';
  g.fillText(`Thêm file: public/${item.src.replace(/^\/+/, '')}`, W / 2, H - 60, W - 100);
  return c;
}

function makeLabelTexture(text) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(15,3,3,0.92)';
  g.fillRect(0, 0, 1024, 96);
  g.fillStyle = '#da020e';
  g.fillRect(0, 0, 10, 96);
  g.fillStyle = '#f4ece6';
  g.font = '700 48px "Segoe UI", system-ui, sans-serif';
  g.textBaseline = 'middle';
  g.fillText(text, 34, 50, 970);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * Treo khung ảnh/video lên vách. Trả về:
 *  - frames: [{ item, center, normal, mesh, failed, video, poster }]
 *  - pickables: các mesh để raycast khi click
 *  - playVideos(): bắt đầu phát video trên tường (cần thao tác của người dùng trước)
 */
export function createGallery(scene, items, slots, radius) {
  const group = new THREE.Group();
  scene.add(group);
  const frames = [];
  const pickables = [];
  let videosAllowed = false;

  const gold = new THREE.MeshStandardMaterial({ color: '#b8892a', metalness: 0.4, roughness: 0.45, emissive: '#2a1800' });
  const strip = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.15, 0.1) });
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitPlane = new THREE.PlaneGeometry(1, 1);

  items.forEach((item, i) => {
    const slot = slots[i];
    const holder = new THREE.Group();
    const r = radius - 0.32;
    holder.position.set(Math.sin(slot.angle) * r, slot.y, Math.cos(slot.angle) * r);
    holder.rotation.y = slot.angle + Math.PI;
    group.add(holder);

    const border = new THREE.Mesh(unitBox, gold);
    border.position.z = -0.02;
    holder.add(border);

    const poster = makePosterCanvas(item);
    const posterTex = new THREE.CanvasTexture(poster);
    posterTex.colorSpace = THREE.SRGBColorSpace;
    posterTex.anisotropy = 8;
    const screenMat = new THREE.MeshBasicMaterial({ map: posterTex, color: '#d6d6d6' });
    const screen = new THREE.Mesh(unitPlane, screenMat);
    screen.position.z = 0.05;
    holder.add(screen);

    const light = new THREE.Mesh(unitBox, strip);
    holder.add(light);

    const label = new THREE.Mesh(unitPlane, new THREE.MeshBasicMaterial({ map: makeLabelTexture(item.title || ''), color: '#cfcfcf' }));
    label.position.z = 0.05;
    holder.add(label);

    const frame = {
      item,
      holder,
      screen,
      poster,
      failed: true, // true cho tới khi tải được file thật
      video: null,
      center: new THREE.Vector3(),
      normal: new THREE.Vector3(-Math.sin(slot.angle), 0, -Math.cos(slot.angle)),
    };
    screen.userData.frame = frame;
    pickables.push(screen);
    frames.push(frame);

    const layout = (aspect) => {
      let w = MAX_W, h = MAX_W / aspect;
      if (h > MAX_H) { h = MAX_H; w = MAX_H * aspect; }
      screen.scale.set(w, h, 1);
      border.scale.set(w + 0.28, h + 0.28, 0.1);
      light.scale.set(w + 0.28, 0.06, 0.12);
      light.position.set(0, h / 2 + 0.24, 0.02);
      label.scale.set(Math.min(w, 3.6), 0.34, 1);
      label.position.y = -h / 2 - 0.4;
    };
    layout(16 / 9);
    holder.updateMatrixWorld(true);
    frame.center.setFromMatrixPosition(screen.matrixWorld);

    const useTexture = (tex, aspect) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      screenMat.map = tex;
      screenMat.needsUpdate = true;
      posterTex.dispose();
      frame.failed = false;
      layout(aspect);
    };

    const url = resolveSrc(item.src);
    if (item.type === 'image') {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        const tex = new THREE.Texture(img);
        tex.anisotropy = 8;
        tex.needsUpdate = true;
        useTexture(tex, img.naturalWidth / img.naturalHeight);
      };
      img.src = url;
    } else {
      const v = document.createElement('video');
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.preload = 'auto';
      v.crossOrigin = 'anonymous';
      v.addEventListener('loadeddata', () => {
        frame.video = v;
        useTexture(new THREE.VideoTexture(v), v.videoWidth / v.videoHeight || 16 / 9);
        if (videosAllowed) v.play().catch(() => {});
      }, { once: true });
      v.src = url;
    }
  });

  function playVideos() {
    videosAllowed = true;
    for (const f of frames) f.video?.play().catch(() => {});
  }

  return { group, frames, pickables, playVideos };
}
