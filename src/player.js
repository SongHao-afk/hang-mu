import * as THREE from 'three';
import { RUN_THRESHOLD } from './touch.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/** Điều khiển nhân vật góc nhìn thứ ba trong hang tròn. */
export class PlayerController {
  constructor({ minRadius, maxRadius, caveRadius }) {
    this.root = new THREE.Group();
    this.minR = minRadius;
    this.maxR = maxRadius;
    this.caveR = caveRadius;
    this.vel = new THREE.Vector3();
    this.vy = 0;
    this.onGround = true;
    this.facing = 0;
    this.yaw = 0;
    this.pitch = 0.28;
    this.dist = 5.5;
    this.moveAmount = 0;
  }

  /** Đặt nhân vật ở (x,z), quay mặt về tâm hang, camera đứng sau lưng. */
  spawn(x, z) {
    this.root.position.set(x, 0, z);
    this.vel.set(0, 0, 0);
    this.vy = 0;
    this.facing = Math.atan2(-x, -z);
    this.root.rotation.y = this.facing;
    this.yaw = this.facing + Math.PI;
  }

  update(dt, input) {
    const drag = input.takeDrag();
    this.yaw -= drag.x * 0.006;
    this.pitch = clamp(this.pitch + drag.y * 0.004, -0.15, 1.15);
    this.dist = clamp(this.dist * (1 + input.takeWheel() * 0.001), 2.5, 12);

    let fwd = (input.isDown('KeyW', 'ArrowUp') ? 1 : 0) - (input.isDown('KeyS', 'ArrowDown') ? 1 : 0);
    let str = (input.isDown('KeyD', 'ArrowRight') ? 1 : 0) - (input.isDown('KeyA', 'ArrowLeft') ? 1 : 0);
    let run = input.isDown('ShiftLeft', 'ShiftRight');
    let amount = 1; // cần gạt đẩy nhẹ thì đi chậm
    const stick = input.stick;
    if (stick && (stick.x || stick.y)) {
      const mag = Math.min(1, Math.hypot(stick.x, stick.y));
      fwd = stick.y;
      str = stick.x;
      amount = clamp(mag / 0.7, 0.35, 1);
      run = run || mag >= RUN_THRESHOLD;
    }
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    let mx = -s * fwd + c * str;
    let mz = -c * fwd - s * str;
    const len = Math.hypot(mx, mz);
    const speed = run ? 8 : 4.5 * amount;
    if (len > 0) {
      mx /= len;
      mz /= len;
      this.facing = lerpAngle(this.facing, Math.atan2(mx, mz), 1 - Math.exp(-dt * 12));
    }
    const k = 1 - Math.exp(-dt * 10);
    this.vel.x += ((len > 0 ? mx * speed : 0) - this.vel.x) * k;
    this.vel.z += ((len > 0 ? mz * speed : 0) - this.vel.z) * k;

    const p = this.root.position;
    p.x += this.vel.x * dt;
    p.z += this.vel.z * dt;

    if (input.wasPressed('Space') && this.onGround) {
      this.vy = 6.5;
      this.onGround = false;
    }
    this.vy -= 20 * dt;
    p.y += this.vy * dt;
    if (p.y <= 0) {
      p.y = 0;
      this.vy = 0;
      this.onGround = true;
    }

    // giữ trong hang, không đi vào cột lửa
    const r = Math.hypot(p.x, p.z);
    if (r > this.maxR) {
      p.x *= this.maxR / r;
      p.z *= this.maxR / r;
    } else if (r < this.minR) {
      if (r < 1e-4) p.z = this.minR;
      else {
        p.x *= this.minR / r;
        p.z *= this.minR / r;
      }
    }

    this.root.rotation.y = this.facing;
    this.moveAmount = Math.hypot(this.vel.x, this.vel.z) / 8;
  }

  /** Vị trí camera mong muốn (lùi lại nếu sắp xuyên qua vách). */
  cameraTarget(outPos, outLook) {
    const p = this.root.position;
    outLook.set(p.x, p.y + 1.5, p.z);
    let d = this.dist;
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    for (let i = 0; i < 12; i++) {
      const cx = outLook.x + Math.sin(this.yaw) * cp * d;
      const cz = outLook.z + Math.cos(this.yaw) * cp * d;
      if (Math.hypot(cx, cz) < this.caveR - 1.4 || i === 11) {
        outPos.set(cx, Math.max(0.4, outLook.y + sp * d), cz);
        break;
      }
      d *= 0.85;
    }
  }
}
