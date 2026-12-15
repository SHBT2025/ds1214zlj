/* =====================================================================
   12 画面底子：程序化天空 IBL / EffectComposer 后处理链 / 体积光柱
   ===================================================================== */

// UPGRADE module 1: IBL — 用 PMREM 预烘焙一张程序化夜空（渐变 + 月光），让所有 PBR 材质获得环境反射
function buildProceduralEnvironment() {
  const envScene = new THREE.Scene();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x071725) },
      uHorizon: { value: new THREE.Color(0x294452) },
      uBottom: { value: new THREE.Color(0x03080a) },
      uMoonDir: { value: new THREE.Vector3(-0.542, 0.597, -0.681).normalize() },
      uMoonColor: { value: new THREE.Color(0xc4daf5) }
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uBottom;
      uniform vec3 uMoonDir;
      uniform vec3 uMoonColor;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uBottom, uHorizon, smoothstep(0.34, 0.54, h));
        col = mix(col, uTop, smoothstep(0.52, 0.94, h));
        float m = max(dot(d, uMoonDir), 0.0);
        col += uMoonColor * (pow(m, 1800.0) * 16.0 + pow(m, 90.0) * 0.32 + pow(m, 8.0) * 0.018);
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 18), skyMat);
  envScene.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(envScene, 0.04, 0.1, 100);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.62;
  pmrem.dispose();
  sky.geometry.dispose();
  skyMat.dispose();
}

// 小幅程序化体积光锥：半透明锥体 + 可滚动噪声纹理（非真实体积雾，开销很低）
const VOLUMETRIC_ROOT = new THREE.Group();
VOLUMETRIC_ROOT.name = 'volumetric-beams';
const BEAMS = [];
let beamNoiseTexture = null;

function makeBeamNoiseTexture() {
  const size = 256, tilesA = 16, tilesB = 32;
  const makeLattice = (tiles, seed) => {
    const rnd = mulberry32(seed);
    const g = new Float32Array(tiles * tiles);
    for (let i = 0; i < g.length; i++) g[i] = rnd();
    return g;
  };
  const A = makeLattice(tilesA, 7721), B = makeLattice(tilesB, 9913);
  const sample = (g, tiles, u, v) => {
    const x = u * tiles, y = v * tiles;
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const at = (ix, iy) => g[((iy % tiles + tiles) % tiles) * tiles + ((ix % tiles + tiles) % tiles)];
    const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
    return lerp(lerp(a, b, sx), lerp(c, d, sx), sy);
  };
  return canvasTex(size, size, (ctx, w, h) => {
    const img = ctx.createImageData(w, h), d = img.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h;
      const n = sample(A, tilesA, u, v) * 0.62 + sample(B, tilesB, u, v) * 0.38;
      const val = Math.round(clamp(n * 1.35, 0, 1) * 255);
      const i = (y * w + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = val; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, false);
}

function createVolumetricBeam(apex, target, radius, color, baseOpacity, opts = {}) {
  if (!beamNoiseTexture) beamNoiseTexture = makeBeamNoiseTexture();
  const from = new THREE.Vector3(apex.x, apex.y, apex.z);
  const to = new THREE.Vector3(target.x, target.y, target.z);
  const dir = from.clone().sub(to);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(0.10, radius, len, 26, 1, true);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uNoise: { value: beamNoiseTexture },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: baseOpacity },
      uTime: { value: RND() * 20 },
      uScroll: { value: opts.scroll !== undefined ? opts.scroll : 0.11 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D uNoise;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      uniform float uScroll;
      varying vec2 vUv;
      void main() {
        float n1 = texture2D(uNoise, vec2(vUv.x * 2.0 + uTime * 0.01, vUv.y * 0.6 - uTime * uScroll)).r;
        float n2 = texture2D(uNoise, vec2(vUv.x * 4.0 - uTime * 0.016, vUv.y * 1.15 - uTime * uScroll * 1.7)).r;
        float rays = pow(max(n1 * n2 * 2.55, 0.0), 1.2);
        float axial = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));
        float a = clamp(rays * axial, 0.0, 1.0) * uOpacity;
        gl_FragColor = vec4(uColor * a, 1.0);
      }`
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(to).add(from).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.frustumCulled = true;
  mesh.renderOrder = 3;
  VOLUMETRIC_ROOT.add(mesh);
  const beam = { mesh, mat, baseOpacity, powerOnly: !!opts.powerOnly, opts };
  BEAMS.push(beam);
  return beam;
}

function createVolumetricBeams() {
  scene.add(VOLUMETRIC_ROOT);
  // 一楼后画廊走廊：通电后从灯具落下的冷色光柱
  createVolumetricBeam({ x: 0.0, y: 3.26, z: -8.5 }, { x: 0.0, y: 0.16, z: -8.5 }, 1.05, 0xaac8e6, 0.09, { powerOnly: true, scroll: 0.095 });
  // 屋顶入口：应急灯下的暖色光锥（常亮，窄而淡，避免糊住门洞）
  createVolumetricBeam({ x: 14.5, y: 10.0, z: -4.55 }, { x: 14.5, y: 8.12, z: -3.15 }, 0.82, 0xf0c38a, 0.1, { powerOnly: false, scroll: 0.07 });
}

function updateVolumetricBeams(t, pf) {
  for (let i = 0; i < BEAMS.length; i++) {
    const b = BEAMS[i];
    b.mat.uniforms.uTime.value = t;
    const power = b.powerOnly ? (0.025 + 0.975 * pf) : (0.72 + 0.28 * pf);
    b.mat.uniforms.uOpacity.value = b.baseOpacity * power;
  }
}

/* ---------------- EffectComposer 链 ---------------- */
let composer = null;
let composerRenderPass = null;
let composerSSAO = null;
let composerBloom = null;
let composerOutput = null;
let composerSMAA = null;

function setupPostFX() {
  // UPGRADE module 1: RenderPass → SSAO → UnrealBloom → OutputPass → SMAA (fixed order)
  composer = new EffectComposer(renderer);

  composerRenderPass = new RenderPass(scene, camera);
  composer.addPass(composerRenderPass);

  composerSSAO = new SSAOPass(scene, camera, 1, 1, 16);
  composerSSAO.kernelRadius = 2.6;
  composerSSAO.minDistance = 0.0008;
  composerSSAO.maxDistance = 0.035;
  // 让体积光锥不参与 AO 的深度/法线预渲染，否则透明锥体会在墙上投出不存在的“接触阴影”
  const rawSSAORender = composerSSAO.render;
  composerSSAO.render = function (rendererArg, writeBuffer, readBuffer, deltaTime, maskActive) {
    const vis = VOLUMETRIC_ROOT.visible;
    VOLUMETRIC_ROOT.visible = false;
    const dbg = G._collisionDebugRoot;
    const dbgVis = dbg ? dbg.visible : false;
    if (dbg) dbg.visible = false;
    // AO 只对近处接触阴影有意义：临时收缩 AO 法线/深度预渲染的远裁剪面，削减远距离几何的二次 draw call
    const cam = this.camera;
    const farBackup = cam.far;
    const uniforms = this.ssaoMaterial.uniforms;
    const projBackup = uniforms.cameraProjectionMatrix.value.clone();
    const invProjBackup = uniforms.cameraInverseProjectionMatrix.value.clone();
    const uFarBackup = uniforms.cameraFar.value;
    cam.far = 14;
    cam.updateProjectionMatrix();
    uniforms.cameraFar.value = 14;
    uniforms.cameraProjectionMatrix.value.copy(cam.projectionMatrix);
    uniforms.cameraInverseProjectionMatrix.value.copy(cam.projectionMatrixInverse);
    this.depthRenderMaterial.uniforms.cameraFar.value = 14;
    // AO 只需法线/深度，不需要再次更新阴影贴图；跳过第二次阴影渲染以节省 700+ 次 draw call
    const shadowAuto = rendererArg.shadowMap.autoUpdate;
    const shadowNeeds = rendererArg.shadowMap.needsUpdate;
    rendererArg.shadowMap.autoUpdate = false;
    rendererArg.shadowMap.needsUpdate = false;
    rawSSAORender.call(this, rendererArg, writeBuffer, readBuffer, deltaTime, maskActive);
    rendererArg.shadowMap.autoUpdate = shadowAuto;
    rendererArg.shadowMap.needsUpdate = shadowNeeds;
    cam.far = farBackup;
    cam.updateProjectionMatrix();
    uniforms.cameraFar.value = uFarBackup;
    uniforms.cameraProjectionMatrix.value.copy(projBackup);
    uniforms.cameraInverseProjectionMatrix.value.copy(invProjBackup);
    this.depthRenderMaterial.uniforms.cameraFar.value = uFarBackup;
    VOLUMETRIC_ROOT.visible = vis;
    if (dbg) dbg.visible = dbgVis;
  };
  composer.addPass(composerSSAO);

  composerBloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.22, 0.4, 0.92);
  composerBloom.threshold = 0.92;
  composerBloom.strength = 0.22;
  composerBloom.radius = 0.4;
  composer.addPass(composerBloom);

  composerOutput = new OutputPass();
  composer.addPass(composerOutput);

  composerSMAA = new SMAAPass();
  composer.addPass(composerSMAA);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(window.innerWidth, window.innerHeight);
}

function resizePostFX() {
  if (!composer) return;
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(window.innerWidth, window.innerHeight);
}

function renderFrame() {
  // ?postfx=off 时退回普通渲染，便于验收对比；渲染器仍保持 ACES / sRGB 设定
  if (G.postfx && composer) composer.render();
  else renderer.render(scene, camera);
}

// 初始化顺序：先烘焙环境贴图，再准备光柱与后处理链（世界随后在同一 scene 中生成）
buildProceduralEnvironment();
createVolumetricBeams();
setupPostFX();
