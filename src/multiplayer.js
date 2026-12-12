// Multiplayer: thấy nhân vật của người khác trong hang, họ đi lại, nhảy, chat.
//
// Giao thức (qua net.js):
//  - presence: { id, cfg, p:[x,z,hướng] }  -> ai đang trong hang + bộ đồ của họ
//  - 'st'  : { i, x, z, y, f, m, t }        -> vị trí/hướng/độ "đang chạy" (chỉ gửi khi thay đổi)
//  - 'chat': { i, text }
// Phía nhận nội suy giữa các bản tin nên nhân vật đi mượt dù chỉ nhận vài bản tin/giây.

import * as THREE from 'three';
import { createCharacter } from './character.js';
import { normalizeCharacter } from './characterConfig.js';
import { connectNet, netMode } from './net.js';
import { MAX_CHAT_LENGTH } from './chat.js';

const MAX_REMOTE = 40;
// Gói miễn phí của Supabase cho ~100 tin/giây, mỗi người nhận tính 1 tin.
// Chia "ngân sách" 60 tin/giây cho cả phòng: càng đông người thì mỗi người gửi thưa hơn.
const BUDGET_PER_SEC = 60;
const MIN_INTERVAL = 125; // tối đa 8 lần/giây
const MAX_INTERVAL = 700;
const KEEPALIVE = 6000; // đứng yên vẫn báo vị trí mỗi 6 giây
const CHAT_GAP = 600; // chống spam: tin của cùng một người cách nhau tối thiểu

const r2 = (v) => Math.round(v * 100) / 100;
const lerp = (a, b, k) => a + (b - a) * k;
function wrapAngle(a) {
  a %= Math.PI * 2;
  if (a > Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  return a;
}
const lerpAngle = (a, b, k) => a + wrapAngle(b - a) * k;
const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null);

function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function cleanChat(text) {
  return typeof text === 'string' ? text.replace(/\s+/g, ' ').trim().slice(0, MAX_CHAT_LENGTH) : '';
}

/**
 * onStatus({ state: 'off'|'connecting'|'online'|'retrying'|'error', count })
 * onChat(name, text) — tin của người khác; onNotice(text) — "X vào hang"...
 */
export function createMultiplayer({ scene, caveRadius, onStatus, onChat, onNotice }) {
  const mode = netMode();
  const myId = newId();
  const remotes = new Map();
  let net = null;
  let connecting = null;
  let state = mode === 'off' ? 'off' : 'idle';
  let meta = null; // đang có mặt trong hang (đã track)
  let hiddenTimer = null;
  let pausedByHide = false;
  let quietUntil = 0; // vừa vào phòng: không báo "X vào hang" cho những người có sẵn

  // trạng thái gửi
  let last = null;
  let lastSendAt = -1e9;
  let forceAt = Infinity;

  const playerCount = () => remotes.size + (meta ? 1 : 0);
  const sendInterval = () => {
    const n = Math.max(2, playerCount());
    return Math.min(MAX_INTERVAL, Math.max(MIN_INTERVAL, (1000 * n * (n - 1)) / BUDGET_PER_SEC));
  };
  const report = () => onStatus?.({ state, count: playerCount(), mode });

  // ---------- Người chơi khác ----------
  function addRemote(id, cfg, p) {
    const root = new THREE.Group();
    const avatar = createCharacter(cfg);
    root.add(avatar.group);
    scene.add(root);
    const r = { id, cfg, cfgKey: JSON.stringify(cfg), root, avatar, buf: [], offset: null, lastChat: 0, pos: new THREE.Vector3() };
    if (Array.isArray(p)) {
      const x = num(p[0], -caveRadius, caveRadius), z = num(p[1], -caveRadius, caveRadius), f = num(p[2], -10, 10);
      if (x !== null && z !== null) {
        root.position.set(x, 0, z);
        root.rotation.y = f ?? 0;
      }
    }
    remotes.set(id, r);
    return r;
  }

  function removeRemote(id) {
    const r = remotes.get(id);
    if (!r) return;
    scene.remove(r.root);
    r.avatar.dispose();
    remotes.delete(id);
  }

  function syncPresence(list) {
    const seen = new Set();
    for (const m of list) {
      if (!m || typeof m.id !== 'string' || m.id === myId || seen.has(m.id)) continue;
      if (seen.size >= MAX_REMOTE) break;
      seen.add(m.id);
      const cfg = normalizeCharacter(m.cfg);
      const key = JSON.stringify(cfg);
      const r = remotes.get(m.id);
      if (!r) addRemote(m.id, cfg, m.p);
      else if (r.cfgKey !== key) {
        // đổi bộ đồ: dựng lại nhân vật, giữ nguyên vị trí
        r.root.remove(r.avatar.group);
        r.avatar.dispose();
        r.avatar = createCharacter(cfg);
        r.root.add(r.avatar.group);
        r.cfg = cfg;
        r.cfgKey = key;
      }
    }
    for (const id of [...remotes.keys()]) if (!seen.has(id)) removeRemote(id);
    report();
  }

  function pushState(r, d) {
    const R = caveRadius;
    const x = num(d.x, -R, R), z = num(d.z, -R, R), t = num(d.t, 0, 1e13);
    if (x === null || z === null || t === null) return;
    const now = performance.now();
    // quy đổi đồng hồ máy gửi về đồng hồ máy mình (lấy độ trễ nhỏ nhất, nới dần nếu lệch)
    const off = now - t;
    if (r.offset === null || off < r.offset) r.offset = off;
    else r.offset += (off - r.offset) * 0.01;
    const lt = t + r.offset;
    const b = r.buf;
    if (b.length && lt <= b[b.length - 1].t) return; // bản tin cũ/trùng
    b.push({ t: lt, x, z, y: num(d.y, 0, 6) ?? 0, f: num(d.f, -10, 10) ?? 0, m: num(d.m, 0, 1.2) ?? 0 });
    if (b.length > 40) b.splice(0, b.length - 40);
  }

  const target = new THREE.Vector3();
  function updateRemote(r, dt, t, now) {
    const b = r.buf;
    let m = 0, y = 0;
    if (b.length) {
      const rt = now - (sendInterval() * 1.6 + 60); // trễ một chút để luôn có 2 mốc mà nội suy
      while (b.length >= 2 && b[1].t <= rt) b.shift();
      let x, z, f;
      const a = b[0];
      if (b.length >= 2 && a.t <= rt) {
        const c = b[1];
        const k = (rt - a.t) / (c.t - a.t);
        x = lerp(a.x, c.x, k); z = lerp(a.z, c.z, k); y = lerp(a.y, c.y, k);
        f = lerpAngle(a.f, c.f, k); m = lerp(a.m, c.m, k);
      } else {
        x = a.x; z = a.z; y = a.y; f = a.f;
        m = rt - a.t > 400 ? 0 : a.m; // mất tin quá lâu thì cho đứng lại
      }
      target.set(x, y, z);
      if (r.root.position.distanceTo(target) > 5) r.root.position.copy(target);
      else r.root.position.lerp(target, 1 - Math.exp(-dt * 18));
      r.root.rotation.y = lerpAngle(r.root.rotation.y, f, 1 - Math.exp(-dt * 16));
    }
    r.avatar.update(dt, t, m, y > 0.02);
  }

  // ---------- Nhận tin ----------
  const handlers = {
    status(s) {
      if (s === 'online' && state !== 'online') {
        quietUntil = performance.now() + 2500;
        forceAt = performance.now() + 200; // vào lại phòng: báo vị trí ngay
      }
      state = s;
      report();
    },
    presence: syncPresence,
    joined(m) {
      if (!m || m.id === myId) return;
      forceAt = Math.min(forceAt, performance.now() + 150 + Math.random() * 350); // chào người mới bằng vị trí của mình
      if (performance.now() > quietUntil) onNotice?.(`${normalizeCharacter(m.cfg).name} vừa vào hang`);
    },
    left(m) {
      if (!m || m.id === myId) return;
      if (performance.now() > quietUntil) onNotice?.(`${normalizeCharacter(m.cfg).name} đã rời hang`);
    },
    message(event, d) {
      if (!d || typeof d !== 'object') return;
      const r = remotes.get(d.i);
      if (!r) return;
      if (event === 'st') pushState(r, d);
      else if (event === 'chat') {
        const text = cleanChat(d.text);
        const now = performance.now();
        if (!text || now - r.lastChat < CHAT_GAP) return;
        r.lastChat = now;
        r.avatar.say(text, 10);
        onChat?.(r.cfg.name, text);
      }
    },
  };

  function ensureConnected() {
    if (mode === 'off') return Promise.resolve(null);
    if (!connecting) {
      state = 'connecting';
      report();
      connecting = connectNet(mode, myId, handlers)
        .then((n) => {
          net = n;
          return n;
        })
        .catch((err) => {
          console.error('Multiplayer:', err);
          state = 'error';
          connecting = null;
          report();
          return null;
        });
    }
    return connecting;
  }

  // ---------- Gửi ----------
  function maybeSend(local, now) {
    if (!meta || !net?.ready) return;
    const since = now - lastSendAt;
    const changed = !last
      || Math.hypot(local.x - last.x, local.z - last.z) > 0.03
      || Math.abs(wrapAngle(local.f - last.f)) > 0.04
      || Math.abs(local.m - last.m) > 0.02
      || Math.abs(local.y - last.y) > 0.03;
    const due = (changed && since >= sendInterval()) || since >= KEEPALIVE || (now >= forceAt && since >= 100);
    if (!due) return;
    const msg = { i: myId, x: r2(local.x), z: r2(local.z), y: r2(local.y), f: r2(wrapAngle(local.f)), m: r2(local.m), t: Math.round(now) };
    net.send('st', msg);
    last = { x: msg.x, z: msg.z, y: msg.y, f: msg.f, m: msg.m };
    lastSendAt = now;
    forceAt = Infinity;
  }

  // ---------- Ẩn tab lâu thì tạm rời hang ----------
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearTimeout(hiddenTimer);
      hiddenTimer = setTimeout(() => {
        if (meta && net) {
          net.untrack();
          pausedByHide = true;
        }
      }, 20000);
    } else {
      clearTimeout(hiddenTimer);
      if (pausedByHide && meta && net) {
        pausedByHide = false;
        net.track(meta);
        forceAt = performance.now() + 100;
      }
    }
  });
  window.addEventListener('pagehide', () => net?.close());

  report();

  return {
    mode,
    get enabled() {
      return mode !== 'off';
    },
    get count() {
      return playerCount();
    },
    /** vào hang: cho mọi người thấy mình. local = { x, z, f } */
    async enter(cfg, local) {
      meta = { id: myId, cfg: normalizeCharacter(cfg), p: [r2(local.x), r2(local.z), r2(wrapAngle(local.f))] };
      last = null;
      forceAt = performance.now() + 300;
      report();
      const n = await ensureConnected();
      if (n && meta) n.track(meta);
    },
    /** quay lại màn tạo nhân vật: tạm biến mất khỏi hang */
    leave() {
      if (!meta) return;
      meta = null;
      net?.untrack();
      report();
    },
    /** kết nối sẵn (xem được người khác cả khi đang ở màn tạo nhân vật) */
    connect: ensureConnected,
    sendChat(text) {
      if (meta && net) net.send('chat', { i: myId, text });
    },
    /** gọi mỗi khung hình. local = { x, y, z, f, m } (null nếu không ở trong hang) */
    update(dt, t, local) {
      const now = performance.now();
      if (local) maybeSend(local, now);
      for (const r of remotes.values()) updateRemote(r, dt, t, now);
    },
  };
}
