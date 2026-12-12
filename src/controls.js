// Bàn phím + chuột/chạm. Gom sự kiện lại để vòng lặp game đọc mỗi khung hình.

const GAME_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

function isTyping(e) {
  const t = e.target;
  return t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
}

export function createInput(dom) {
  const down = new Set();
  const pressed = new Set();
  let dragX = 0, dragY = 0, wheel = 0;
  const clicks = [];
  let pointer = null;

  window.addEventListener('keydown', (e) => {
    if (isTyping(e)) return;
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    down.add(e.code);
    if (!e.repeat) pressed.add(e.code);
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => down.clear());

  dom.addEventListener('pointerdown', (e) => {
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
    dom.setPointerCapture(e.pointerId);
  });
  dom.addEventListener('pointermove', (e) => {
    if (!pointer || e.pointerId !== pointer.id) return;
    const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.moved += Math.abs(dx) + Math.abs(dy);
    dragX += dx;
    dragY += dy;
  });
  const end = (e) => {
    if (!pointer || e.pointerId !== pointer.id) return;
    if (pointer.moved < 6 && e.type === 'pointerup') clicks.push({ x: e.clientX, y: e.clientY });
    pointer = null;
  };
  dom.addEventListener('pointerup', end);
  dom.addEventListener('pointercancel', end);
  dom.addEventListener('wheel', (e) => {
    e.preventDefault();
    wheel += e.deltaY;
  }, { passive: false });
  dom.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    isDown: (...codes) => codes.some((c) => down.has(c)),
    wasPressed: (code) => pressed.has(code),
    takeDrag() {
      const d = { x: dragX, y: dragY };
      dragX = dragY = 0;
      return d;
    },
    takeWheel() {
      const w = wheel;
      wheel = 0;
      return w;
    },
    takeClicks() {
      return clicks.splice(0);
    },
    /** gọi cuối mỗi khung hình */
    endFrame() {
      pressed.clear();
    },
    reset() {
      down.clear();
      pressed.clear();
      clicks.length = 0;
      dragX = dragY = wheel = 0;
    },
  };
}
