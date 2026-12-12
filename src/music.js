// Nhạc nền của hang: lặp vô hạn, mở dần lên khi vào hang, nhớ trạng thái tắt/bật trong cookie.

import { loadMuted, saveMuted } from './storage.js';

const NORMAL_VOLUME = 0.45;
const DUCKED_VOLUME = 0.06; // khi đang xem video có tiếng

export function createMusic(src) {
  if (!src) {
    return { start() {}, toggle() { return true; }, duck() {}, get muted() { return true; }, available: false };
  }

  const audio = new Audio(src);
  audio.loop = true;
  audio.preload = 'auto';
  audio.volume = 0;

  let muted = loadMuted();
  let ducked = false;
  let started = false;
  let fadeTimer = null;

  const target = () => (muted ? 0 : ducked ? DUCKED_VOLUME : NORMAL_VOLUME);

  function fadeTo(vol, ms = 1200) {
    clearInterval(fadeTimer);
    const from = audio.volume;
    const t0 = performance.now();
    fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      audio.volume = from + (vol - from) * k;
      if (k >= 1) {
        clearInterval(fadeTimer);
        if (vol === 0 && muted) audio.pause();
      }
    }, 40);
  }

  function play() {
    if (muted) return;
    audio.play().catch(() => {
      // trình duyệt chặn tự phát: thử lại ở lần bấm/phím tiếp theo
      const retry = () => audio.play().then(() => fadeTo(target())).catch(() => {});
      window.addEventListener('pointerdown', retry, { once: true });
      window.addEventListener('keydown', retry, { once: true });
    });
    fadeTo(target(), 2500);
  }

  return {
    available: true,
    get muted() {
      return muted;
    },
    /** gọi trong lúc người dùng vừa bấm (vào hang) để được phép phát âm thanh */
    start() {
      if (started) return;
      started = true;
      play();
    },
    toggle() {
      muted = !muted;
      saveMuted(muted);
      if (muted) fadeTo(0, 400);
      else if (started) play();
      return muted;
    },
    duck(on) {
      ducked = on;
      if (started && !muted) fadeTo(target(), 500);
    },
  };
}
