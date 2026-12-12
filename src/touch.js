// Điều khiển cảm ứng kiểu game MOBA: chạm vào nửa trái màn hình là cần gạt hiện ra
// ngay dưới ngón tay, kéo để đi (đẩy hết cỡ = chạy). Nút nhảy ở góc phải.
// Phần còn lại của màn hình (canvas) dùng để vuốt xoay camera / chụm 2 ngón để zoom.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const DEAD_ZONE = 0.12;
export const RUN_THRESHOLD = 0.92;

/** Máy có màn hình cảm ứng là chính (điện thoại, máy tính bảng). */
export function prefersTouch() {
  return matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && matchMedia('(hover: none)').matches);
}

export function createTouchControls(input, { zone, base, knob, jumpBtn }) {
  let active = null; // { id, ox, oy } — tâm cần gạt (toạ độ trong zone)

  const radius = () => base.offsetWidth / 2 || 60; // nửa đường kính đế
  const reach = () => radius() * 0.78; // núm đi xa nhất bao nhiêu px

  function placeBase(x, y) {
    base.style.left = `${x}px`;
    base.style.top = `${y}px`;
  }

  function rest() {
    const r = radius();
    const h = zone.clientHeight;
    placeBase(r + 26, h - r - 26);
    knob.style.transform = '';
    knob.classList.remove('run');
    base.classList.remove('active');
  }

  function release() {
    active = null;
    input.setStick(0, 0);
    rest();
  }

  function move(e) {
    const rect = zone.getBoundingClientRect();
    let dx = e.clientX - rect.left - active.ox;
    let dy = e.clientY - rect.top - active.oy;
    const max = reach();
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx *= max / len;
      dy *= max / len;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    let x = dx / max, y = -dy / max; // y dương = đi tới
    const mag = Math.hypot(x, y);
    if (mag < DEAD_ZONE) x = y = 0;
    knob.classList.toggle('run', mag >= RUN_THRESHOLD);
    input.setStick(x, y);
  }

  zone.addEventListener('pointerdown', (e) => {
    if (active) return;
    e.preventDefault();
    zone.setPointerCapture(e.pointerId);
    const rect = zone.getBoundingClientRect();
    const r = radius();
    // đặt đế cần gạt ngay chỗ ngón tay chạm (không để tràn ra ngoài vùng)
    const ox = clamp(e.clientX - rect.left, r + 6, rect.width - r - 6);
    const oy = clamp(e.clientY - rect.top, r + 6, rect.height - r - 6);
    active = { id: e.pointerId, ox, oy };
    placeBase(ox, oy);
    base.classList.add('active');
    move(e);
  });
  zone.addEventListener('pointermove', (e) => {
    if (active && e.pointerId === active.id) move(e);
  });
  const end = (e) => {
    if (active && e.pointerId === active.id) release();
  };
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', end);
  zone.addEventListener('lostpointercapture', end);
  zone.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('blur', () => active && release());

  jumpBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    input.press('Space');
    jumpBtn.classList.add('down');
  });
  const up = () => jumpBtn.classList.remove('down');
  jumpBtn.addEventListener('pointerup', up);
  jumpBtn.addEventListener('pointercancel', up);
  jumpBtn.addEventListener('pointerleave', up);
  jumpBtn.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('resize', () => !active && rest());
  rest();

  return {
    /** gọi khi HUD vừa hiện ra (lúc đó mới đo được kích thước vùng) */
    layout: () => (active ? null : rest()),
    release,
  };
}
