/* =====================================================================
   28 室外环境：森林、庭院小径、车辆残骸、树篱、动态树影、远山
   ===================================================================== */
const PATH_POINTS = [
  [0.0, 14.4], [0.0, 17.0], [0.2, 21.0], [1.0, 25.0], [3.0, 29.0],
  [4.9, 31.5], [7.7, 34.0], [10.0, 36.0], [12.0, 38.3]
];
function pathCenterX(z) {
  if (z <= PATH_POINTS[0][1]) return PATH_POINTS[0][0];
  for (let i = 1; i < PATH_POINTS.length; i++) {
    const a = PATH_POINTS[i - 1], b = PATH_POINTS[i];
    if (z <= b[1]) return lerp(a[0], b[0], (z - a[1]) / (b[1] - a[1]));
  }
  return PATH_POINTS[PATH_POINTS.length - 1][0];
}
function distToPath(x, z) {
  let best = 1e9;
  for (let i = 1; i < PATH_POINTS.length; i++) {
    const ax = PATH_POINTS[i - 1][0], az = PATH_POINTS[i - 1][1];
    const bx = PATH_POINTS[i][0], bz = PATH_POINTS[i][1];
    const dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    if (d < best) best = d;
  }
  return best;
}

const exterior = {
  trees: [], bushes: null, shadows: [], pathLampMats: []
};

/* ---------------- 地面与小径 ---------------- */
function buildTerrainAndPath() {
  const groundGeo = new THREE.PlaneGeometry(280, 280);
  scaleUV(groundGeo, 80, 80);
  const ground = new THREE.Mesh(groundGeo, MAT.grass);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.025, 14);
  ground.receiveShadow = true;
  scene.add(ground);
  // 入口前庭（较宽）
  const fcGeo = new THREE.PlaneGeometry(8.4, 5.4);
  scaleUV(fcGeo, 3.6, 2.3);
  const fc = new THREE.Mesh(fcGeo, MAT.dirt);
  fc.rotation.x = -Math.PI / 2;
  fc.position.set(0, 0.012, 16.8);
  fc.receiveShadow = true;
  scene.add(fc);
  // 曲线小径
  const pts = PATH_POINTS.map(p => new THREE.Vector3(p[0], 0, p[1]));
  const curve = new THREE.CatmullRomCurve3(pts);
  const samples = 56, halfW = 1.8;
  const positions = [], uvs = [], indices = [];
  let totalLen = 0, prev = null;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const p = curve.getPoint(t);
    const tan = curve.getTangent(t);
    const nx = -tan.z, nz = tan.x;
    const len = Math.hypot(nx, nz) || 1;
    const lx = p.x + (nx / len) * halfW, lz = p.z + (nz / len) * halfW;
    const rx = p.x - (nx / len) * halfW, rz = p.z - (nz / len) * halfW;
    if (prev) totalLen += Math.hypot(p.x - prev.x, p.z - prev.z);
    prev = p;
    positions.push(lx, 0.015, lz, rx, 0.015, rz);
    uvs.push(0, totalLen / 2.4, 1.5, totalLen / 2.4);
    if (i < samples) {
      const k = i * 2;
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const pathMat = MAT.dirt.clone();
  pathMat.polygonOffset = true; pathMat.polygonOffsetFactor = -2; pathMat.polygonOffsetUnits = -2;
  const path = new THREE.Mesh(geo, pathMat);
  path.receiveShadow = true;
  scene.add(path);
}

/* ---------------- 入口门廊 ---------------- */
function buildEntranceCanopy() {
  // 两根石柱
  for (const sx of [-3.8, 3.8]) {
    addBox(sx, 0, 15.35, 0.52, 3.9, 0.52, MAT.concreteLight, { uv: [1, 3.2], cast: true });
    addBox(sx, 0, 15.35, 0.78, 0.28, 0.78, MAT.concrete, { cast: false });
    addBox(sx, 3.62, 15.35, 0.68, 0.28, 0.68, MAT.concreteLight, { cast: false });
    addCollider('F1', sx - 0.3, sx + 0.3, 15.05, 15.65, { tag: 'exterior', blocksSight: true });
  }
  // 顶棚
  addBox(0, 3.9, 14.95, 9.6, 0.26, 2.1, MAT.concreteLight, { uv: [4, 1], cast: true });
  addBox(0, 3.84, 15.95, 9.8, 0.1, 0.24, MAT.concrete, { cast: false });
  // 顶棚下的小灯（暖光自发光）
  const lm = new THREE.MeshBasicMaterial({ color: 0xffc27a, toneMapped: false });
  for (const sx of [-2.7, 0, 2.7]) {
    addCylinder(sx, 3.65, 15.15, 0.13, 0.17, 0.12, MAT.metalDark, { seg: 10, cast: false });
    addSphere(sx, 3.61, 15.15, 0.08, lm, { cast: false, receive: false });
  }
}

/* ---------------- 树木（InstancedMesh + 动态树冠） ---------------- */
function addTreePlacement(x, z, scale, opts = {}) {
  const minDist = opts.minDist || 2.2;
  // 与路径、主楼、配电小楼、车辆和已有树保持间距
  if (!opts.perimeter) {
    if (distToPath(x, z) < 3.45) return false;
    if (x > -21 && x < 21 && z > -17 && z < 16.5) return false;
    if (x > 5.2 && x < 18.8 && z > 36.2 && z < 50.8) return false;
    if (x > 5.4 && x < 19.0 && z > 32.8 && z < 36.2) return false; // 配电小楼前的净空区，避免树挡住入口与招牌
    if (x > -8.5 && x < 8.5 && z > 13.5 && z < 19.6) return false;
  }
  for (const c of exterior.carZones) {
    if (Math.hypot(x - c.x, z - c.z) < 3.4) return false;
  }
  for (const h of exterior.hedgeZones) {
    if (Math.abs(x - h.x) < h.w / 2 + 1.5 && Math.abs(z - h.z) < h.d / 2 + 1.5) return false;
  }
  for (const t of exterior.trees) {
    if (Math.hypot(x - t.x, z - t.z) < minDist) return false;
  }
  const leafTint = new THREE.Color().setHSL(0.3 + (RND() - 0.5) * 0.05, 0.22 + RND() * 0.12, 0.34 + RND() * 0.1);
  exterior.trees.push({
    x, z, s: scale, hs: scale * (0.9 + RND() * 0.2), rot: RND() * TAU,
    phase: RND() * TAU, tint: leafTint, tiltBase: 0.75 + RND() * 0.55
  });
  // 树干碰撞与视线遮挡
  if (x > -31 && x < 31 && z > -27 && z < 61) {
    const half = 0.36 * scale;
    addCollider('F1', x - half, x + half, z - half, z + half, { tag: 'tree', blocksSight: true });
  }
  return true;
}

function buildForest() {
  exterior.carZones = [
    { x: 5.4, z: 24.0, r: 3.2 }, { x: -5.6, z: 29.2, r: 3.2 }, { x: 14.2, z: 27.0, r: 3.4 }
  ];
  exterior.hedgeZones = [
    { x: -3.2, z: 20.4, w: 0.95, d: 3.0 }, { x: 3.5, z: 23.4, w: 0.95, d: 2.6 },
    { x: 0.75, z: 30.1, w: 0.95, d: 2.6 }, { x: 6.55, z: 29.8, w: 0.95, d: 2.4 },
    { x: 6.35, z: 34.0, w: 0.95, d: 2.6 }, { x: 14.6, z: 34.4, w: 2.2, d: 0.95 }
  ];
  // 手工摆放的“主角树”，勾勒小径两侧的轮廓
  for (const [x, z, s] of [[-4.9, 17.8, 1.2], [5.8, 18.7, 1.32], [-6.7, 23.8, 1.45], [8.6, 21.4, 1.18], [-9.2, 27.2, 1.35], [11.5, 25.6, 1.2], [0.4, 36.7, 1.25], [-2.5, 40.8, 1.35], [20.8, 32.0, 1.25]]) {
    addTreePlacement(x, z, s);
  }
  // 外围林带（四个方向）
  let guard = 0;
  const tryPlace = (x, z, s, perimeter) => {
    if (addTreePlacement(x, z, s, { perimeter })) guard++;
  };
  let tries = 0;
  while (guard < 42 && tries++ < 900) {
    const x = rr(-35, -22.5), z = rr(-26, 60);
    tryPlace(x, z, rr(1.0, 1.55), true);
  }
  tries = 0;
  while (guard < 86 && tries++ < 900) {
    const x = rr(22.5, 35), z = rr(-26, 60);
    tryPlace(x, z, rr(1.0, 1.55), true);
  }
  tries = 0;
  while (guard < 118 && tries++ < 900) {
    const x = rr(-36, 36), z = rr(-27, -16.5);
    tryPlace(x, z, rr(1.0, 1.55), true);
  }
  tries = 0;
  while (guard < 148 && tries++ < 900) {
    const x = rr(-36, 36), z = rr(50.5, 63);
    tryPlace(x, z, rr(1.0, 1.55), true);
  }
  // 庭院与森林边缘的散树
  let attempts = 0;
  while (exterior.trees.length < 228 && attempts < 1600) {
    attempts++;
    const x = rr(-26, 26), z = rr(-18, 48);
    tryPlace(x, z, rr(0.85, 1.35), false);
  }

  // 构建实例化树木
  const n = exterior.trees.length;
  const dummy = new THREE.Object3D();
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.4, 5.6, 7);
  trunkGeo.translate(0, 2.8, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ map: barkTexture, roughness: 0.96, metalness: 0, color: 0xa29a80 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, n);
  trunks.castShadow = true; trunks.receiveShadow = true;
  const lowerGeo = new THREE.ConeGeometry(2.45, 5.2, 8);
  lowerGeo.translate(0, 2.6, 0);
  const upperGeo = new THREE.ConeGeometry(1.7, 4.1, 8);
  upperGeo.translate(0, 2.05, 0);
  const leafMat = new THREE.MeshStandardMaterial({ map: foliageTexture, roughness: 0.96, metalness: 0, color: 0xffffff });
  const lower = new THREE.InstancedMesh(lowerGeo, leafMat, n);
  const upper = new THREE.InstancedMesh(upperGeo, leafMat, n);
  lower.castShadow = true; upper.castShadow = true;
  lower.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  upper.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < n; i++) {
    const t = exterior.trees[i];
    dummy.position.set(t.x, 0, t.z);
    dummy.rotation.set(0, t.rot, 0);
    dummy.scale.set(t.s, t.hs, t.s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    trunks.setColorAt(i, new THREE.Color(0x9c9480).multiplyScalar(0.8 + RND() * 0.35));
    t.lowerY = 5.6 * t.hs * 0.6;
    t.upperY = 5.6 * t.hs * 0.86;
    lower.setColorAt(i, t.tint);
    upper.setColorAt(i, t.tint.clone().multiplyScalar(0.82));
    t.idx = i;
  }
  trunks.instanceMatrix.needsUpdate = true;
  trunks.instanceColor.needsUpdate = true;
  lower.instanceColor.needsUpdate = true;
  upper.instanceColor.needsUpdate = true;
  scene.add(trunks, lower, upper);
  exterior.foliageLower = lower;
  exterior.foliageUpper = upper;
  exterior.treeDummy = dummy;
  updateTreeSway(0, true);

  // 灌木：沿小径两侧与林下
  const bushGeo = new THREE.IcosahedronGeometry(0.7, 1);
  const bushMat = new THREE.MeshStandardMaterial({ map: foliageTexture, roughness: 0.97, color: 0xffffff });
  const bushCount = 170;
  const bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
  bushes.castShadow = true; bushes.receiveShadow = true;
  const bc = new THREE.Color();
  let placedBush = 0, bguard = 0;
  const bushDummy = new THREE.Object3D();
  while (placedBush < bushCount && bguard < 1400) {
    bguard++;
    let x, z;
    if (placedBush < 95) {
      // 沿小径两侧
      const reg = RND() < 0.55;
      if (reg) {
        z = rr(15, 37);
        const side = RND() < 0.5 ? -1 : 1;
        x = pathCenterX(z) + side * rr(2.75, 4.9);
      } else {
        z = rr(14, 40);
        const side = RND() < 0.5 ? -1 : 1;
        x = pathCenterX(z) + side * rr(3.8, 7.5);
      }
      if (Math.abs(x) > 30 || z < 14) continue;
    } else {
      x = rr(-30, 30); z = rr(-23, 56);
    }
    if (x > -18.6 && x < 18.6 && z > -14.6 && z < 14.6) continue;
    if (x > 6.5 && x < 17.5 && z > 37.5 && z < 48.6) continue;
    if (x > 5.0 && x < 19.0 && z > 33.4 && z < 38.2) continue; // 配电小楼入口前不要长灌木
    if (distToPath(x, z) < 2.5) continue;
    const insideCourt = x > -8.4 && x < 8.4 && z > 13.6 && z < 19.5;
    if (insideCourt) continue;
    const sc = rr(0.7, 1.55);
    bushDummy.position.set(x, sc * 0.5, z);
    bushDummy.rotation.set(0, RND() * TAU, 0);
    bushDummy.scale.set(sc * rr(0.9, 1.5), sc * rr(0.6, 0.95), sc * rr(0.9, 1.45));
    bushDummy.updateMatrix();
    bushes.setMatrixAt(placedBush, bushDummy.matrix);
    bc.setHSL(0.28 + (RND() - 0.5) * 0.06, 0.28 + RND() * 0.15, 0.3 + RND() * 0.14);
    bushes.setColorAt(placedBush, bc);
    placedBush++;
  }
  bushes.count = placedBush;
  bushes.instanceMatrix.needsUpdate = true;
  if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
  scene.add(bushes);
  exterior.bushes = bushes;

  // 动态树影（半透明贴花缓慢旋转/漂移）
  const dapMat = new THREE.MeshBasicMaterial({ map: dappleTexture, transparent: true, color: 0x000000, opacity: 0.44, depthWrite: false, side: THREE.DoubleSide });
  const decals = [
    [-5.3, 18.6, 11], [-6.2, 22.3, 13], [6.0, 18.9, 10], [7.7, 22.5, 12], [-9.5, 26.0, 12],
    [11.0, 25.0, 12], [2.8, 34.2, 13], [14.5, 31.0, 12], [21.0, 17.0, 15], [-21.0, 18.0, 15],
    [18.5, 40.0, 14], [-15.0, 38.0, 14], [23.0, -10.0, 15], [-23.5, -6.0, 15]
  ];
  for (let i = 0; i < decals.length; i++) {
    const [x, z, size] = decals[i];
    const geoD = new THREE.PlaneGeometry(1, 1);
    geoD.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geoD, dapMat);
    m.scale.set(size, 1, size * 0.85);
    m.position.set(x, 0.034, z);
    m.rotation.y = RND() * TAU;
    scene.add(m);
    exterior.shadows.push({ mesh: m, baseX: x, baseZ: z, phase: RND() * TAU, speed: 0.04 + RND() * 0.04, size });
  }
}

function updateTreeSway(t, force = false) {
  const lower = exterior.foliageLower, upper = exterior.foliageUpper, dummy = exterior.treeDummy;
  if (!lower || !upper || !dummy) return;
  const trees = exterior.trees;
  for (let i = 0; i < trees.length; i++) {
    const tr = trees[i];
    const sway = Math.sin(t * 0.72 + tr.phase) * 0.018 + Math.sin(t * 1.7 + tr.phase * 2.1) * 0.006;
    const sway2 = Math.cos(t * 0.58 + tr.phase * 0.8) * 0.014;
    // 下层树冠
    dummy.position.set(tr.x, tr.lowerY, tr.z);
    dummy.rotation.set(sway2, tr.rot, sway);
    dummy.scale.set(tr.s, tr.s, tr.s);
    dummy.updateMatrix();
    lower.setMatrixAt(i, dummy.matrix);
    // 上层树冠
    dummy.position.set(tr.x + sway * 0.8, tr.upperY, tr.z + sway2 * 0.7);
    dummy.rotation.set(sway2 * 1.3, tr.rot + 0.4, sway * 1.25);
    dummy.scale.set(tr.s, tr.s, tr.s);
    dummy.updateMatrix();
    upper.setMatrixAt(i, dummy.matrix);
  }
  lower.instanceMatrix.needsUpdate = true;
  upper.instanceMatrix.needsUpdate = true;
  // 地面树影缓慢移动
  for (const s of exterior.shadows) {
    s.mesh.rotation.y += s.speed * 0.016;
    s.mesh.position.x = s.baseX + Math.sin(t * 0.17 + s.phase) * 0.9;
    s.mesh.position.z = s.baseZ + Math.cos(t * 0.13 + s.phase) * 0.7;
  }
}

/* ---------------- 树篱（硬掩体） ---------------- */
function addHedge(x, z, w, d, h = 2.1) {
  addBox(x, 0, z, w, h, d, MAT.hedge, { uv: [Math.max(w, d) / 1.4, h / 1.4] });
  addCollider('F1', x - w / 2, x + w / 2, z - d / 2, z + d / 2, { tag: 'cover', blocksSight: true });
  // 顶部与两边的不规则灌木团，让树篱不那么方正
  const n = Math.max(2, Math.round(Math.max(w, d) / 1.1));
  for (let i = 0; i < n; i++) {
    const alongX = w > d;
    const fx = x + (alongX ? lerp(-w / 2 + 0.3, w / 2 - 0.3, i / Math.max(1, n - 1)) : rr(-w * 0.25, w * 0.25));
    const fz = z + (alongX ? rr(-d * 0.22, d * 0.22) : lerp(-d / 2 + 0.3, d / 2 - 0.3, i / Math.max(1, n - 1)));
    addSphere(fx, h - 0.15 + rr(-0.08, 0.12), fz, 0.45 + RND() * 0.2, i % 2 ? MAT.foliage : MAT.hedge, { sx: 1.2, sy: 0.8, sz: 1.15, cast: false });
  }
  // 底部灌木
  addSphere(x - w * 0.35, 0.35, z + d * 0.4, 0.55, MAT.foliageDark, { sy: 0.7, cast: false });
  addSphere(x + w * 0.35, 0.3, z - d * 0.4, 0.45, MAT.foliage, { sy: 0.7, cast: false });
}

function buildHedges() {
  addHedge(-3.2, 20.4, 0.95, 3.0, 2.18);
  addHedge(3.5, 23.4, 0.95, 2.6, 2.08);
  addHedge(0.75, 30.1, 0.95, 2.6, 2.02);
  addHedge(6.55, 29.8, 0.95, 2.4, 1.98);
  addHedge(6.35, 34.0, 0.95, 2.6, 2.05);
  addHedge(14.6, 34.4, 2.2, 0.95, 2.0);
}

/* ---------------- 车辆残骸 ---------------- */
function addWreckedCar(x, z, ry, bodyMat, opts = {}) {
  const g = new THREE.Group();
  const body = addBoxMeshOnly(1.95, 0.62, 4.3, bodyMat, 0, 0.86, 0);
  const lower = addBoxMeshOnly(2.05, 0.24, 4.4, MAT.metalDark, 0, 0.5, 0);
  const cabin = addBoxMeshOnly(1.72, 0.56, 2.0, bodyMat, 0, 1.43, -0.3);
  const roof = addBoxMeshOnly(1.78, 0.07, 1.9, MAT.metalDark, 0, 1.73, -0.3);
  const hood = addBoxMeshOnly(1.8, 0.07, 1.3, bodyMat, 0, 1.19, 1.36);
  // 车窗
  const ws = addBoxMeshOnly(1.5, 0.42, 0.035, MAT.glassDark, 0, 1.43, 0.72); ws.rotation.x = -0.34;
  const rw = addBoxMeshOnly(1.5, 0.4, 0.035, MAT.glassDark, 0, 1.43, -1.32); rw.rotation.x = 0.32;
  const swL = addBoxMeshOnly(0.035, 0.38, 1.55, MAT.glassDark, -0.87, 1.43, -0.3);
  const swR = addBoxMeshOnly(0.035, 0.38, 1.55, MAT.glassDark, 0.87, 1.43, -0.3);
  g.add(body, lower, cabin, roof, hood, ws, rw, swL, swR);
  // 轮胎
  for (const sx of [-0.98, 0.98]) for (const sz of [-1.38, 1.38]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 14), MAT.rubber);
    wheel.rotation.z = Math.PI / 2; wheel.position.set(sx, 0.42, sz); wheel.castShadow = true; g.add(wheel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10), MAT.metalDark);
    hub.rotation.z = Math.PI / 2; hub.position.set(sx, 0.42, sz); g.add(hub);
  }
  // 保险杠
  g.add(addBoxMeshOnly(2.1, 0.17, 0.14, MAT.metalDark, 0, 0.62, 2.2));
  g.add(addBoxMeshOnly(2.1, 0.17, 0.14, MAT.metalDark, 0, 0.62, -2.2));
  // 前灯（一只还亮着微弱的暖光）
  const lit = new THREE.MeshBasicMaterial({ color: 0xffc780, toneMapped: false });
  const dead = new THREE.MeshBasicMaterial({ color: 0x33342f, toneMapped: false });
  g.add(addBoxMeshOnly(0.34, 0.18, 0.05, lit, -0.65, 0.92, 2.16));
  g.add(addBoxMeshOnly(0.34, 0.18, 0.05, dead, 0.65, 0.92, 2.16));
  // 车顶行李架
  g.add(addBoxMeshOnly(1.5, 0.05, 0.07, MAT.metalDark, 0, 1.82, 0.32));
  g.add(addBoxMeshOnly(1.5, 0.05, 0.07, MAT.metalDark, 0, 1.82, -0.94));
  if (opts.boxes) {
    g.add(addBoxMeshOnly(0.55, 0.28, 0.4, MAT.woodDark, -0.35, 1.96, -0.3));
    g.add(addBoxMeshOnly(0.45, 0.22, 0.38, MAT.wood, 0.3, 1.93, -0.25));
  }
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  scene.add(g);
  const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry));
  const hx = (2.05 * c + 4.45 * s) / 2 + 0.12;
  const hz = (2.05 * s + 4.45 * c) / 2 + 0.12;
  addCollider('F1', x - hx, x + hx, z - hz, z + hz, { tag: 'cover', blocksSight: true });
}

function buildWrecks() {
  addWreckedCar(5.4, 24.0, -0.38, MAT.carOlive, { boxes: true });
  addWreckedCar(-5.6, 29.2, 0.42, MAT.carSand, {});
  addWreckedCar(14.2, 27.0, Math.PI / 2 + 0.12, MAT.carRed, { boxes: true });
}

/* ---------------- 小径路灯 / 围栏桩 ---------------- */
function addPathLamp(x, z, ry = 0) {
  addCylinder(x, 0, z, 0.08, 0.12, 3.1, MAT.metalDark, { seg: 8 });
  addBox(x, 3.1, z, 0.06, 0.06, 0.85, MAT.metalDark, { cast: false, ry });
  const lx = x + Math.sin(ry) * 0.45, lz = z + Math.cos(ry) * 0.45;
  addBox(lx, 3.03, lz, 0.26, 0.12, 0.26, MAT.metalDark, { cast: false, ry });
  const lm = new THREE.MeshBasicMaterial({ color: 0xffc47a, toneMapped: false });
  addSphere(lx, 2.99, lz, 0.12, lm, { cast: false, receive: false, sy: 0.8 });
  exterior.pathLampMats.push(lm);
  addCollider('F1', x - 0.2, x + 0.2, z - 0.2, z + 0.2, { tag: 'prop', blocksSight: false });
}

function buildPathLamps() {
  addPathLamp(2.5, 18.6, -0.4);
  addPathLamp(8.5, 32.7, -1.1);
  addPathLamp(8.6, 37.15, 2.0);
}

/* ---------------- 远山 / 月亮 ---------------- */
function buildBackdrop() {
  // 月亮
  const moon = new THREE.Mesh(new THREE.CircleGeometry(6.4, 32), MAT.moon);
  moon.position.set(-78, 86, -98);
  moon.lookAt(0, 14, 0);
  scene.add(moon);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(12.5, 32), new THREE.MeshBasicMaterial({ color: 0x8ba8c8, transparent: true, opacity: 0.08, fog: false, depthWrite: false }));
  halo.position.copy(moon.position);
  halo.lookAt(0, 14, 0);
  halo.position.add(new THREE.Vector3(0, 0, 0.4).applyQuaternion(moon.quaternion));
  scene.add(halo);
  const mountainMat = new THREE.MeshStandardMaterial({ color: 0x0c1a21, roughness: 1, metalness: 0 });
  const mountains = [
    [-70, 22, -72, 46, 44], [30, 26, -102, 58, 50], [90, 20, -42, 50, 40], [-108, 24, 30, 54, 48],
    [80, 20, 70, 46, 38], [-40, 18, 110, 44, 36], [8, 30, -132, 70, 54]
  ];
  for (const [x, y, z, h, r] of mountains) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mountainMat);
    m.position.set(x, y, z);
    m.rotation.y = x * 0.13;
    scene.add(m);
  }
}

function buildExterior() {
  buildTerrainAndPath();
  buildEntranceCanopy();
  buildWrecks();
  buildHedges();
  buildForest();
  buildPathLamps();
  buildBackdrop();
}
