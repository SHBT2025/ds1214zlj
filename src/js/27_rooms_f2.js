/* =====================================================================
   27 房间陈设（二楼 / 屋顶 / 配电小楼室内）
   ===================================================================== */
let powerBreakerModel = null;
let radioComputerTerminal = null;

/* ---------------- 服务器机柜 ---------------- */
function addServerRack(level, x, z, face = 'S', color = 0x76e5b2) {
  const yBase = levelBase(level);
  const alongX = face === 'N' || face === 'S';
  const W = 0.95, D = 0.6, H = 2.05;
  const bw = alongX ? W : D, bd = alongX ? D : W;
  addProp(level, x, z, bw, H, bd, MAT.metalDark, { tag: 'rack', sight: true });
  const f = facingInfo(face);
  const fx = x + f.nx * (bd / 2 + 0.012), fz = z + f.nz * (bd / 2 + 0.012);
  // 前面板
  if (alongX) addBox(fx, yBase + 0.1, fz, W - 0.12, H - 0.2, 0.03, MAT.dark, { cast: false });
  else addBox(fx, yBase + 0.1, fz, 0.03, H - 0.2, W - 0.12, MAT.dark, { cast: false });
  // 状态灯排
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 4; col++) {
      if (RND() < 0.25) continue;
      const along = -W * 0.33 + col * 0.2;
      const yy = yBase + 1.78 - row * 0.2;
      const c = col === 0 ? 0x6bd6ff : (row % 3 === 0 ? 0xffb455 : color);
      if (alongX) addIndicator(fx + f.nx * 0.018, yy, fz + f.nz * 0.018 + along, c, 0.02, 0.075, 0.032, 0.018);
      else addIndicator(fx + f.nx * 0.018 + along, yy, fz + f.nz * 0.018, c, 0.02, 0.018, 0.032, 0.075);
    }
  }
  // 通风格栅
  for (let i = 0; i < 4; i++) {
    if (alongX) addBox(fx, yBase + 0.25 + i * 0.07, fz, W - 0.25, 0.025, 0.02, MAT.metalDark, { cast: false });
    else addBox(fx, yBase + 0.25 + i * 0.07, fz, 0.02, 0.025, W - 0.25, MAT.metalDark, { cast: false });
  }
}

function addFlask(x, yBottom, z, colorMat = MAT.glassGreen, scale = 1) {
  addCylinder(x, yBottom, z, 0.065 * scale, 0.085 * scale, 0.16 * scale, colorMat, { seg: 10, cast: false, receive: false });
  addCylinder(x, yBottom + 0.16 * scale, z, 0.032 * scale, 0.05 * scale, 0.12 * scale, colorMat, { seg: 8, cast: false, receive: false });
  addSphere(x, yBottom + 0.28 * scale, z, 0.04 * scale, colorMat, { cast: false, receive: false, ws: 8, hs: 6 });
}

function addSpecimenTank(level, x, z, r = 0.58, opts = {}) {
  const yBase = levelBase(level);
  addCylinder(x, yBase, z, r + 0.14, r + 0.2, 0.38, MAT.metalDark, { seg: 20 });
  addCylinder(x, yBase + 0.38, z, r, r, 2.0, MAT.glassGreen, { seg: 20, cast: false, receive: false });
  addCylinder(x, yBase + 2.38, z, r + 0.14, r + 0.05, 0.26, MAT.metalDark, { seg: 20 });
  addCylinder(x, yBase + 0.5, z, r * 0.45, r * 0.45, 1.75, opts.innerMat || MAT.metalGreen, { seg: 14, cast: false });
  addPipeRun(x, yBase + 2.64, z, x, yBase + 3.2, z, 0.1, MAT.metalRust);
  addPipeRun(x, yBase + 3.2, z, x, yBase + 3.2, z - 1.0, 0.1, MAT.metalRust);
  addCollider(level, x - r * 0.95, x + r * 0.95, z - r * 0.95, z + r * 0.95, { tag: 'tank', blocksSight: true });
}

function addPlantPot(level, x, z, scale = 1, opts = {}) {
  const yBase = opts.y !== undefined ? opts.y : levelBase(level);
  addCylinder(x, yBase, z, 0.3 * scale, 0.24 * scale, 0.55 * scale, MAT.concrete, { seg: 12 });
  addSphere(x, yBase + 1.05 * scale, z, 0.5 * scale, MAT.foliage, { sx: 1.1, sy: 1.0, sz: 1.1, cast: false });
  addSphere(x + 0.25 * scale, yBase + 1.4 * scale, z - 0.1 * scale, 0.38 * scale, MAT.foliageDark, { cast: false });
  addSphere(x - 0.2 * scale, yBase + 1.3 * scale, z + 0.18 * scale, 0.33 * scale, MAT.foliage, { cast: false });
  addCollider(level, x - 0.3 * scale, x + 0.3 * scale, z - 0.3 * scale, z + 0.3 * scale, { tag: 'plant', blocksSight: false });
}

function addACUnit(level, x, z, opts = {}) {
  const yBase = opts.y !== undefined ? opts.y : levelBase(level);
  const w = opts.w || 2.2, h = opts.h || 1.25, d = opts.d || 1.15;
  addProp(level, x, z, w, h, d, MAT.metal, { tag: 'ac', sight: false, ry: opts.ry || 0 });
  // 顶部风扇格栅
  addCylinder(x, yBase + h, z, d * 0.36, d * 0.36, 0.05, MAT.metalDark, { seg: 16, cast: false });
  for (let i = 0; i < 5; i++) addBox(x, yBase + h + 0.055, z - d * 0.24 + i * d * 0.12, w * 0.7, 0.025, 0.035, MAT.metalDark, { cast: false });
  // 侧面百叶
  for (let i = 0; i < 5; i++) addBox(x - d * 0.19 + i * d * 0.095, yBase + 0.2, z + d / 2 + 0.01 + 0, 0.04, h * 0.65, 0.02, MAT.metalDark, { cast: false });
}

/* ================= 二楼计算机房 ================= */
function furnishComputer() {
  const yBase = 4.0;
  addServerRack('F2', -16.75, 4.46, 'S', 0x76e5b2);
  addServerRack('F2', -15.7, 4.46, 'S', 0x6bd6ff);
  addServerRack('F2', -9.2, 5.4, 'E', 0x76e5b2);
  addServerRack('F2', -9.2, 12.72, 'E', 0xffb455);
  // 主终端桌（桌下可躲藏）
  addTable('F2', -13.0, 11.15, 3.2, 1.05, 0.8, MAT.woodDark, MAT.metalDark, {
    drawers: true, drawerMat: MAT.metalDark, sight: false,
    hide: { id: 'computer_desk', label: '终端桌下方', yaw: 0, ix: -13.0, iz: 10.3 }
  });
  addMonitor(-14.15, 0.8, 11.02, 0, 1, 0.5);
  addMonitor(-13.45, 0.8, 11.02, 0, 0, 0.48);
  addMonitor(-12.82, 0.8, 11.02, 0, 2, 0.46);
  addBox(-13.6, 0.8, 11.48, 0.55, 0.03, 0.2, MAT.dark, { cast: false });
  addBox(-12.85, 0.8, 11.48, 0.42, 0.03, 0.18, MAT.dark, { cast: false });
  // 备用求援终端（可交互）
  const tx = -11.68, tz = 11.0;
  const term = new THREE.Group();
  term.add(addBoxMeshOnly(0.6, 0.16, 0.44, MAT.metalDark, 0, 0.08, 0));
  term.add(addBoxMeshOnly(0.05, 0.32, 0.06, MAT.metalDark, 0, 0.26, -0.12));
  term.add(addBoxMeshOnly(0.52, 0.38, 0.12, MAT.dark, 0, 0.5, -0.08));
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.28), monitorScreenMats[3]);
  sm.position.set(0, 0.5, -0.018); term.add(sm);
  // 键盘与指示灯
  term.add(addBoxMeshOnly(0.5, 0.035, 0.19, MAT.dark, 0, 0.04, 0.2));
  term.add(addBoxMeshOnly(0.18, 0.05, 0.05, MAT.metalGreen, 0.16, 0.18, 0.14));
  term.position.set(tx, yBase + 0.8, tz);
  scene.add(term);
  radioComputerTerminal = term;
  addIndicator(tx - 0.2, yBase + 1.15, tz - 0.01, 0xffb455, 0.02, 0.055, 0.03, 0.02);
  interactables.push({ type: 'radio', id: 'computer_radio', name: '计算机求援终端', x: tx, y: yBase + 1.08, z: tz - 0.3, radius: 2.5, level: 'F2' });
  // 椅子
  addChair('F2', -12.85, 12.08, Math.PI, {});
  addChair('F2', -14.2, 12.12, Math.PI + 0.2, {});
  // 储物柜躲藏点
  addLocker('F2', -17.22, 12.65, 'E', { hide: { id: 'computer_locker', label: '计算机房储物柜' }, mat: MAT.metalGreen });
  // 地面线缆
  addCableTray('F2', -13.0, 4.02, 9.2, true, 5.5);
  addBox(-15.9, 4.02, 8.7, 0.18, 0.035, 4.2, MAT.rubber, { cast: false });
  addBox(-12.2, 4.02, 9.9, 0.18, 0.035, 3.0, MAT.rubber, { cast: false });
}

/* ================= 二楼实验室 ================= */
function furnishLab() {
  const yBase = 4.0;
  // 中央实验台（桌下可躲藏）
  addTable('F2', -12.8, -6.2, 3.45, 1.2, 0.9, MAT.metalWhite, MAT.metalDark, {
    sight: false,
    hide: { id: 'lab_bench', label: '实验台下方', yaw: 0, ix: -12.8, iz: -5.3 }
  });
  // 实验台上的器皿
  const flaskSpots = [[-14.0, -6.45, MAT.glassGreen, 1.0], [-13.6, -6.0, MAT.glass, 0.9], [-13.1, -6.4, MAT.glassGreen, 1.2], [-12.5, -6.1, MAT.glass, 0.85], [-11.9, -6.42, MAT.glassGreen, 1.1], [-11.5, -5.95, MAT.glass, 0.95]];
  for (const [fx, fz, fm, fs] of flaskSpots) addFlask(fx, yBase + 0.9, fz, fm, fs);
  addBox(-12.8, yBase + 0.9, -6.45, 0.9, 0.08, 0.36, MAT.metalDark, { cast: false });
  // 西墙工作台
  addProp('F2', -17.25, -6.7, 0.66, 0.92, 3.4, MAT.metalWhite, { tag: 'counter', sight: false });
  addBox(-17.25, 0.92, -6.7, 0.72, 0.045, 3.46, MAT.metal, { cast: false });
  for (let i = 0; i < 5; i++) addFlask(-17.2, yBase + 0.96, -8.05 + i * 0.65, i % 2 ? MAT.glassGreen : MAT.glass, 0.9 + (i % 2) * 0.2);
  // 标本罐
  addSpecimenTank('F2', -15.75, -11.85, 0.6);
  addSpecimenTank('F2', -11.65, -11.95, 0.6, { innerMat: MAT.metalBlue });
  addSpecimenTank('F2', -9.95, -12.5, 0.42, { innerMat: MAT.metalGreen });
  // 东墙货架
  addShelf('F2', -9.45, -10.2, 0.62, 3.2, 2.2, { boards: 5 });
  // 储物柜
  addLocker('F2', -17.2, -2.72, 'E', { hide: { id: 'lab_locker', label: '实验室储物柜' }, mat: MAT.metalBlue });
  // 倒下的椅子与散落纸张
  addChair('F2', -10.6, -7.0, 1.2, {});
  for (let i = 0; i < 9; i++) addBox(-11.8 + RND() * 1.6, 4.012, -8.4 + RND() * 0.9, 0.22, 0.012, 0.3, MAT.cloth, { cast: false, ry: RND() * 3 });
  // 地面水渍
  addPuddle('F2', -11.2, -9.0, 1.1, 0.6, 0.018);
}

/* ================= 二楼会议室 ================= */
function furnishMeeting() {
  const yBase = 4.0;
  addTable('F2', 13.2, 9.0, 4.0, 1.6, 0.79, MAT.wood, MAT.woodDark, {
    sight: false, topT: 0.085,
    hide: { id: 'meeting_table', label: '会议桌下方', yaw: Math.PI / 2, ix: 11.05, iz: 9.0 }
  });
  // 椅子
  addChair('F2', 12.0, 7.82, 0, {});
  addChair('F2', 14.3, 7.82, 0, {});
  addChair('F2', 12.0, 10.2, Math.PI, {});
  addChair('F2', 14.3, 10.2, Math.PI, {});
  addChair('F2', 15.68, 9.0, -Math.PI / 2, {});
  // 桌面文件、杯子、投影仪
  for (let i = 0; i < 4; i++) addBox(12.0 + i * 0.62, 4.79, 8.7 + (i % 2) * 0.5, 0.24, 0.015, 0.32, MAT.cloth, { cast: false, ry: RND() * 2 });
  addCylinder(14.4, 4.79, 8.72, 0.05, 0.04, 0.11, MAT.metalWhite, { seg: 10, cast: false });
  addProp('F2', 13.85, 9.35, 0.42, 0.13, 0.34, MAT.metalDark, { y: 4.79, sight: false, collide: false, cast: false });
  // 靠前墙的矮柜
  addProp('F2', 11.3, 13.25, 3.0, 0.95, 0.62, MAT.woodDark, { tag: 'counter', sight: false, ry: 0 });
  addBox(11.8, 0.95, 13.25, 0.5, 0.36, 0.38, MAT.metalDark, { cast: false });
  addBox(10.4, 0.95, 13.25, 0.38, 0.28, 0.42, MAT.metalRust, { cast: false });
  // 北墙上的疏散图板
  const boardTex = signTexture('紧急疏散', 'EVACUATION PLAN · LEVEL 2', { w: 768, h: 384, bg: '#141d1f', fg: '#e6d7ad', subFg: '#8fb1a7', borderColor: 'rgba(230,215,173,0.4)' });
  addWallSign(boardTex, 13.0, 5.75, 4.13, 2.7, 1.35, 0);
  // 储物柜
  addLocker('F2', 9.42, 5.25, 'E', { hide: { id: 'meeting_locker', label: '会议室储物柜' }, mat: MAT.metalGreen });
}

/* ================= 二楼走廊 ================= */
function furnishF2Corridor() {
  addSimpleBench(2.7, 12.95, 1.7, false, 'F2');
  addPlantPot('F2', -8.15, -12.8, 1.05);
  addPlantPot('F2', 8.15, -12.8, 0.95);
  // 走廊尽头的推车
  addProp('F2', 7.9, 6.0, 0.54, 0.85, 0.9, MAT.metalWhite, { tag: 'cart', sight: false });
  addCylinder(7.9, 4.85, 6.0, 0.18, 0.16, 0.22, MAT.metal, { seg: 12, cast: false });
}

/* ================= 屋顶 ================= */
function addRoofPropBox(x, z, w, h, d, mat, opts = {}) {
  return addProp('ROOF', x, z, w, h, d, mat, Object.assign({ y: 8, tag: 'roofProp', sight: false }, opts));
}

function buildRoofProps() {
  const y = 8.0;
  // 停机坪
  const padMat = new THREE.MeshStandardMaterial({ map: helipadTexture, transparent: true, roughness: 0.87, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(9.9, 9.9), padMat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(-3.5, y + 0.026, 0.5);
  scene.add(pad);
  // 停机坪周边地面灯（求援后由暗黄转为绿色）
  const markerMat = new THREE.MeshBasicMaterial({ color: 0x6a5a2a, toneMapped: false });
  helipadMarkers.push(markerMat);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.045, 0.12), markerMat);
    lid.position.set(-3.5 + Math.cos(a) * 4.82, y + 0.035, 0.5 + Math.sin(a) * 4.82);
    lid.rotation.y = -a;
    scene.add(lid);
  }
  // 停机坪旁的信号灯杆（发送求援后点亮）
  addCylinder(-3.5, y, -5.55, 0.075, 0.09, 2.1, MAT.metalDark, { seg: 8 });
  addCylinder(-3.5, y + 2.05, -5.55, 0.24, 0.16, 0.16, MAT.metalDark, { seg: 12 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0x302a1c, toneMapped: false });
  addSphere(-3.5, y + 2.23, -5.55, 0.13, beaconMat, { cast: false });
  helipadMarkers.push(beaconMat);
  helipadBeacon.position.set(-3.5, y + 2.1, -5.4);
  addCollider('ROOF', -3.62, -3.38, -5.67, -5.43, { tag: 'roofProp', blocksSight: false });

  // 空调机组
  addACUnit('ROOF', 2.6, 6.6, { y, w: 2.3, h: 1.3, d: 1.2 });
  addACUnit('ROOF', -14.3, 2.6, { y, w: 2.0, h: 1.25, d: 1.1 });
  // 水箱
  addCylinder(-14.2, y, 10.6, 1.12, 1.12, 2.25, MAT.metalRust, { seg: 20, uv: [2, 1.2] });
  addCylinder(-14.2, y + 2.25, 10.6, 0.4, 1.12, 0.3, MAT.metalDark, { seg: 20 });
  addCollider('ROOF', -15.1, -13.3, 9.7, 11.5, { tag: 'roofProp', blocksSight: true });
  // 通风管
  addCylinder(7.6, y, -9.5, 0.34, 0.36, 1.35, MAT.metal, { seg: 12 });
  addCylinder(7.6, y + 1.35, -9.5, 0.52, 0.38, 0.18, MAT.metalDark, { seg: 12 });
  addCollider('ROOF', 7.25, 7.95, -9.85, -9.15, { tag: 'roofProp', blocksSight: false });
  addCylinder(5.8, y, 10.8, 0.3, 0.32, 0.9, MAT.metal, { seg: 12 });
  addCollider('ROOF', 5.5, 6.1, 10.5, 11.1, { tag: 'roofProp', blocksSight: false });
  // 天线
  addCylinder(-16.2, y, -9.4, 0.05, 0.07, 4.2, MAT.metalDark, { seg: 8 });
  addBox(-16.2, y + 3.4, -9.4, 1.0, 0.035, 0.035, MAT.metalDark, { cast: false });
  addIndicator(-16.2, y + 4.24, -9.4, 0xff5548, 0.07, 0.09, 0.09, 0.09);
  addCollider('ROOF', -16.32, -16.08, -9.52, -9.28, { tag: 'roofProp', blocksSight: false });
  // 缆线
  addBox(-4.0, y + 0.03, 11.9, 12.0, 0.04, 0.14, MAT.rubber, { cast: false });
  addBox(10.5, y + 0.03, 2.0, 0.14, 0.04, 12.0, MAT.rubber, { cast: false });
}

/* ================= 配电小楼室内 ================= */
function furnishShedInterior() {
  // ---- 地面层门厅 ----
  addProp('F1', 8.15, 41.2, 0.62, 1.35, 1.2, MAT.metal, { tag: 'cabinet', sight: false });
  addCylinder(8.35, 0, 39.3, 0.34, 0.34, 1.0, MAT.metalRust, { seg: 14 });
  addCollider('F1', 8.0, 8.7, 38.95, 39.65, { tag: 'barrel', blocksSight: false });
  // 地面警示条与配电柜
  addBox(12.0, 0.011, 39.6, 2.4, 0.012, 0.5, MAT.hazard, { uv: [2, 0.6], cast: false });
  // 靠门厅前墙的配电柜（不要挡住通往楼梯厅的开口）
  addProp('F1', 9.35, 38.72, 1.05, 1.65, 0.55, MAT.metalDark, { tag: 'cabinet', sight: false });
  addBox(9.35, 0.55, 39.0, 0.88, 0.82, 0.03, MAT.dark, { cast: false });
  for (let i = 0; i < 3; i++) addIndicator(9.08 + i * 0.24, 1.25, 39.02, i === 1 ? 0xffb04f : 0x7be4ae, 0.025, 0.045, 0.045, 0.015);
  // ---- 地下室：配电室（门厅正下方） ----
  const y = -3.2;
  // 主隔离开关柜
  addBox(12.0, y, 38.68, 1.7, 1.86, 0.5, MAT.metalDark, { uv: [1.5, 1.5] });
  addBox(12.0, y + 0.18, 38.95, 1.5, 1.5, 0.045, MAT.dark, { cast: false });
  // 面板仪表
  for (let i = 0; i < 3; i++) addCylinder(11.45 + i * 0.38, y + 1.42, 38.985, 0.075, 0.075, 0.03, MAT.metal, { rx: Math.PI / 2, seg: 12 });
  // 红色指示灯
  const led = addIndicator(12.52, y + 1.45, 38.985, 0xff4b3d, 0.04, 0.075, 0.075, 0.035);
  // 大闸刀
  const lever = new THREE.Group();
  lever.position.set(12.1, y + 0.95, 39.02);
  const leverBar = addBoxMeshOnly(0.12, 0.52, 0.07, MAT.metalRed, 0, 0.2, 0.02);
  const leverKnob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), MAT.metalRed);
  leverKnob.position.set(0, 0.47, 0.06); leverKnob.castShadow = true;
  lever.add(leverBar, leverKnob);
  lever.rotation.z = -0.55;
  scene.add(lever);
  powerBreakerModel = { led, lever, on: false };
  addCollider('SHED_B', 11.15, 12.85, 38.4, 39.0, { tag: 'breaker', blocksSight: true });
  // 其他开关柜
  addBox(9.05, y, 38.68, 1.15, 1.8, 0.5, MAT.metal, { uv: [1.2, 1.5] });
  addBox(14.95, y, 38.68, 1.15, 1.8, 0.5, MAT.metal, { uv: [1.2, 1.5] });
  addCollider('SHED_B', 8.45, 9.65, 38.4, 39.0, { tag: 'cabinet', blocksSight: true });
  addCollider('SHED_B', 14.35, 15.55, 38.4, 39.0, { tag: 'cabinet', blocksSight: true });
  for (let i = 0; i < 3; i++) addIndicator(8.75 + i * 0.24, y + 1.45, 38.42, i === 2 ? 0xffb04f : 0x7be4ae, 0.025, 0.045, 0.045, 0.015);
  for (let i = 0; i < 3; i++) addIndicator(14.65 + i * 0.24, y + 1.45, 38.42, i === 0 ? 0xffb04f : 0x7be4ae, 0.025, 0.045, 0.045, 0.015);
  // 电缆桥架
  addCableTray('SHED_B', 12.0, -0.65, 39.1, true, 7.0);
  addPipeRun(9.0, -0.75, 39.2, 9.0, -0.75, 41.8, 0.12, MAT.metalRust);
  addPipeRun(9.0, -0.75, 41.8, 9.0, -2.2, 41.8, 0.12, MAT.metalRust);
  addPipeRun(15.0, -0.75, 39.2, 15.0, -2.2, 39.2, 0.12, MAT.metalRust);
  // 地面警示与油渍
  addBox(12.0, y + 0.011, 39.55, 2.7, 0.012, 0.8, MAT.hazard, { uv: [2.8, 1], cast: false });
  addPuddle('SHED_B', 10.6, 40.4, 0.7, 0.4, 0.026);
  // 墙上标牌
  const bTex = signTexture('备用电源', 'EMERGENCY GENERATOR · ISOLATOR', { w: 640, h: 180, bg: '#182022', fg: '#e8d9b1', subFg: '#91a39e' });
  addWallSign(bTex, 12.0, y + 2.25, 38.41, 1.45, 0.42, 0);
  const dTex = dangerSignTexture;
  addWallSign(dTex, 13.6, y + 2.25, 38.41, 1.05, 0.42, 0);
  // 交互点
  interactables.push({ type: 'power', id: 'shed_power', name: '备用电源隔离开关', x: 12.0, y: y + 1.15, z: 39.3, radius: 2.75, level: 'SHED_B' });
}

function furnishF2RoofShed() {
  furnishComputer();
  furnishLab();
  furnishMeeting();
  furnishF2Corridor();
  buildRoofProps();
  furnishShedInterior();
}
