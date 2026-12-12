import * as THREE from 'three';
import { fbm3, seededRandom } from './noise.js';

/**
 * Hang hình tròn: vách đá + vòm trần (1 khối liền), nền đá, thạch nhũ, đá tảng,
 * vòng chữ phát sáng quanh cột lửa. Chỗ treo khung ảnh/video được làm phẳng.
 *
 * slots: [{ angle, y, halfW, halfH }] — vị trí các khung trên vách.
 */
export function createCave(scene, { radius: R, wallHeight: H, domeHeight: D, slots }) {
  const group = new THREE.Group();
  scene.add(group);

  const angleDiff = (a, b) => {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  };
  const smoothstep = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  /** Độ lồi/lõm của vách tại điểm gốc (x,y,z). Dương = lùi ra ngoài, âm = nhô vào trong. */
  function displacement(x, y, z) {
    let d = (fbm3(x * 0.16, y * 0.22, z * 0.16) - 0.47) * 2.6;
    // chân vách có các mỏm đá nhô vào
    if (y < 2) {
      const t = 1 - Math.max(0, y) / 2;
      d -= t * t * fbm3(x * 0.4 + 10, 3, z * 0.4) * 1.6;
    }
    // làm phẳng chỗ treo khung
    if (y < H + 1) {
      const theta = Math.atan2(x, z);
      let w = 0;
      for (const s of slots) {
        const arc = Math.abs(angleDiff(theta, s.angle)) * R;
        const wx = 1 - smoothstep(s.halfW + 0.3, s.halfW + 1.6, arc);
        const wy = 1 - smoothstep(s.halfH + 0.4, s.halfH + 1.4, Math.abs(y - s.y));
        w = Math.max(w, wx * wy);
      }
      d *= 1 - w;
    }
    return d;
  }

  /** Bán kính thực của vách tại góc theta, độ cao y. */
  function wallRadiusAt(theta, y) {
    return R + displacement(Math.sin(theta) * R, y, Math.cos(theta) * R);
  }

  // ---------- Vách + vòm (LatheGeometry để liền mạch) ----------
  const profile = [new THREE.Vector2(R + 1, -0.6), new THREE.Vector2(R, 0)];
  const wallSteps = 18;
  for (let i = 1; i <= wallSteps; i++) profile.push(new THREE.Vector2(R, (H * i) / wallSteps));
  const domeSteps = 22;
  for (let i = 1; i <= domeSteps; i++) {
    const a = (i / domeSteps) * (Math.PI / 2);
    profile.push(new THREE.Vector2(Math.max(0.01, R * Math.cos(a)), H + D * Math.sin(a)));
  }
  const shell = new THREE.LatheGeometry(profile, 160);
  const pos = shell.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cDark = new THREE.Color('#1c1311');
  const cMid = new THREE.Color('#614839');
  const cWarm = new THREE.Color('#6e3022');
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const d = displacement(x, y, z);
    // hướng đẩy: ngang ở thân vách, nghiêng dần lên trên ở vòm
    const s = y > H ? Math.min(1, (y - H) / D) : 0;
    const c = Math.sqrt(1 - s * s);
    if (r > 0.02) {
      const nr = r + d * c;
      pos.setX(i, (x / r) * nr);
      pos.setZ(i, (z / r) * nr);
    }
    pos.setY(i, y + d * s);

    const n = fbm3(x * 0.5, y * 0.5, z * 0.5);
    tmp.copy(cDark).lerp(cMid, n);
    tmp.lerp(cWarm, Math.max(0, fbm3(x * 0.08 + 5, y * 0.1, z * 0.08) - 0.5) * 1.4);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  shell.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const rockMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(shell, rockMat));

  // ---------- Nền đá ----------
  const floorTex = makeFloorTexture();
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(7, 7);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(R + 1.5, 96),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9, color: '#b7a59d' })
  );
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);

  // ---------- Vòng chữ quanh cột lửa ----------
  const ringTex = makeRingTexture();
  const ring = new THREE.Mesh(
    new THREE.PlaneGeometry(15, 15),
    new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false, color: new THREE.Color(1.6, 1.3, 1.2) })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  group.add(ring);

  const rand = seededRandom(1878); // năm thành lập Newton Heath

  // ---------- Thạch nhũ trên trần ----------
  const stalCount = 70;
  const stalactites = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), rockMat, stalCount);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0));
  const sv = new THREE.Vector3();
  const pv = new THREE.Vector3();
  for (let i = 0; i < stalCount; i++) {
    const r = 5 + rand() * (R - 7);
    const a = rand() * Math.PI * 2;
    const h = 1 + rand() * rand() * 4;
    const w = 0.25 + rand() * 0.5;
    const ceil = H + D * Math.sqrt(Math.max(0, 1 - (r / R) ** 2));
    pv.set(Math.sin(a) * r, ceil - h / 2 + 1.2, Math.cos(a) * r);
    sv.set(w, h + 1.2, w);
    m.compose(pv, q, sv);
    stalactites.setMatrixAt(i, m);
  }
  group.add(stalactites);

  // ---------- Đá tảng dưới chân vách (tránh chỗ có khung) ----------
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), rockMat, 40);
  let placed = 0;
  for (let tries = 0; tries < 400 && placed < 40; tries++) {
    const a = rand() * Math.PI * 2;
    const blocked = slots.some((s) => Math.abs(angleDiff(a, s.angle)) * R < s.halfW + 1.2);
    if (blocked) continue;
    const r = wallRadiusAt(a, 0.5) - 0.6 - rand() * 1.2;
    const sc = 0.4 + rand() * 0.9;
    pv.set(Math.sin(a) * r, sc * 0.35, Math.cos(a) * r);
    sv.set(sc, sc * (0.6 + rand() * 0.6), sc);
    m.compose(pv, new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 3, rand() * 3, rand() * 3)), sv);
    rocks.setMatrixAt(placed++, m);
  }
  rocks.count = placed;
  group.add(rocks);

  return { group, wallRadiusAt };
}

function makeFloorTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#2a201d';
  g.fillRect(0, 0, size, size);
  const rand = seededRandom(99);
  // đá cuội: vẽ cả bản lặp ở mép để texture lặp không bị lộ đường nối
  for (let i = 0; i < 260; i++) {
    const x = rand() * size, y = rand() * size;
    const rx = 10 + rand() * 30, ry = 8 + rand() * 22;
    const l = 14 + rand() * 18;
    g.fillStyle = `hsl(${12 + rand() * 14}, ${12 + rand() * 12}%, ${l}%)`;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        g.beginPath();
        g.ellipse(x + ox, y + oy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  // hạt nhiễu
  const img = g.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rand() - 0.5) * 22;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function makeRingTexture() {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const cx = size / 2, cy = size / 2;

  const circle = (r, w, color) => {
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.lineWidth = w;
    g.strokeStyle = color;
    g.stroke();
  };
  g.shadowColor = '#ff2a1a';
  g.shadowBlur = 18;
  circle(470, 10, '#da020e');
  circle(380, 6, '#da020e');
  circle(300, 4, '#fbe122');

  // chữ chạy vòng tròn
  const text = ' GLORY GLORY MAN UNITED  ★  THEATRE OF DREAMS  ★  UNITED  ★ ';
  g.font = 'bold 46px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = '#fbe122';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const radius = 425;
  const chars = [...text];
  const total = chars.reduce((s, ch) => s + g.measureText(ch).width, 0);
  const scale = (Math.PI * 2 * radius) / total;
  let ang = -Math.PI / 2;
  for (const ch of chars) {
    const w = g.measureText(ch).width * scale;
    ang += w / 2 / radius;
    g.save();
    g.translate(cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius);
    g.rotate(ang + Math.PI / 2);
    g.fillText(ch, 0, 0);
    g.restore();
    ang += w / 2 / radius;
  }

  // các vạch nhỏ ở vòng trong
  g.shadowBlur = 8;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 310, cy + Math.sin(a) * 310);
    g.lineTo(cx + Math.cos(a) * (i % 4 === 0 ? 365 : 340), cy + Math.sin(a) * (i % 4 === 0 ? 365 : 340));
    g.lineWidth = i % 4 === 0 ? 5 : 2;
    g.strokeStyle = i % 4 === 0 ? '#da020e' : 'rgba(251,225,34,0.6)';
    g.stroke();
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
