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
  const stick = { x: 0, y: 0 }; // cần gạt cảm ứng: x phải, y tới, độ lớn 0..1

  window.addEventListener('keydown', (e) => {
    if (isTyping(e)) return;
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    down.add(e.code);
    if (!e.repeat) pressed.add(e.code);
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => down.clear());

  // ---- Chuột / ngón tay trên canvas: kéo = xoay camera, chụm 2 ngón = zoom, chạm nhẹ = click ----
  const pointers = new Map(); // pointerId -> { x, y, moved, touch }
  let pinchDist = 0;
  let pinched = false; // đã chụm trong lần chạm này -> không tính là click

  const distance = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  dom.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0, touch: e.pointerType !== 'mouse' });
    dom.setPointerCapture(e.pointerId);
    if (pointers.size === 1) pinched = false;
    if (pointers.size === 2) {
      pinchDist = distance();
      pinched = true;
    }
  });
  dom.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    p.moved += Math.abs(dx) + Math.abs(dy);
    if (pointers.size >= 2) {
      const d = distance();
      wheel += (pinchDist - d) * 3.5; // chụm lại = zoom ra, banh ra = zoom vào
      pinchDist = d;
    } else {
      dragX += dx;
      dragY += dy;
    }
  });
  const end = (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    const limit = p.touch ? 12 : 6;
    if (e.type === 'pointerup' && !pinched && p.moved < limit) clicks.push({ x: e.clientX, y: e.clientY });
    if (pointers.size === 1) pinchDist = 0;
  };
  dom.addEventListener('pointerup', end);
  dom.addEventListener('pointercancel', end);
  dom.addEventListener('lostpointercapture', end);
  dom.addEventListener('wheel', (e) => {
    e.preventDefault();
    wheel += e.deltaY;
  }, { passive: false });
  dom.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    isDown: (...codes) => codes.some((c) => down.has(c)),
    wasPressed: (code) => pressed.has(code),
    /** nút ảo (vd. nút Nhảy trên điện thoại) */
    press(code) {
      pressed.add(code);
    },
    get stick() {
      return stick;
    },
    setStick(x, y) {
      stick.x = x;
      stick.y = y;
    },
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
      stick.x = stick.y = 0;
    },
  };
}
