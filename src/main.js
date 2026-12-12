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

const CAVE_R = 22;
const WALL_H = 8;
const DOME_H = 9;
const SPAWN = { x: 0, z: 11 };

const $ = (id) => document.getElementById(id);

async function main() {
  // ---------- Renderer / scene ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  $('app').append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#060202');
  scene.fog = new THREE.FogExp2('#0b0303', 0.02);
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);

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
  let mode = 'creator';
  let creatorSpin = 0;

  const creatorEl = $('creator');
  const hudEl = $('hud');
  const promptEl = $('prompt');

  const ui = createCreatorUI({
    onChange: (cfg) => setAvatar(cfg),
    onEnter: async (cfg) => {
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
    player.spawn(player.root.position.x, player.root.position.z);
    gallery.playVideos();
    music.start();
    input.reset();
  }

  function openCreator() {
    mode = 'creator';
    document.activeElement?.blur();
    chat.close();
    closeLightbox();
    player.spawn(SPAWN.x, SPAWN.z);
    creatorSpin = 0;
    hudEl.classList.add('hidden');
    promptEl.classList.add('hidden');
    creatorEl.classList.remove('hidden');
    ui.load(ui.config, true);
  }
  $('btn-edit').addEventListener('click', openCreator);

  // ---------- Chat ----------
  const chat = createChat({
    onSend(text) {
      avatar.say(text, 10);
      chat.addMessage(ui.config.name, text);
    },
    onOpenChange(isOpen) {
      input.reset(); // nhả hết phím đang giữ để nhân vật không tự đi
      if (isOpen) showPrompt(null);
    },
  });
  $('btn-chat').addEventListener('click', () => chat.open());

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
    const kbd = document.createElement('kbd');
    kbd.textContent = 'E';
    promptEl.replaceChildren(kbd, `${frame.item.type === 'video' ? 'Xem video' : 'Xem ảnh'}: ${frame.item.title || ''}`);
    promptEl.classList.remove('hidden');
  }

  // ---------- Camera ----------
  const camPos = new THREE.Vector3(8, 7, 16);
  const camLook = new THREE.Vector3(0, 3, 0);
  const wantPos = new THREE.Vector3();
  const wantLook = new THREE.Vector3();

  function creatorCamera(t) {
    const p = player.root.position;
    const len = Math.hypot(p.x, p.z) || 1;
    const tcx = -p.x / len, tcz = -p.z / len; // hướng về tâm hang
    const wide = window.innerWidth > 760;
    const dist = wide ? 4.6 : 5.4;
    wantPos.set(p.x + tcx * dist, 1.5, p.z + tcz * dist);
    // vector "phải" của camera = (tcz, 0, -tcx); dời điểm nhìn sang trái để nhân vật nằm bên phải panel
    const shift = wide ? 1.0 : 0;
    wantLook.set(p.x - tcz * shift, wide ? 1.0 : 0.35, p.z + tcx * shift);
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
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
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
