/* =====================================================================
   10 渲染器 / 相机 / 基础灯光 / 程序化 Canvas 纹理与材质
   ===================================================================== */
// UPGRADE module 1: MSAA off (SMAA handles AA), ACES output pipeline, PCFSoft shadows (no VSM)
const renderer = new THREE.WebGLRenderer({ canvas: dom.canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// NOTE: r185 deprecates PCFSoftShadowMap and maps it to its new Vogel-disk PCFShadowMap; shadow.radius still softens it.

const scene = new THREE.Scene();
const FOG_COLOR = 0x0a131a;
scene.background = new THREE.Color(FOG_COLOR);
scene.fog = new THREE.FogExp2(FOG_COLOR, 0.0165);

const camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.045, 190);
camera.rotation.order = 'YXZ';
scene.add(camera);

/* 基础环境光：冷色月光 + 半球光。阴影视锥由手电提供。 */
const hemiLight = new THREE.HemisphereLight(0x506a7e, 0x0a110e, 0.62);
scene.add(hemiLight);
const moonLight = new THREE.DirectionalLight(0xa5c0e0, 1.25);
moonLight.position.set(-32, 46, 18);
scene.add(moonLight);
scene.add(moonLight.target);
const BASE_HEMI = hemiLight.intensity;
const BASE_MOON = moonLight.intensity;

/* 玩家手电筒 */
const flashlight = new THREE.SpotLight(0xd5e5ff, 62, 32, Math.PI * 0.235, 0.58, 1.35);
flashlight.position.set(0.14, -0.14, 0.02);
flashlight.castShadow = true;
// UPGRADE module 1: 单一手电阴影 768² 足够提供接触阴影；比 1024² 更轻，后处理链受益
flashlight.shadow.mapSize.set(768, 768);
flashlight.shadow.camera.near = 0.25;
flashlight.shadow.camera.far = 32;
flashlight.shadow.bias = -0.0007;
flashlight.shadow.normalBias = 0.035;
flashlight.shadow.radius = 2.2;
camera.add(flashlight);
const flashlightTarget = new THREE.Object3D();
flashlightTarget.position.set(0, 0, -1);
camera.add(flashlightTarget);
flashlight.target = flashlightTarget;

/* 枪口闪光（开火瞬间短暂照亮环境） */
const muzzleLight = new THREE.PointLight(0xffc27a, 0, 11, 2);
muzzleLight.position.set(0.24, -0.24, -0.9);
camera.add(muzzleLight);
let muzzleLightT = 0;

/* 屋顶停机坪信标（发送求援后亮起） */
const helipadBeacon = new THREE.PointLight(0x7ff0b5, 0, 19, 2);
helipadBeacon.position.set(-3.5, 9.7, 0.5);
scene.add(helipadBeacon);

/* ---------------- Canvas 程序化纹理工具 ---------------- */
const MAX_ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = MAX_ANISO;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function speckle(ctx, w, h, rnd, n, maxSize, maxAlpha, dark = true) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * maxAlpha;
    ctx.fillStyle = dark ? `rgba(8,12,13,${a})` : `rgba(235,238,228,${a})`;
    const s = 1 + rnd() * maxSize;
    ctx.fillRect(rnd() * w, rnd() * h, s, s);
  }
}
function blotches(ctx, w, h, rnd, n, rMin, rMax, alpha, tint = '8,18,16') {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, r = rMin + rnd() * (rMax - rMin);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${tint},${alpha * (0.5 + rnd() * 0.5)})`);
    g.addColorStop(0.7, `rgba(${tint},${alpha * 0.35})`);
    g.addColorStop(1, `rgba(${tint},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
function cracks(ctx, w, h, rnd, n, alpha = 0.32) {
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    let x = rnd() * w, y = rnd() * h;
    ctx.beginPath(); ctx.moveTo(x, y);
    const steps = 4 + Math.floor(rnd() * 7);
    for (let s = 0; s < steps; s++) {
      x += (rnd() - 0.5) * 34; y += 8 + rnd() * 26;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(12,15,15,${alpha * (0.5 + rnd() * 0.5)})`;
    ctx.lineWidth = 0.6 + rnd() * 1.1;
    ctx.stroke();
  }
}
function verticalStains(ctx, w, h, rnd, n, tint = '20,28,24') {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, len = h * (0.2 + rnd() * 0.7), wd = 2 + rnd() * 10;
    const g = ctx.createLinearGradient(0, 0, 0, len);
    g.addColorStop(0, `rgba(${tint},${0.12 + rnd() * 0.2})`);
    g.addColorStop(1, `rgba(${tint},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x, rnd() * h * 0.25, wd, len);
  }
}

/* 墙面：磨损的灰绿石膏/涂料 */
const wallTexture = canvasTex(512, 512, (ctx, w, h) => {
  const rnd = mulberry32(101);
  ctx.fillStyle = '#818b89'; ctx.fillRect(0, 0, w, h);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(28,40,38,0.20)'); grad.addColorStop(0.45, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(16,24,21,0.34)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  blotches(ctx, w, h, rnd, 20, 24, 105, 0.1, '34,44,38');
  speckle(ctx, w, h, rnd, 4200, 2.2, 0.12, true);
  speckle(ctx, w, h, rnd, 1800, 1.7, 0.10, false);
  verticalStains(ctx, w, h, rnd, 22);
  cracks(ctx, w, h, rnd, 7, 0.28);
  // 剥落的漆皮
  for (let i = 0; i < 11; i++) {
    const x = rnd() * w, y = rnd() * h, rw = 5 + rnd() * 17, rh = 3 + rnd() * 9;
    ctx.fillStyle = 'rgba(60,68,64,0.2)';
    ctx.beginPath(); ctx.ellipse(x, y, rw, rh, rnd() * 3, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(200,204,192,0.06)'; ctx.lineWidth = 1; ctx.stroke();
  }
  // 细接缝
  ctx.fillStyle = 'rgba(20,28,26,0.18)';
  ctx.fillRect(0, h * 0.5 - 1, w, 2);
});

/* 地下室墙面：更暗的混凝土与霉斑 */
const basementWallTexture = canvasTex(512, 512, (ctx, w, h) => {
  const rnd = mulberry32(202);
  ctx.fillStyle = '#4f5856'; ctx.fillRect(0, 0, w, h);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(10,18,15,0.34)'); grad.addColorStop(0.6, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(8,14,11,0.45)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  blotches(ctx, w, h, rnd, 34, 18, 95, 0.28, '25,42,30');
  blotches(ctx, w, h, rnd, 12, 15, 60, 0.2, '10,16,15');
  speckle(ctx, w, h, rnd, 4500, 2, 0.16, true);
  verticalStains(ctx, w, h, rnd, 28, '18,30,20');
  cracks(ctx, w, h, rnd, 11, 0.4);
  // 模板缝
  ctx.fillStyle = 'rgba(6,10,9,0.32)';
  for (let y = 128; y < h; y += 170) ctx.fillRect(0, y, w, 2);
  for (let x = 170; x < w; x += 190) ctx.fillRect(x, 0, 1.5, h);
});

/* 地砖：脏污的水磨石 */
const tileTexture = canvasTex(512, 512, (ctx, w, h) => {
  const rnd = mulberry32(303);
  ctx.fillStyle = '#4f5c5f'; ctx.fillRect(0, 0, w, h);
  const n = 2, sz = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    ctx.fillStyle = (i + j) % 2 ? '#566467' : '#465356';
    ctx.fillRect(i * sz + 3, j * sz + 3, sz - 6, sz - 6);
    // 水磨石斑点
    for (let k = 0; k < 430; k++) {
      const cs = ['#768385', '#2c3638', '#8d9998', '#3c494b'];
      ctx.fillStyle = cs[Math.floor(rnd() * cs.length)];
      ctx.globalAlpha = 0.2 + rnd() * 0.25;
      const s = 1 + rnd() * 4;
      ctx.fillRect(i * sz + 4 + rnd() * (sz - 8), j * sz + 4 + rnd() * (sz - 8), s, s);
    }
    ctx.globalAlpha = 1;
  }
  blotches(ctx, w, h, rnd, 16, 25, 110, 0.26, '12,18,16');
  speckle(ctx, w, h, rnd, 2200, 2, 0.16, true);
  ctx.strokeStyle = 'rgba(10,14,14,0.55)'; ctx.lineWidth = 4;
  for (let i = 0; i <= n; i++) {
    ctx.beginPath(); ctx.moveTo(i * sz, 0); ctx.lineTo(i * sz, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * sz); ctx.lineTo(w, i * sz); ctx.stroke();
  }
  // 裂缝
  cracks(ctx, w, h, rnd, 6, 0.35);
});

/* 地下室混凝土地面 */
const concreteFloorTexture = canvasTex(512, 512, (ctx, w, h) => {
  const rnd = mulberry32(404);
  ctx.fillStyle = '#565d5c'; ctx.fillRect(0, 0, w, h);
  blotches(ctx, w, h, rnd, 36, 25, 130, 0.3, '16,22,21');
  blotches(ctx, w, h, rnd, 16, 20, 80, 0.2, '50,60,55');
  speckle(ctx, w, h, rnd, 5200, 2.4, 0.2, true);
  speckle(ctx, w, h, rnd, 1800, 2, 0.12, false);
  cracks(ctx, w, h, rnd, 12, 0.45);
  ctx.fillStyle = 'rgba(8,12,11,0.25)';
  for (let y = 170; y < h; y += 256) ctx.fillRect(0, y, w, 2);
  // 油渍般的暗斑
  for (let i = 0; i < 7; i++) {
    const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 45;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(6,9,9,0.4)'); g.addColorStop(0.7, 'rgba(6,9,9,0.18)'); g.addColorStop(1, 'rgba(6,9,9,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
});

/* 天花板：吸音板与漏水渍 */
const ceilingTexture = canvasTex(512, 512, (ctx, w, h) => {
  const rnd = mulberry32(505);
  ctx.fillStyle = '#69716f'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    ctx.fillStyle = (i + j) % 2 ? '#606967' : '#6b7472';
    ctx.fillRect(i * 128 + 2, j * 128 + 2, 124, 124);
    speckle(ctx, w, h, rnd, 40, 1.5, 0.08, true);
  }
  ctx.strokeStyle = 'rgba(20,26,25,0.55)'; ctx.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath(); ctx.moveTo(i * 128, 0); ctx.lineTo(i * 128, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * 128); ctx.lineTo(w, i * 128); ctx.stroke();
  }
  blotches(ctx, w, h, rnd, 13, 22, 80, 0.32, '42,38,22');
  cracks(ctx, w, h, rnd, 4, 0.25);
});

/* 金属：拉丝划痕与锈 */
const metalTexture = canvasTex(256, 256, (ctx, w, h) => {
  const rnd = mulberry32(606);
  ctx.fillStyle = '#5f6869'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 1800; i++) {
    ctx.strokeStyle = rnd() > 0.5 ? `rgba(220,228,222,${0.03 + rnd() * 0.07})` : `rgba(10,14,14,${0.04 + rnd() * 0.1})`;
    ctx.lineWidth = 0.5 + rnd();
    const y = rnd() * h, x = rnd() * w, len = 10 + rnd() * 80;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + (rnd() - 0.5) * 2); ctx.stroke();
  }
  blotches(ctx, w, h, rnd, 12, 8, 40, 0.36, '96,54,24');
  speckle(ctx, w, h, rnd, 1400, 2, 0.16, true);
});

/* 深色金属（门框/栏杆/武器） */
const darkMetalTexture = canvasTex(256, 256, (ctx, w, h) => {
  const rnd = mulberry32(616);
  ctx.fillStyle = '#343d3f'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    ctx.strokeStyle = rnd() > 0.5 ? `rgba(190,200,198,${0.03 + rnd() * 0.07})` : `rgba(0,0,0,${0.05 + rnd() * 0.12})`;
    ctx.lineWidth = 0.6 + rnd();
    const y = rnd() * h, x = rnd() * w, len = 8 + rnd() * 50;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + (rnd() - 0.5) * 2); ctx.stroke();
  }
  blotches(ctx, w, h, rnd, 8, 6, 30, 0.34, '100,55,24');
});

/* 木头：深色门板与家具 */
const woodTexture = canvasTex(256, 256, (ctx, w, h) => {
  const rnd = mulberry32(707);
  ctx.fillStyle = '#5a4633'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 150; i++) {
    const y = rnd() * h;
    ctx.strokeStyle = rnd() > 0.45 ? `rgba(26,17,10,${0.1 + rnd() * 0.22})` : `rgba(151,115,75,${0.05 + rnd() * 0.16})`;
    ctx.lineWidth = 0.6 + rnd() * 2.2;
    ctx.beginPath(); ctx.moveTo(0, y);
    for (let x = 0; x <= w; x += 32) ctx.lineTo(x, y + Math.sin((x + i * 19) * 0.035) * (2 + rnd() * 3));
    ctx.stroke();
  }
  for (let x = 64; x < w; x += 64) { ctx.fillStyle = 'rgba(18,12,8,0.45)'; ctx.fillRect(x, 0, 2, h); }
  blotches(ctx, w, h, rnd, 6, 10, 35, 0.26, '20,14,9');
});

/* 室外植被 / 地面 */
const grassTexture = canvasTex(512, 512, (ctx, w, h) => {
  const rnd = mulberry32(808);
  ctx.fillStyle = '#27361f'; ctx.fillRect(0, 0, w, h);
  blotches(ctx, w, h, rnd, 30, 25, 110, 0.28, '10,18,8');
  blotches(ctx, w, h, rnd, 18, 15, 70, 0.18, '56,62,32');
  for (let i = 0; i < 7000; i++) {
    const x = rnd() * w, y = rnd() * h, len = 2 + rnd() * 6;
    const green = 50 + Math.floor(rnd() * 52);
    ctx.strokeStyle = `rgba(${22 + Math.floor(rnd() * 24)},${green},${18 + Math.floor(rnd() * 18)},${0.2 + rnd() * 0.32})`;
    ctx.lineWidth = 0.8 + rnd();
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * 4, y - len); ctx.stroke();
  }
  speckle(ctx, w, h, rnd, 1800, 2.2, 0.16, true);
});
const dirtTexture = canvasTex(512, 512, (ctx, w, h) => {
  const rnd = mulberry32(909);
  ctx.fillStyle = '#443f35'; ctx.fillRect(0, 0, w, h);
  blotches(ctx, w, h, rnd, 30, 20, 100, 0.3, '20,18,14');
  blotches(ctx, w, h, rnd, 16, 10, 50, 0.2, '104,94,77');
  for (let i = 0; i < 320; i++) {
    const x = rnd() * w, y = rnd() * h, r = 2 + rnd() * 6;
    ctx.fillStyle = `rgba(${120 + rnd() * 50},${112 + rnd() * 45},${95 + rnd() * 40},${0.16 + rnd() * 0.25})`;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * (0.6 + rnd() * 0.6), rnd() * 3, 0, TAU); ctx.fill();
  }
  speckle(ctx, w, h, rnd, 2600, 2.4, 0.24, true);
  cracks(ctx, w, h, rnd, 12, 0.3);
});
const barkTexture = canvasTex(256, 256, (ctx, w, h) => {
  const rnd = mulberry32(1001);
  ctx.fillStyle = '#3f3a2c'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 130; i++) {
    const x = rnd() * w;
    ctx.strokeStyle = rnd() > 0.5 ? `rgba(14,12,8,${0.25 + rnd() * 0.3})` : `rgba(104,94,70,${0.08 + rnd() * 0.16})`;
    ctx.lineWidth = 1 + rnd() * 3;
    ctx.beginPath(); ctx.moveTo(x, 0);
    for (let y = 0; y <= h; y += 24) ctx.lineTo(x + Math.sin(y * 0.05 + i) * 4, y);
    ctx.stroke();
  }
  blotches(ctx, w, h, rnd, 10, 8, 30, 0.26, '28,36,20');
});
const foliageTexture = canvasTex(256, 256, (ctx, w, h) => {
  const rnd = mulberry32(1101);
  ctx.fillStyle = '#1d3220'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * w, y = rnd() * h, r = 3 + rnd() * 12;
    const g = 45 + Math.floor(rnd() * 62);
    ctx.fillStyle = `rgba(${18 + Math.floor(rnd() * 28)},${g},${22 + Math.floor(rnd() * 26)},${0.35 + rnd() * 0.4})`;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.55, rnd() * TAU, 0, TAU); ctx.fill();
  }
  speckle(ctx, w, h, rnd, 1000, 3, 0.22, true);
});
const hedgeTexture = canvasTex(256, 256, (ctx, w, h) => {
  const rnd = mulberry32(1151);
  ctx.fillStyle = '#1a2b18'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * w, y = rnd() * h;
    ctx.fillStyle = `rgba(${20 + Math.floor(rnd() * 34)},${44 + Math.floor(rnd() * 58)},${22 + Math.floor(rnd() * 26)},${0.3 + rnd() * 0.4})`;
    ctx.beginPath(); ctx.ellipse(x, y, 2 + rnd() * 5, 1 + rnd() * 3, rnd() * TAU, 0, TAU); ctx.fill();
  }
  speckle(ctx, w, h, rnd, 1200, 2, 0.3, true);
});
const rustTexture = canvasTex(256, 256, (ctx, w, h) => {
  const rnd = mulberry32(1201);
  ctx.fillStyle = '#5b3f2a'; ctx.fillRect(0, 0, w, h);
  blotches(ctx, w, h, rnd, 40, 10, 50, 0.42, '32,18,8');
  blotches(ctx, w, h, rnd, 22, 8, 32, 0.3, '134,78,32');
  speckle(ctx, w, h, rnd, 2600, 3, 0.25, true);
});
const hazardTexture = canvasTex(256, 64, (ctx, w, h) => {
  ctx.fillStyle = '#c9a344'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#161816';
  for (let x = -h; x < w + h; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + 24, 0); ctx.lineTo(x + 48, 0); ctx.lineTo(x + 24, h); ctx.closePath(); ctx.fill();
  }
  const rnd = mulberry32(1202);
  blotches(ctx, w, h, rnd, 12, 8, 32, 0.45, '14,14,12');
  speckle(ctx, w, h, rnd, 400, 3, 0.28, true);
});
const dappleTexture = canvasTex(512, 512, (ctx, w, h) => {
  // 树叶摇曳产生的斑驳树影（运行时由半透明贴花缓慢移动/旋转）
  const rnd = mulberry32(1301);
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.08, w / 2, h / 2, w * 0.5);
  g.addColorStop(0, 'rgba(0,0,0,0.6)'); g.addColorStop(0.65, 'rgba(0,0,0,0.4)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 90; i++) {
    const x = rnd() * w, y = rnd() * h, r = 8 + rnd() * 32;
    ctx.fillStyle = `rgba(0,0,0,${0.3 + rnd() * 0.55})`;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * (0.35 + rnd() * 0.4), rnd() * TAU, 0, TAU); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
});
const flashTexture = canvasTex(128, 128, (ctx, w, h) => {
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(255,250,225,1)'); g.addColorStop(0.25, 'rgba(255,214,132,0.95)');
  g.addColorStop(0.6, 'rgba(255,150,60,0.35)'); g.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(255,235,180,0.85)'; ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + 0.3;
    ctx.beginPath(); ctx.moveTo(w / 2, h / 2); ctx.lineTo(w / 2 + Math.cos(a) * 62, h / 2 + Math.sin(a) * 62); ctx.stroke();
  }
});

/* 屏幕画面：旧式 CRT 终端 */
function makeMonitorTexture(variant) {
  return canvasTex(256, 256, (ctx, w, h) => {
    const rnd = mulberry32(1400 + variant * 17);
    ctx.fillStyle = variant === 2 ? '#07140d' : '#06111a'; ctx.fillRect(0, 0, w, h);
    const green = variant === 2 ? '#8df0a4' : '#8dcbd7';
    ctx.fillStyle = green; ctx.globalAlpha = 0.85;
    ctx.font = 'bold 17px Consolas, monospace';
    const headers = ['SYS: SECURITY GRID', 'IN-GEN BIOS v2.4', 'POWER BUS MONITOR', 'EVAC UPLINK / STANDBY'];
    ctx.fillText(headers[variant % headers.length], 14, 28);
    ctx.globalAlpha = 0.55;
    ctx.font = '12px Consolas, monospace';
    for (let y = 48; y < h - 30; y += 16) {
      if (rnd() < 0.18) continue;
      let line = '';
      const len = 8 + Math.floor(rnd() * 24);
      const chars = variant % 2 ? '0123456789ABCDEF#/:. ' : '[]{}<>/\\|=+-*SECURE ';
      for (let i = 0; i < len; i++) line += chars[Math.floor(rnd() * chars.length)];
      ctx.fillText(line, 14, y);
    }
    ctx.globalAlpha = 0.35;
    for (let y = 0; y < h; y += 4) { ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(0, y, w, 1.5); }
    const g = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.7);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.72)');
    ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    if (rnd() < 0.5) {
      ctx.fillStyle = 'rgba(255,90,70,0.8)';
      ctx.fillRect(14, h - 24, 8, 8);
      ctx.font = 'bold 12px Consolas, monospace';
      ctx.fillText('NO SIGNAL', 30, h - 16);
    }
  });
}
const monitorTextures = [0, 1, 2, 3].map(makeMonitorTexture);

/* 直升机停机坪（透明外部，带磨损的黄色标记） */
const helipadTexture = canvasTex(1024, 1024, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2;
  ctx.fillStyle = 'rgba(20,25,24,0.94)';
  ctx.beginPath(); ctx.arc(cx, cy, 470, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(199,166,74,0.92)'; ctx.lineWidth = 22;
  ctx.beginPath(); ctx.arc(cx, cy, 415, 0, TAU); ctx.stroke();
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(cx, cy, 330, 0, TAU); ctx.stroke();
  // H
  ctx.fillStyle = 'rgba(206,174,86,0.92)';
  ctx.fillRect(cx - 165, cy - 170, 52, 340);
  ctx.fillRect(cx + 113, cy - 170, 52, 340);
  ctx.fillRect(cx - 113, cy - 26, 226, 52);
  ctx.font = 'bold 46px Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('EVAC 01', cx, cy + 310);
  ctx.font = '28px Consolas, monospace';
  ctx.fillText('JURASSIC PARK', cx, cy - 300);
  // 磨损与裂纹
  const rnd = mulberry32(1500);
  ctx.globalCompositeOperation = 'destination-out';
  speckle(ctx, w, h, rnd, 2800, 10, 0.5, true);
  for (let i = 0; i < 22; i++) {
    ctx.strokeStyle = `rgba(0,0,0,${0.35 + rnd() * 0.4})`;
    ctx.lineWidth = 1 + rnd() * 3;
    let x = cx + (rnd() - 0.5) * 700, y = cy + (rnd() - 0.5) * 700;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) { x += (rnd() - 0.5) * 60; y += (rnd() - 0.5) * 60; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
});
helipadTexture.wrapS = helipadTexture.wrapT = THREE.ClampToEdgeWrapping;

/* 文字标牌纹理 */
function signTexture(main, sub = '', opts = {}) {
  const W = opts.w || 512, H = opts.h || 160;
  const bg = opts.bg || '#182022';
  const fg = opts.fg || '#ddd6c3';
  const subFg = opts.subFg || '#93a19f';
  const t = canvasTex(W, H, (ctx, w, h) => {
    if (bg !== 'transparent') {
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(255,255,255,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.25)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    } else ctx.clearRect(0, 0, w, h);
    const rnd = mulberry32(1600 + main.length * 13);
    if (opts.border !== false) {
      ctx.strokeStyle = opts.borderColor || 'rgba(220,215,196,0.3)';
      ctx.lineWidth = Math.max(3, Math.round(h * 0.022));
      ctx.strokeRect(ctx.lineWidth, ctx.lineWidth, w - ctx.lineWidth * 2, h - ctx.lineWidth * 2);
    }
    let mainSize = sub ? Math.round(h * 0.42) : Math.round(h * 0.5);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = fg;
    let font = `${opts.weight || 'bold'} ${mainSize}px ${opts.font || '"Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif'}`;
    ctx.font = font;
    while (ctx.measureText(main).width > w * 0.86 && mainSize > 12) { mainSize -= 2; ctx.font = `${opts.weight || 'bold'} ${mainSize}px ${opts.font || '"Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif'}`; }
    ctx.fillText(main, w / 2, sub ? h * 0.4 : h * 0.5);
    if (sub) {
      let subSize = Math.round(h * 0.19);
      ctx.font = `${opts.subWeight || '600'} ${subSize}px ${opts.subFont || 'Consolas,"Microsoft YaHei",monospace'}`;
      while (ctx.measureText(sub).width > w * 0.86 && subSize > 9) { subSize -= 1; ctx.font = `${opts.subWeight || '600'} ${subSize}px ${opts.subFont || 'Consolas,"Microsoft YaHei",monospace'}`; }
      ctx.fillStyle = subFg;
      ctx.fillText(sub, w / 2, h * 0.74);
    }
    // 标牌污渍与划痕
    blotches(ctx, w, h, rnd, 6, 8, 50, 0.2, '10,14,13');
    speckle(ctx, w, h, rnd, 350, 2, 0.16, true);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) { const x = rnd() * w, y = rnd() * h; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 20 + rnd() * 60, y - 4 + rnd() * 8); ctx.stroke(); }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/* 场景安全出口 / 高压警示牌 */
const exitSignTexture = canvasTex(256, 96, (ctx, w, h) => {
  ctx.fillStyle = '#0e2418'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#79e2a6'; ctx.lineWidth = 5; ctx.strokeRect(5, 5, w - 10, h - 10);
  ctx.fillStyle = '#a9f5c6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 42px "Microsoft YaHei",sans-serif'; ctx.fillText('安全出口', w / 2 - 24, h / 2 - 4);
  ctx.font = 'bold 16px Consolas,monospace'; ctx.fillText('EXIT', w / 2 - 24, h / 2 + 28);
  // 箭头
  ctx.beginPath(); ctx.moveTo(w - 66, h / 2); ctx.lineTo(w - 30, h / 2); ctx.lineTo(w - 42, h / 2 - 14); ctx.moveTo(w - 30, h / 2); ctx.lineTo(w - 42, h / 2 + 14);
  ctx.strokeStyle = '#a9f5c6'; ctx.lineWidth = 6; ctx.stroke();
});
exitSignTexture.wrapS = exitSignTexture.wrapT = THREE.ClampToEdgeWrapping;

const dangerSignTexture = canvasTex(512, 180, (ctx, w, h) => {
  ctx.fillStyle = '#b08b2e'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#14150f';
  for (let x = -h; x < w + h; x += 70) {
    ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + 35, 0); ctx.lineTo(x + 70, 0); ctx.lineTo(x + 35, h); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#b08b2e'; ctx.fillRect(28, 28, w - 56, h - 56);
  ctx.fillStyle = '#14150f'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 60px "Microsoft YaHei",sans-serif'; ctx.fillText('高压危险', w / 2, 76);
  ctx.font = 'bold 24px Consolas,monospace'; ctx.fillText('HIGH VOLTAGE · AUTHORIZED ONLY', w / 2, 128);
  const rnd = mulberry32(1650); blotches(ctx, w, h, rnd, 12, 15, 70, 0.35, '26,20,10');
});
dangerSignTexture.wrapS = dangerSignTexture.wrapT = THREE.ClampToEdgeWrapping;

/* 渲染器尺寸 */
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(w, h, false);
  if (typeof resizePostFX === 'function') resizePostFX();
}
window.addEventListener('resize', onResize);

/* ---------------- 材质库 ---------------- */
function cloneTile(tex, rx, ry) {
  const t = tex.clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return t;
}

const MAT = {
  wall: new THREE.MeshStandardMaterial({ map: wallTexture, roughness: 0.94, metalness: 0.02, color: 0xcdd4cf }),
  wallHall: new THREE.MeshStandardMaterial({ map: wallTexture, roughness: 0.93, metalness: 0.02, color: 0xd8d3c2 }),
  wallF2: new THREE.MeshStandardMaterial({ map: wallTexture, roughness: 0.94, metalness: 0.02, color: 0xb3c1c2 }),
  wallBasement: new THREE.MeshStandardMaterial({ map: basementWallTexture, roughness: 0.97, metalness: 0.0, color: 0xc4cbc7 }),
  concrete: new THREE.MeshStandardMaterial({ map: basementWallTexture, roughness: 0.96, metalness: 0.0, color: 0x9fa8a4 }),
  concreteLight: new THREE.MeshStandardMaterial({ map: wallTexture, roughness: 0.95, metalness: 0.0, color: 0xa4aca8 }),
  floorTile: new THREE.MeshStandardMaterial({ map: tileTexture, roughness: 0.72, metalness: 0.06, color: 0xd0d5d3 }),
  floorConcrete: new THREE.MeshStandardMaterial({ map: concreteFloorTexture, roughness: 0.86, metalness: 0.05, color: 0xc4c8c4 }),
  floorKitchen: new THREE.MeshStandardMaterial({ map: tileTexture, roughness: 0.68, metalness: 0.08, color: 0xd2cfc4 }),
  floorLab: new THREE.MeshStandardMaterial({ map: tileTexture, roughness: 0.65, metalness: 0.08, color: 0xaebfbd }),
  floorShed: new THREE.MeshStandardMaterial({ map: concreteFloorTexture, roughness: 0.9, metalness: 0.03, color: 0xbfc1b8 }),
  ceiling: new THREE.MeshStandardMaterial({ map: ceilingTexture, roughness: 0.97, metalness: 0.0, color: 0xb8bfbb }),
  ceilingConcrete: new THREE.MeshStandardMaterial({ map: basementWallTexture, roughness: 0.97, metalness: 0.0, color: 0x9ba39f }),
  metal: new THREE.MeshStandardMaterial({ map: metalTexture, roughness: 0.58, metalness: 0.62, color: 0xb7bfbe }),
  metalDark: new THREE.MeshStandardMaterial({ map: darkMetalTexture, roughness: 0.6, metalness: 0.55, color: 0xbfc6c5 }),
  metalWhite: new THREE.MeshStandardMaterial({ map: metalTexture, roughness: 0.55, metalness: 0.32, color: 0xd8dbd4 }),
  metalRust: new THREE.MeshStandardMaterial({ map: rustTexture, roughness: 0.88, metalness: 0.25, color: 0xc6b09c }),
  metalRed: new THREE.MeshStandardMaterial({ map: metalTexture, roughness: 0.62, metalness: 0.35, color: 0x9b3c32 }),
  metalGreen: new THREE.MeshStandardMaterial({ map: metalTexture, roughness: 0.62, metalness: 0.35, color: 0x3f6d5e }),
  metalBlue: new THREE.MeshStandardMaterial({ map: metalTexture, roughness: 0.58, metalness: 0.42, color: 0x3f5d73 }),
  wood: new THREE.MeshStandardMaterial({ map: woodTexture, roughness: 0.78, metalness: 0.02, color: 0xc7b49b }),
  woodDark: new THREE.MeshStandardMaterial({ map: woodTexture, roughness: 0.82, metalness: 0.02, color: 0x8a7a69 }),
  doorWood: new THREE.MeshStandardMaterial({ map: woodTexture, roughness: 0.72, metalness: 0.04, color: 0xb29a7c }),
  doorMetal: new THREE.MeshStandardMaterial({ map: metalTexture, roughness: 0.55, metalness: 0.55, color: 0x9aa3a1 }),
  doorLocked: new THREE.MeshStandardMaterial({ map: darkMetalTexture, roughness: 0.52, metalness: 0.6, color: 0x9a8580 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x101314, roughness: 0.92, metalness: 0.0 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x151b1c, roughness: 0.9, metalness: 0.05 }),
  black: new THREE.MeshStandardMaterial({ color: 0x050707, roughness: 0.95, metalness: 0.0 }),
  bone: new THREE.MeshStandardMaterial({ color: 0xb9b09a, roughness: 0.82, metalness: 0.0 }),
  fabricGreen: new THREE.MeshStandardMaterial({ color: 0x34473d, roughness: 0.95, metalness: 0.0 }),
  fabricRed: new THREE.MeshStandardMaterial({ color: 0x5b2c28, roughness: 0.95, metalness: 0.0 }),
  cloth: new THREE.MeshStandardMaterial({ color: 0x7d7768, roughness: 0.98, metalness: 0.0 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x93c2d4, transparent: true, opacity: 0.2, roughness: 0.08, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false }),
  glassDark: new THREE.MeshStandardMaterial({ color: 0x1a2a32, transparent: true, opacity: 0.6, roughness: 0.1, metalness: 0.3, side: THREE.DoubleSide, depthWrite: false }),
  glassGreen: new THREE.MeshStandardMaterial({ color: 0x65b896, transparent: true, opacity: 0.18, roughness: 0.06, metalness: 0.08, side: THREE.DoubleSide, depthWrite: false, emissive: 0x0d2a1e, emissiveIntensity: 0.4 }),
  bark: new THREE.MeshStandardMaterial({ map: barkTexture, roughness: 0.96, metalness: 0.0, color: 0x9b967f }),
  foliage: new THREE.MeshStandardMaterial({ map: foliageTexture, roughness: 0.95, metalness: 0.0, color: 0x7b9a7e }),
  foliageDark: new THREE.MeshStandardMaterial({ map: foliageTexture, roughness: 0.96, metalness: 0.0, color: 0x4f6b58 }),
  hedge: new THREE.MeshStandardMaterial({ map: hedgeTexture, roughness: 0.97, metalness: 0.0, color: 0x7b9877 }),
  grass: new THREE.MeshStandardMaterial({ map: grassTexture, roughness: 1.0, metalness: 0.0, color: 0x9aae95 }),
  dirt: new THREE.MeshStandardMaterial({ map: dirtTexture, roughness: 1.0, metalness: 0.0, color: 0xb7ae9b }),
  hazard: new THREE.MeshStandardMaterial({ map: hazardTexture, roughness: 0.8, metalness: 0.2 }),
  asphalt: new THREE.MeshStandardMaterial({ color: 0x1f2526, roughness: 0.92, metalness: 0.04 }),
  water: new THREE.MeshStandardMaterial({ color: 0x223336, roughness: 0.12, metalness: 0.7, transparent: true, opacity: 0.65 }),
  carRed: new THREE.MeshStandardMaterial({ color: 0x6e2d27, roughness: 0.55, metalness: 0.35 }),
  carOlive: new THREE.MeshStandardMaterial({ color: 0x4b563e, roughness: 0.62, metalness: 0.3 }),
  carSand: new THREE.MeshStandardMaterial({ color: 0x8a7a5b, roughness: 0.6, metalness: 0.3 }),
  mountain: new THREE.MeshStandardMaterial({ color: 0x0d1b22, roughness: 1.0, metalness: 0 }),
  moon: new THREE.MeshBasicMaterial({ color: 0xc9d9ef, fog: false }),
  flash: new THREE.MeshBasicMaterial({ map: flashTexture, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })
};
MAT.hazard.map.wrapS = MAT.hazard.map.wrapT = THREE.RepeatWrapping;
