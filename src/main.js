import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { createCave } from './cave.js';
import { createFirePillar, createTorch } from './fire.js';
import { createGallery, loadMediaManifest, computeSlots, resolveSrc } from './gallery.js';
import { createCharacter } from './character.js';
import { PlayerController } from './player.js';
import { createInput } from './controls.js';
import { createCreatorUI } from './ui.js';
import { loadCharacter, saveCharacter } from './storage.js';
import { createMusic } from './music.js';
import { createChat } from './chat.js';
import { createTouchControls, prefersTouch } from './touch.js';
import { createMultiplayer, cleanChat } from './multiplayer.js';

const CAVE_R = 22;
const WALL_H = 8;
const DOME_H = 9;
const SPAWN = { x: 0, z: 11 };

const $ = (id) => document.getElementById(id);

// Bật giao diện cảm ứng cho điện thoại/máy tính bảng (và khi lần đầu chạm vào màn hình)
const root = document.documentElement;
root.classList.toggle('touch', prefersTouch());
window.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') root.classList.add('touch');
}, { capture: true, passive: true });
const isTouchUI = () => root.classList.contains('touch');
// đang mở từ icon trên màn hình chính (đã "cài như app") -> không có thanh trình duyệt
const isInstalled = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Ẩn thanh địa chỉ: xin toàn màn hình (Android/máy tính bảng; iPhone không cho web làm việc này). */
function goFullscreen() {
  if (!document.fullscreenEnabled || document.fullscreenElement || isInstalled()) return;
  root.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
}

async function main() {
  // ---------- Renderer / scene ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  // màn điện thoại rất nét: giới hạn độ phân giải để không nóng máy / tụt khung hình
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, prefersTouch() ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  $('app').append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#060202');
  scene.fog = new THREE.FogExp2('#0b0303', 0.02);
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
  // Màn dọc (điện thoại dựng đứng) thì mở rộng góc nhìn dọc để không bị "hẹp như khe cửa"
  function fitCamera() {
    camera.aspect = window.innerWidth / window.innerHeight;
    const a = camera.aspect;
    camera.fov = a >= 1 ? 60 : THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(25)) / a)), 60, 78);
    camera.updateProjectionMatrix();
  }
  fitCamera();

  scene.add(new THREE.AmbientLight('#4a2a24', 1.2));
  scene.add(new THREE.HemisphereLight('#5a2018', '#0a0505', 0.6));
  // ánh sáng trung tính nhẹ từ khe trần để màu áo/da không bị lửa nhuộm cam hết
  const skyLight = new THREE.DirectionalLight('#ffe9e2', 0.9);
  skyLight.position.set(6, 20, 12);
  scene.add(skyLight);

  // ---------- Hang, lửa, khung ảnh ----------
  const { items, music: musicSrc } = await loadMediaManifest();
  const slots = computeSlots(items.length);
  const music = createMusic(musicSrc ? resolveSrc(musicSrc) : null);
  const cave = createCave(scene, { radius: CAVE_R, wallHeight: WALL_H, domeHeight: DOME_H, slots });
  const fire = createFirePillar(scene, { height: 13 });
  const gallery = createGallery(scene, items, slots, CAVE_R);

  const torchMats = slots.map((s) => {
    const a = s.angle + Math.PI / slots.length; // giữa 2 khung
    const torch = createTorch(fire.glowTex);
    const r = cave.wallRadiusAt(a, 3.2) - 0.35;
    torch.group.position.set(Math.sin(a) * r, 3.2, Math.cos(a) * r);
    scene.add(torch.group);
    return torch.material;
  });

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.5, 0.4, 0.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---------- Nhân vật ----------
  const player = new PlayerController({ minRadius: 3.4, maxRadius: CAVE_R - 2.8, caveRadius: CAVE_R });
  scene.add(player.root);
  player.spawn(SPAWN.x, SPAWN.z);
  let avatar = null;
  function setAvatar(cfg) {
    if (avatar) {
      player.root.remove(avatar.group);
      avatar.dispose();
    }
    avatar = createCharacter(cfg);
    player.root.add(avatar.group);
  }

  const input = createInput(renderer.domElement);
  const touch = createTouchControls(input, {
    zone: $('stick-zone'),
    base: $('stick-base'),
    knob: $('stick-knob'),
    jumpBtn: $('btn-jump'),
  });
  let mode = 'creator';
  let creatorSpin = 0;

  const creatorEl = $('creator');
  const hudEl = $('hud');
  const promptEl = $('prompt');
  const onlineEl = $('hud-online');
  const touchHelp = $('touch-help');
  let touchHelpTimer = null;

  // ---------- Multiplayer ----------
  const mp = createMultiplayer({
    scene,
    caveRadius: CAVE_R,
    onStatus({ state, count }) {
      onlineEl.classList.toggle('hidden', state === 'off' || state === 'idle');
      onlineEl.classList.toggle('online', state === 'online');
      onlineEl.classList.toggle('warn', state === 'retrying' || state === 'error');
      onlineEl.textContent = state === 'online' ? `👥 ${count} người trong hang`
        : state === 'connecting' ? '⏳ Đang kết nối…'
        : state === 'error' ? '⚠️ Không kết nối được, đang chơi một mình'
        : '⚠️ Mất kết nối, đang thử lại…';
    },
    onChat: (name, text) => chat.addMessage(name, text),
    onNotice: (text) => chat.addNotice(text),
  });

  const ui = createCreatorUI({
    onChange: (cfg) => setAvatar(cfg),
    onEnter: async (cfg) => {
      // phải gọi ngay trong lúc người dùng vừa bấm nút thì trình duyệt mới cho
      if (isTouchUI()) goFullscreen();
      try {
        await saveCharacter(cfg);
      } catch (err) {
        console.error(err);
        alert(`Không lưu được nhân vật: ${err.message}`);
      }
      enterCave(cfg);
    },
  });

  const saved = await loadCharacter();
  ui.load(saved || {}, Boolean(saved));
  setAvatar(ui.config);

  function enterCave(cfg) {
    mode = 'cave';
    document.activeElement?.blur();
    creatorEl.classList.add('hidden');
    hudEl.classList.remove('hidden');
    const nameEl = $('hud-name');
    const num = document.createElement('span');
    num.className = 'num';
    num.textContent = `#${cfg.number}`;
    nameEl.replaceChildren(cfg.name, num);
    // đứng lệch nhau một chút để nhiều người vào cùng lúc không chồng lên nhau
    player.spawn(SPAWN.x + (Math.random() - 0.5) * 6, SPAWN.z + (Math.random() - 0.5) * 3);
    gallery.playVideos();
    music.start();
    input.reset();
    touch.layout();
    mp.enter(cfg, { x: player.root.position.x, z: player.root.position.z, f: player.facing });
    if (isTouchUI()) {
      touchHelp.classList.remove('hidden', 'fade');
      clearTimeout(touchHelpTimer);
      touchHelpTimer = setTimeout(() => {
        touchHelp.classList.add('fade');
        touchHelpTimer = setTimeout(() => touchHelp.classList.add('hidden'), 900);
      }, 9000);
    }
  }

  function openCreator() {
    mode = 'creator';
    document.activeElement?.blur();
    chat.close();
    closeLightbox();
    touch.release();
    mp.leave();
    player.spawn(SPAWN.x, SPAWN.z);
    creatorSpin = 0;
    hudEl.classList.add('hidden');
    promptEl.classList.add('hidden');
    creatorEl.classList.remove('hidden');
    creatorEl.scrollTop = 0;
    ui.load(ui.config, true);
  }
  $('btn-edit').addEventListener('click', openCreator);

  // ---------- Chat ----------
  let lastChatAt = -1e9;
  const chat = createChat({
    onSend(raw) {
      const text = cleanChat(raw);
      if (!text) return;
      const now = performance.now();
      if (now - lastChatAt < 800) {
        chat.addNotice('Gửi chậm lại chút nhé…');
        return;
      }
      lastChatAt = now;
      avatar.say(text, 10);
      chat.addMessage(ui.config.name, text, true);
      mp.sendChat(text);
    },
    onOpenChange(isOpen) {
      input.reset(); // nhả hết phím đang giữ để nhân vật không tự đi
      if (isOpen) showPrompt(null);
    },
  });
  $('btn-chat').addEventListener('click', () => chat.open());
  mp.connect(); // kết nối sẵn để thấy người khác cả lúc đang tạo nhân vật

  // ---------- Nhạc nền ----------
  const musicBtn = $('btn-music');
  const renderMusicBtn = () => {
    musicBtn.textContent = music.muted ? '🔇' : '🔊';
    musicBtn.title = music.muted ? 'Bật nhạc (M)' : 'Tắt nhạc (M)';
  };
  const toggleMusic = () => {
    music.toggle();
    renderMusicBtn();
    musicBtn.blur();
  };
  musicBtn.addEventListener('click', toggleMusic);
  musicBtn.classList.toggle('hidden', !music.available);
  renderMusicBtn();

  // ---------- Toàn màn hình (Android / máy tính bảng; iPhone không hỗ trợ) ----------
  const fullBtn = $('btn-full');
  if (document.fullscreenEnabled && prefersTouch() && !isInstalled()) {
    fullBtn.classList.remove('hidden');
    fullBtn.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else goFullscreen();
      fullBtn.blur();
    });
  }

  // ---------- Mẹo "cài như app" để mở không còn thanh địa chỉ ----------
  const tipEl = $('install-tip');
  const tipText = $('install-text');
  const installBtn = $('btn-install');
  let installPrompt = null;
  function renderInstallTip() {
    const show = isTouchUI() && !isInstalled();
    tipEl.classList.toggle('hidden', !show);
    if (!show) return;
    installBtn.classList.toggle('hidden', !installPrompt);
    if (installPrompt) tipText.replaceChildren('📱 Cài Hang MU lên màn hình chính để mở toàn màn hình như app.');
    else {
      const b = document.createElement('b');
      b.textContent = isIOS() ? 'Chia sẻ ⬆ → “Thêm vào MH chính”' : 'menu ⋮ → “Thêm vào màn hình chính”';
      tipText.replaceChildren('📱 Mẹo: bấm ', b, ' rồi mở từ icon để chơi toàn màn hình, không còn thanh địa chỉ.');
    }
  }
  // Chrome/Android: cho cài bằng 1 nút
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e;
    renderInstallTip();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    tipEl.classList.add('hidden');
  });
  installBtn.addEventListener('click', async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice.catch(() => {});
    installPrompt = null;
    renderInstallTip();
  });
  renderInstallTip();

  // ---------- Xem phóng to ----------
  const lb = $('lightbox');
  const lbMedia = lb.querySelector('.lb-media');
  let lightboxFrame = null;

  function openLightbox(frame) {
    lightboxFrame = frame;
    const { item } = frame;
    lbMedia.replaceChildren();
    const caption = lb.querySelector('.lb-caption');
    caption.replaceChildren(item.caption || '');
    const credit = lb.querySelector('.lb-credit');
    credit.replaceChildren();
    if (item.credit && typeof item.credit === 'object') {
      const { author, license, url } = item.credit;
      const parts = [author && `Tác giả: ${author}`, license].filter(Boolean).join(' · ');
      credit.append(parts);
      if (typeof url === 'string' && /^https?:\/\//.test(url)) {
        const a = document.createElement('a');
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = 'Nguồn';
        credit.append(parts ? ' · ' : '', a);
      }
    }
    if (frame.failed) {
      const img = new Image();
      img.src = frame.poster.toDataURL('image/png');
      lbMedia.append(img);
      const code = document.createElement('code');
      code.textContent = `public/${item.src.replace(/^\/+/, '')}`;
      caption.append(item.caption ? ' — ' : '', 'Chưa có file. Thêm vào ', code, ' rồi tải lại trang.');
    } else if (item.type === 'image') {
      const img = new Image();
      img.src = resolveSrc(item.src);
      lbMedia.append(img);
    } else {
      frame.video?.pause();
      music.duck(true);
      const v = document.createElement('video');
      v.src = resolveSrc(item.src);
      v.controls = true;
      v.autoplay = true;
      v.playsInline = true;
      lbMedia.append(v);
    }
    lb.querySelector('.lb-title').textContent = item.title || '';
    lb.classList.remove('hidden');
    promptEl.classList.add('hidden');
    input.reset();
  }

  function closeLightbox() {
    if (!lightboxFrame) return;
    const v = lbMedia.querySelector('video');
    if (v) {
      v.pause();
      v.removeAttribute('src');
      v.load();
    }
    lightboxFrame.video?.play().catch(() => {});
    music.duck(false);
    lightboxFrame = null;
    lb.classList.add('hidden');
    input.reset();
  }
  lb.querySelector('.lb-backdrop').addEventListener('click', closeLightbox);
  lb.querySelector('.lb-close').addEventListener('click', closeLightbox);
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') closeLightbox();
  });

  // ---------- Chọn khung ----------
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pickFrame(x, y) {
    ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    return raycaster.intersectObjects(gallery.pickables, false)[0]?.object.userData.frame ?? null;
  }
  function nearestFrame() {
    const p = player.root.position;
    let best = null;
    let bestD = 4.8;
    for (const f of gallery.frames) {
      const dx = p.x - f.center.x, dz = p.z - f.center.z;
      const d = Math.hypot(dx, dz);
      if (d < bestD && dx * f.normal.x + dz * f.normal.z > 0) {
        best = f;
        bestD = d;
      }
    }
    return best;
  }
  let promptFor = null;
  function showPrompt(frame) {
    if (frame === promptFor) return;
    promptFor = frame;
    if (!frame) {
      promptEl.classList.add('hidden');
      return;
    }
    const label = `${frame.item.type === 'video' ? 'Xem video' : 'Xem ảnh'}: ${frame.item.title || ''}`;
    if (isTouchUI()) promptEl.replaceChildren(`👆 Chạm để ${label.charAt(0).toLowerCase()}${label.slice(1)}`);
    else {
      const kbd = document.createElement('kbd');
      kbd.textContent = 'E';
      promptEl.replaceChildren(kbd, label);
    }
    promptEl.classList.remove('hidden');
  }
  promptEl.addEventListener('click', () => {
    if (promptFor && mode === 'cave' && !lightboxFrame) openLightbox(promptFor);
  });

  // ---------- Camera ----------
  const camPos = new THREE.Vector3(8, 7, 16);
  const camLook = new THREE.Vector3(0, 3, 0);
  const wantPos = new THREE.Vector3();
  const wantLook = new THREE.Vector3();

  const sheetLayout = matchMedia('(orientation: portrait) and (max-width: 760px)');
  function creatorCamera(t) {
    const p = player.root.position;
    const len = Math.hypot(p.x, p.z) || 1;
    const tcx = -p.x / len, tcz = -p.z / len; // hướng về tâm hang
    // panel nằm bên trái (máy tính, điện thoại xoay ngang) hay nằm dưới đáy (điện thoại dựng đứng)
    const wide = !sheetLayout.matches;
    // màn dọc: lùi xa hơn và nhìn xuống thấp để cả người nằm gọn phía trên panel
    const dist = wide ? 4.6 : 6.2;
    wantPos.set(p.x + tcx * dist, 1.5, p.z + tcz * dist);
    // vector "phải" của camera = (tcz, 0, -tcx); dời điểm nhìn sang trái để nhân vật nằm bên phải panel
    const shift = wide ? 1.0 : 0;
    wantLook.set(p.x - tcz * shift, wide ? 1.0 : -1.6, p.z + tcx * shift);
    player.root.rotation.y = Math.atan2(tcx, tcz) + Math.sin(t * 0.5) * 0.45 + creatorSpin;
  }

  // ---------- Vòng lặp ----------
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    if (mode === 'creator') {
      creatorSpin += input.takeDrag().x * 0.01;
      input.takeWheel();
      input.takeClicks();
      creatorCamera(t);
      avatar.update(dt, t, 0, false);
    } else {
      if (input.wasPressed('KeyM')) toggleMusic();
      if (!lightboxFrame && !chat.isOpen && (input.wasPressed('Enter') || input.wasPressed('NumpadEnter'))) chat.open();
      if (!lightboxFrame) {
        player.update(dt, input);
        const near = chat.isOpen ? null : nearestFrame();
        showPrompt(near);
        if (near && input.wasPressed('KeyE')) openLightbox(near);
        for (const c of input.takeClicks()) {
          const f = pickFrame(c.x, c.y);
          if (f) {
            openLightbox(f);
            break;
          }
        }
      }
      player.cameraTarget(wantPos, wantLook);
      avatar.update(dt, t, player.moveAmount, !player.onGround);
    }

    const p = player.root.position;
    mp.update(dt, t, mode === 'cave' ? { x: p.x, y: p.y, z: p.z, f: player.facing, m: player.moveAmount } : null);

    fire.update(t, dt);
    for (const m of torchMats) m.uniforms.uTime.value = t;

    const k = 1 - Math.exp(-dt * (mode === 'creator' ? 3.5 : 14));
    camPos.lerp(wantPos, k);
    camLook.lerp(wantLook, k);
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    composer.render();
    input.endFrame();
  });

  window.addEventListener('resize', () => {
    const w = window.innerWidth, h = window.innerHeight;
    fitCamera();
    renderer.setSize(w, h);
    composer.setSize(w, h);
  });

  creatorEl.classList.remove('hidden');
  const loading = $('loading');
  loading.classList.add('fade');
  setTimeout(() => loading.remove(), 700);
}

main().catch((err) => {
  console.error(err);
  $('loading').querySelector('p').textContent = `Lỗi khi tải hang: ${err.message}`;
});
