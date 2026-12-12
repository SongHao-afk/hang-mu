import * as THREE from 'three';

const flameVertex = /* glsl */ `
  uniform float uTime;
  uniform float uWobble;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    float h = uv.y;
    p.x += sin(p.y * 1.4 - uTime * 3.1) * uWobble * h;
    p.z += cos(p.y * 1.1 - uTime * 2.6) * uWobble * h;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const flameFragment = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uIntensity;
  uniform float uAlpha;
  uniform float uSeed;
  varying vec2 vUv;

  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
      f.z);
  }
  float fbm(vec3 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise3(p); p *= 2.03; a *= 0.5; }
    return v;
  }

  void main() {
    float h = vUv.y;
    float ang = vUv.x * 6.2831853;
    // toạ độ quanh trụ để không bị đường nối
    vec3 q = vec3(cos(ang) * 1.6 + uSeed, sin(ang) * 1.6, h * 4.0 - uTime * uSpeed);
    float n = fbm(q);
    // lưỡi lửa: nhiễu cộng với độ "gần đáy", trừ ngưỡng -> phần trên bị cắt thành từng lưỡi
    float flame = n * 1.3 + (1.0 - h) * 0.6 - 0.62;
    flame *= smoothstep(0.0, 0.05, h) * (1.0 - smoothstep(0.75, 1.0, h));
    float f = clamp(flame * 2.2, 0.0, 1.0);

    vec3 deep = vec3(0.55, 0.02, 0.0);
    vec3 mid = vec3(1.0, 0.32, 0.02);
    vec3 hot = vec3(1.0, 0.72, 0.28);
    vec3 col = mix(deep, mid, smoothstep(0.05, 0.5, f));
    col = mix(col, hot, smoothstep(0.8, 1.0, f));

    gl_FragColor = vec4(col * uIntensity, f * uAlpha);
  }
`;

export function makeFlameMaterial({ speed = 1.5, intensity = 1.5, alpha = 1, wobble = 0.15, seed = 0 } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: flameVertex,
    fragmentShader: flameFragment,
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: speed },
      uIntensity: { value: intensity },
      uAlpha: { value: alpha },
      uWobble: { value: wobble },
      uSeed: { value: seed },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export function makeGlowTexture() {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,200,120,0.6)');
  grad.addColorStop(1, 'rgba(255,80,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function flameCylinder(rBottom, rTop, height, mat) {
  const geo = new THREE.CylinderGeometry(rTop, rBottom, height, 40, 24, true);
  geo.translate(0, height / 2, 0);
  return new THREE.Mesh(geo, mat);
}

/** Cột lửa giữa hang: bệ đá + 3 lớp lửa + tàn lửa bay lên + ánh sáng chập chờn. */
export function createFirePillar(scene, { height = 13 } = {}) {
  const group = new THREE.Group();
  scene.add(group);
  const glowTex = makeGlowTexture();

  // bệ đá
  const stone = new THREE.MeshStandardMaterial({ color: '#2c2220', roughness: 0.9, flatShading: true });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.8, 0.9, 14), stone);
  base.position.y = 0.45;
  group.add(base);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.18, 6, 28), new THREE.MeshStandardMaterial({ color: '#8a0008', roughness: 0.6, emissive: '#5a0004' }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.9;
  group.add(rim);
  const lava = new THREE.Mesh(new THREE.CircleGeometry(2.1, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.45, 0.08) }));
  lava.rotation.x = -Math.PI / 2;
  lava.position.y = 0.91;
  group.add(lava);

  // các lớp lửa
  const layers = [
    { mesh: flameCylinder(2.0, 0.5, height, makeFlameMaterial({ speed: 1.1, intensity: 0.55, alpha: 0.5, wobble: 0.35, seed: 0 })) },
    { mesh: flameCylinder(1.35, 0.3, height * 0.85, makeFlameMaterial({ speed: 1.6, intensity: 0.65, alpha: 0.6, wobble: 0.25, seed: 3.7 })) },
    { mesh: flameCylinder(0.7, 0.12, height * 0.6, makeFlameMaterial({ speed: 2.3, intensity: 0.9, alpha: 0.75, wobble: 0.12, seed: 9.1 })) },
  ];
  for (const l of layers) {
    l.mesh.position.y = 0.85;
    group.add(l.mesh);
  }

  // quầng sáng giả bloom
  const haze = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ff5a1a', blending: THREE.AdditiveBlending, transparent: true, opacity: 0.12, depthWrite: false }));
  haze.scale.set(9, 14, 1);
  haze.position.y = 5;
  group.add(haze);

  // tàn lửa
  const N = 600;
  const positions = new Float32Array(N * 3);
  const speeds = new Float32Array(N);
  const phases = new Float32Array(N);
  const resetEmber = (i, randomY) => {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 1.8;
    positions[i * 3] = Math.cos(a) * r;
    positions[i * 3 + 1] = randomY ? Math.random() * height * 1.2 : 0.9;
    positions[i * 3 + 2] = Math.sin(a) * r;
    speeds[i] = 1.5 + Math.random() * 3.5;
    phases[i] = Math.random() * 10;
  };
  for (let i = 0; i < N; i++) resetEmber(i, true);
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const embers = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({ map: glowTex, size: 0.18, color: new THREE.Color(2.2, 0.8, 0.2), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })
  );
  embers.frustumCulled = false;
  group.add(embers);

  // ánh sáng
  const light = new THREE.PointLight('#ff7a2e', 140, 0, 1.45);
  light.position.set(0, 3.5, 0);
  group.add(light);
  const lightLow = new THREE.PointLight('#ff3a12', 30, 14, 1.8);
  lightLow.position.set(0, 1.2, 0);
  group.add(lightLow);

  function update(t, dt) {
    for (const l of layers) l.mesh.material.uniforms.uTime.value = t;
    const flicker = 0.82 + Math.sin(t * 13.1) * 0.06 + Math.sin(t * 7.3 + 1.2) * 0.07 + Math.sin(t * 23.7) * 0.05;
    light.intensity = 140 * flicker;
    lightLow.intensity = 30 * (0.9 + Math.sin(t * 17) * 0.1);
    haze.material.opacity = 0.1 + flicker * 0.03;

    for (let i = 0; i < N; i++) {
      const k = i * 3;
      positions[k + 1] += speeds[i] * dt;
      positions[k] += Math.sin(t * 2 + phases[i]) * dt * 0.6;
      positions[k + 2] += Math.cos(t * 1.7 + phases[i]) * dt * 0.6;
      if (positions[k + 1] > height * 1.25) resetEmber(i, false);
    }
    emberGeo.attributes.position.needsUpdate = true;
  }

  return { group, update, glowTex };
}

/** Đuốc nhỏ gắn trên vách. */
export function createTorch(glowTex) {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.7, 6), new THREE.MeshStandardMaterial({ color: '#3b2414', roughness: 1 }));
  g.add(stick);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.08, 0.16, 8), new THREE.MeshStandardMaterial({ color: '#2a2a2a', metalness: 0.5, roughness: 0.6 }));
  cup.position.y = 0.38;
  g.add(cup);
  const mat = makeFlameMaterial({ speed: 2.4, intensity: 2.5, alpha: 1, wobble: 0.04, seed: Math.random() * 20 });
  const flame = flameCylinder(0.12, 0.02, 0.75, mat);
  flame.position.y = 0.42;
  g.add(flame);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ff6a2a', blending: THREE.AdditiveBlending, transparent: true, opacity: 0.55, depthWrite: false }));
  glow.scale.set(1.4, 1.6, 1);
  glow.position.y = 0.7;
  g.add(glow);
  return { group: g, material: mat };
}
