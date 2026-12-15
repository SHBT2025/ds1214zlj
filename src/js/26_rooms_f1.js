/* =====================================================================
   26 房间陈设（一楼 + 地下室）
   ===================================================================== */
function addColumn(x, z, h = 8) {
  addBox(x, 0, z, 0.86, 0.28, 0.86, MAT.concreteLight, { cast: false });
  addCylinder(x, 0, z, 0.3, 0.36, h - 0.55, MAT.concreteLight, { seg: 18, uv: [2, 2.6] });
  addBox(x, h - 0.36, z, 0.9, 0.26, 0.9, MAT.concreteLight, { cast: false });
  addBox(x, h - 0.1, z, 1.05, 0.1, 1.05, MAT.concreteLight, { cast: false });
  addCollider('F1', x - 0.36, x + 0.36, z - 0.36, z + 0.36, { tag: 'column', blocksSight: true });
}

function addDisplayCase(level, x, z, w, d, opts = {}) {
  const yBase = levelBase(level);
  const plinthH = opts.plinthH || 0.56;
  const glassH = opts.glassH || 1.08;
  const plinthMat = opts.plinthMat || MAT.concreteLight;
  addBox(x, yBase, z, w, plinthH, d, plinthMat, { uv: [w / 1.2, 1], cast: false });
  addBox(x, yBase + plinthH - 0.06, z, w + 0.06, 0.06, d + 0.06, MAT.metalDark, { cast: false });
  addBox(x, yBase + plinthH, z, w - 0.08, glassH, d - 0.08, MAT.glass, { cast: false, receive: false });
  addBox(x, yBase + plinthH + glassH, z, w + 0.02, 0.06, d + 0.02, MAT.metalDark, { cast: false });
  // 四角立柱
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addBox(x + sx * (w / 2 - 0.04), yBase + plinthH, z + sz * (d / 2 - 0.04), 0.055, glassH, 0.055, MAT.metalDark, { cast: false });
  }
  // 展品：简化的骨骼化石
  const by = yBase + plinthH + 0.08;
  const bone = MAT.bone;
  if (opts.kind === 'skull') {
    addSphere(x, by + 0.28, z, 0.26, bone, { sx: 1.15, sy: 0.85, sz: 1.25, ws: 12, hs: 8 });
    addBox(x, by + 0.1, z + 0.25, 0.22, 0.14, 0.34, bone, { cast: false });
    addBox(x, by + 0.42, z - 0.03, 0.14, 0.08, 0.62, bone, { cast: false });
    for (let i = 0; i < 5; i++) {
      addBox(x - 0.18 + i * 0.09, by + 0.38, z + 0.08, 0.035, 0.05, 0.36, bone, { cast: false });
      addBox(x - 0.16 + i * 0.08, by + 0.18, z + 0.33, 0.035, 0.11, 0.035, bone, { cast: false });
    }
    addBox(x - 0.14, by + 0.02, z - 0.05, 0.08, 0.08, 0.9, MAT.metalDark, { cast: false });
  } else {
    // 一段脊椎与肋骨
    addBox(x, by + 0.24, z, 0.1, 0.1, d * 0.6, bone, { cast: false });
    const n = Math.max(4, Math.floor(w * 2.4));
    for (let i = 0; i < n; i++) {
      const bx = x - w * 0.3 + (w * 0.6) * (i / (n - 1));
      addBox(bx, by + 0.06, z, 0.06, 0.26 + (i % 2) * 0.08, d * 0.36, bone, { cast: false });
      addBox(bx, by + 0.36, z, 0.05, 0.05, d * 0.42, bone, { cast: false });
    }
    addBox(x, by + 0.02, z, w * 0.55, 0.05, d * 0.5, MAT.woodDark, { cast: false });
  }
  addCollider(level, x - w / 2, x + w / 2, z - d / 2, z + d / 2, { tag: 'display', blocksSight: true });
}

function addSimpleBench(x, z, length = 1.8, alongZ = true, level = 'F1') {
  const yBase = levelBase(level);
  const w = alongZ ? 0.55 : length, d = alongZ ? length : 0.55;
  addBox(x, yBase + 0.4, z, w, 0.08, d, MAT.woodDark, { cast: false });
  addBox(x + (alongZ ? 0.25 : 0), yBase + 0.48, z + (alongZ ? 0 : 0.25), alongZ ? 0.06 : length, 0.55, alongZ ? length : 0.06, MAT.woodDark, { cast: false });
  addBox(x - 0.2, yBase, z - (alongZ ? length / 2 - 0.1 : 0), 0.06, 0.4, alongZ ? 0.06 : 0.5, MAT.metalDark, { cast: false });
  addBox(x - 0.2, yBase, z + (alongZ ? length / 2 - 0.1 : 0), 0.06, 0.4, alongZ ? 0.06 : 0.5, MAT.metalDark, { cast: false });
  addCollider(level, x - w / 2, x + w / 2, z - d / 2, z + d / 2, { tag: 'bench', blocksSight: false });
}

function addShelf(level, x, z, w, d, h, opts = {}) {
  const yBase = opts.y !== undefined ? opts.y : levelBase(level);
  const mat = opts.mat || MAT.metalDark;
  // 四角立柱
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addBox(x + sx * (w / 2 - 0.04), yBase, z + sz * (d / 2 - 0.04), 0.075, h, 0.075, mat, { cast: false });
  }
  const nBoards = opts.boards || 4;
  for (let i = 0; i <= nBoards; i++) {
    addBox(x, yBase + (h - 0.06) * (i / nBoards), z, w, 0.055, d, opts.boardMat || MAT.woodDark, { cast: false, uv: [w / 1.1, d / 1.1] });
  }
  // 背板
  addBox(x, yBase, z + d / 2 - 0.03, w, h, 0.035, opts.backMat || MAT.woodDark, { cast: false });
  addCollider(level, x - w / 2, x + w / 2, z - d / 2, z + d / 2, { tag: opts.tag || 'shelf', blocksSight: opts.sight !== false });
  // 摆放杂物
  const rnd = mulberry32(Math.floor((x * 37 + z * 91 + h * 11) * 100) || 7);
  for (let i = 0; i < nBoards; i++) {
    const boardY = yBase + (h - 0.06) * (i / nBoards) + 0.055;
    const count = Math.max(1, Math.floor(w / 0.55));
    for (let k = 0; k < count; k++) {
      if (rnd() < 0.3) continue;
      const cw = 0.22 + rnd() * 0.24, ch = 0.18 + rnd() * 0.24;
      const cx = x - w / 2 + 0.3 + (w - 0.6) * (k / Math.max(1, count - 1)) + (rnd() - 0.5) * 0.12;
      addBox(cx, boardY, z + (rnd() - 0.5) * 0.1, cw, ch, Math.min(0.32, d - 0.14), rnd() > 0.5 ? MAT.wood : MAT.doorMetal, { cast: false });
    }
  }
}

function addCableTray(level, x, y, z, alongX, len) {
  if (alongX) addBox(x, y, z, len, 0.08, 0.36, MAT.metalRust, { cast: false });
  else addBox(x, y, z, 0.36, 0.08, len, MAT.metalRust, { cast: false });
}

/* ================= 一楼大厅 ================= */
function furnishHall() {
  addColumn(-4.3, 2.8);
  addColumn(4.3, 2.8);
  addColumn(-4.3, 6.7);
  addColumn(4.3, 6.7);

  // 服务台（可躲入桌下）
  const rx = -5.45, rz = 11.45;
  addBox(rx, 1.06, rz, 2.8, 0.08, 0.98, MAT.woodDark, { uv: [2.4, 1] });
  addBox(rx, 0, rz + 0.42, 2.8, 1.04, 0.08, MAT.woodDark, { cast: false });
  addBox(rx - 1.36, 0, rz, 0.08, 1.04, 0.9, MAT.woodDark, { cast: false });
  addBox(rx + 1.36, 0, rz, 0.08, 1.04, 0.9, MAT.woodDark, { cast: false });
  addCollider('F1', rx - 1.42, rx + 1.42, rz - 0.51, rz + 0.51, { tag: 'counter', blocksSight: true });
  registerHideSpot({ id: 'hall_desk', label: '服务台下方', level: 'F1', type: 'desk', maxYaw: 0.42, camX: rx, camY: 0.6, camZ: rz, viewYaw: Math.PI, ix: rx + 0.3, iy: 0.55, iz: rz + 0.9, radius: 2.05 });
  addMonitor(rx - 0.7, 1.14, rz + 0.05, Math.PI, 1, 0.46);
  addDeskPhone(rx + 0.55, 1.14, rz - 0.06, 0.5);
  addBox(rx + 0.12, 1.14, rz + 0.15, 0.3, 0.03, 0.42, MAT.cloth, { cast: false });
  addBox(rx - 0.12, 1.17, rz + 0.15, 0.22, 0.02, 0.3, MAT.cloth, { cast: false, ry: 0.2 });
  // 一盏服务台小灯（低亮度自发光）
  addIndicator(rx - 1.05, 1.36, rz - 0.1, 0xffbf75, 0.11, 0.11, 0.16, 0.11);
  addBox(rx - 1.05, 1.1, rz - 0.1, 0.05, 0.26, 0.05, MAT.metalDark, { cast: false });

  // 展柜 A / B 与后侧霸王龙头骨
  addDisplayCase('F1', 5.05, 9.7, 1.55, 2.2, { kind: 'fossil' });
  addDisplayCase('F1', -4.65, 4.75, 1.55, 2.15, { kind: 'fossil', plinthMat: MAT.woodDark });
  addDisplayCase('F1', 0.0, -11.55, 3.5, 1.25, { kind: 'skull', plinthH: 0.62, glassH: 1.15, plinthMat: MAT.concrete });

  // 长椅
  addSimpleBench(-6.95, 5.0, 1.9, true);
  addSimpleBench(6.85, 4.9, 1.8, true);

  // 靠墙储物柜（躲藏点）
  addLocker('F1', -7.55, -5.6, 'E', { hide: { id: 'hall_locker', label: '大厅储物柜' }, mat: MAT.metalGreen });

  // 后展厅的消防柜 / 服务箱
  addProp('F1', 7.4, -9.2, 0.55, 1.25, 1.6, MAT.metalRed, { tag: 'prop', collide: true, sight: false });
  addBox(7.4, 1.25, -9.2, 0.12, 0.55, 0.9, MAT.metalWhite, { cast: false });
}

/* ================= 一楼厨房 ================= */
function furnishKitchen() {
  // 西墙操作台
  addProp('F1', -17.2, 8.2, 0.75, 0.94, 4.6, MAT.metal, { tag: 'counter', sight: false });
  addBox(-17.2, 0.94, 8.2, 0.82, 0.045, 4.66, MAT.metalWhite, { cast: false });
  // 水槽
  addBox(-17.2, 0.955, 7.45, 0.55, 0.05, 0.72, MAT.metalDark, { cast: false });
  addCylinder(-17.35, 0.98, 7.45, 0.035, 0.035, 0.34, MAT.metal, { seg: 8 });
  addBox(-17.2, 1.27, 7.45, 0.32, 0.035, 0.035, MAT.metal, { cast: false });
  // 前墙操作台（避开厨房窗）
  addProp('F1', -12.25, 13.26, 6.9, 0.94, 0.68, MAT.metal, { tag: 'counter', sight: false });
  addBox(-12.25, 0.94, 13.26, 6.96, 0.045, 0.74, MAT.metalWhite, { cast: false });
  // 灶台与锅
  addBox(-13.7, 0.985, 13.25, 1.45, 0.03, 0.55, MAT.black, { cast: false });
  for (let i = 0; i < 4; i++) addCylinder(-14.25 + i * 0.37, 1.02, 13.25, 0.12, 0.12, 0.025, MAT.metalDark, { seg: 12 });
  addCylinder(-14.25, 1.04, 13.25, 0.2, 0.22, 0.22, MAT.metal, { seg: 14 });
  addCylinder(-13.3, 1.04, 13.2, 0.16, 0.18, 0.18, MAT.metalDark, { seg: 14 });
  // 冰箱
  addProp('F1', -16.94, 4.35, 1.16, 2.06, 0.92, MAT.metalWhite, { tag: 'fridge', sight: true });
  addBox(-16.34, 0.9, 4.35, 0.04, 0.9, 0.06, MAT.metalDark, { cast: false });
  addBox(-16.34, 1.3, 4.35, 0.04, 0.28, 0.06, MAT.metalDark, { cast: false });
  // 备用操作台（可躲入桌下）
  addTable('F1', -12.3, 9.75, 2.55, 1.15, 0.9, MAT.metalWhite, MAT.metalDark, {
    hide: { id: 'kitchen_table', label: '厨房操作台下方', yaw: -Math.PI / 2, ix: -10.6, iz: 9.75 }, sight: false
  });
  // 挂锅
  const potMat = MAT.metalDark;
  for (let i = 0; i < 4; i++) {
    const px = -13.7 + i * 0.55;
    addCylinder(px, 2.55, 9.75, 0.15 + (i % 2) * 0.04, 0.14 + (i % 2) * 0.04, 0.12, potMat, { seg: 12 });
    addBox(px, 2.67, 9.75, 0.025, 0.5, 0.025, MAT.metalDark, { cast: false });
  }
  // 纸箱
  addCrate('F1', -9.25, 4.5, 0.72, {});
  addCrate('F1', -9.25, 4.5, 0.52, { lift: 0.72, ry: 0.25 });
  // 调味瓶等小物件
  for (let i = 0; i < 5; i++) addCylinder(-15.7 + i * 0.32, 0.985, 13.2, 0.045, 0.055, 0.18, i % 2 ? MAT.glassGreen : MAT.metalWhite, { seg: 8, cast: false });
}

/* ================= 一楼保安室 ================= */
function furnishSecurity() {
  // 保安控制台
  const dx = -14.05, dz = 0.2;
  addBox(dx, 0.8, dz, 2.9, 0.075, 1.05, MAT.woodDark, { uv: [2.4, 1] });
  addBox(dx - 1.1, 0, dz + 0.38, 0.65, 0.72, 0.46, MAT.metalDark, { cast: false });
  addBox(dx + 1.1, 0, dz + 0.38, 0.65, 0.72, 0.46, MAT.metalDark, { cast: false });
  addBox(dx, 0, dz - 0.48, 2.86, 0.72, 0.05, MAT.woodDark, { cast: false });
  addBox(dx - 1.42, 0, dz, 0.05, 0.72, 1.0, MAT.woodDark, { cast: false });
  addBox(dx + 1.42, 0, dz, 0.05, 0.72, 1.0, MAT.woodDark, { cast: false });
  addCollider('F1', dx - 1.46, dx + 1.46, dz - 0.53, dz + 0.53, { tag: 'table', blocksSight: true });
  registerHideSpot({ id: 'security_desk', label: '保安桌下方', level: 'F1', type: 'desk', maxYaw: 0.42, camX: dx, camY: 0.58, camZ: dz, viewYaw: -Math.PI / 2, ix: dx + 1.85, iy: 0.55, iz: dz, radius: 2.05 });
  addMonitor(dx - 0.75, 0.875, dz - 0.12, Math.PI / 2, 0, 0.48);
  addMonitor(dx - 0.1, 0.875, dz - 0.12, Math.PI / 2, 2, 0.44);
  addMonitor(dx + 0.52, 0.875, dz - 0.08, Math.PI / 2, 0, 0.4);
  addBox(dx + 0.25, 0.875, dz + 0.22, 0.55, 0.035, 0.2, MAT.dark, { cast: false });
  addDeskPhone(dx - 0.95, 0.875, dz + 0.28, 0.2);
  // 弹药盒（可拾取 +4 发）
  addBox(-12.95, 0.875, dz + 0.08, 0.32, 0.19, 0.22, MAT.metalGreen, { cast: false });
  addBox(-12.95, 1.065, dz + 0.08, 0.16, 0.035, 0.045, MAT.metalDark, { cast: false });
  addIndicator(-12.95, 0.985, dz + 0.195, 0x8ff0bb, 0.018, 0.07, 0.025, 0.02);
  interactables.push({ type: 'ammo', id: 'ammo_security', x: -12.95, y: 1.02, z: dz + 0.1, radius: 2.0, level: 'F1' });
  // 文件柜
  addProp('F1', -17.25, 2.15, 0.62, 1.35, 1.0, MAT.metal, { tag: 'cabinet', sight: false });
  addBox(-16.93, 0.2, 2.15, 0.02, 0.03, 0.78, MAT.metalDark, { cast: false });
  addBox(-16.93, 0.68, 2.15, 0.02, 0.03, 0.78, MAT.metalDark, { cast: false });
  addBox(-16.93, 1.12, 2.15, 0.02, 0.03, 0.78, MAT.metalDark, { cast: false });
  // 南墙两个储物柜，其中一个是躲藏点
  addLocker('F1', -16.7, -3.56, 'S', { mat: MAT.metalBlue });
  addLocker('F1', -15.62, -3.56, 'S', { hide: { id: 'security_locker', label: '保安室储物柜' }, mat: MAT.metalGreen });
  // 椅子
  addChair('F1', dx + 0.1, dz + 0.95, 0.1, {});
  // 墙上软木板
  addBox(-17.56, 1.25, 0.8, 0.045, 1.05, 1.5, MAT.woodDark, { cast: false });
  for (let i = 0; i < 5; i++) addBox(-17.53, 1.35 + (i % 2) * 0.28, 0.35 + (i % 3) * 0.36, 0.025, 0.22, 0.25, MAT.cloth, { cast: false });
}

/* ================= 一楼档案室 ================= */
function furnishArchive() {
  addShelf('F1', -14.4, -11.05, 3.6, 0.62, 2.2, { boards: 5 });
  addShelf('F1', -14.55, -8.45, 3.25, 0.62, 2.2, { boards: 5 });
  addShelf('F1', -17.22, -10.1, 0.62, 2.25, 2.2, { boards: 5 });
  addShelf('F1', -10.65, -6.15, 2.25, 0.62, 2.05, { boards: 4 });
  // 储物柜躲藏点
  addLocker('F1', -17.24, -5.55, 'E', { hide: { id: 'archive_locker', label: '档案室储物柜' }, mat: MAT.metalBlue });
  // 地上的档案箱
  addCrate('F1', -9.45, -12.55, 0.85, {});
  addCrate('F1', -10.45, -12.55, 0.68, {});
  addCrate('F1', -9.5, -12.5, 0.52, { lift: 0.85, ry: 0.3 });
  addCrate('F1', -9.35, -4.95, 0.7, {});
  // 倒下的椅子
  addChair('F1', -12.4, -10.0, 0.7, {});
  addBox(-12.4, 0.94, -10.0, 0.46, 0.3, 0.06, MAT.fabricGreen, { cast: false, ry: 0.7 });
  // 散落文件
  for (let i = 0; i < 8; i++) addBox(-11 + RND() * 1.4, 0.013, -9.4 + RND() * 1.2, 0.22, 0.012, 0.3, MAT.cloth, { cast: false, ry: RND() * 3 });
}

/* ================= 一楼控制室 ================= */
function furnishControl() {
  // 主控制台
  const dx = 12.8, dz = 6.0;
  addBox(dx, 0.82, dz, 3.4, 0.08, 1.15, MAT.woodDark, { uv: [2.6, 1] });
  addBox(dx - 1.35, 0, dz, 0.12, 0.78, 1.02, MAT.metalDark, { cast: false });
  addBox(dx + 1.35, 0, dz, 0.12, 0.78, 1.02, MAT.metalDark, { cast: false });
  addBox(dx, 0.25, dz - 0.52, 2.6, 0.06, 0.04, MAT.metalDark, { cast: false });
  addBox(dx + 0.85, 0, dz + 0.38, 0.66, 0.72, 0.4, MAT.metalDark, { cast: false });
  addCollider('F1', dx - 1.72, dx + 1.72, dz - 0.58, dz + 0.58, { tag: 'table', blocksSight: true });
  registerHideSpot({ id: 'control_desk', label: '控制台下方', level: 'F1', type: 'desk', maxYaw: 0.42, camX: dx - 0.25, camY: 0.58, camZ: dz, viewYaw: Math.PI, ix: dx - 0.25, iy: 0.55, iz: dz + 1.05, radius: 2.05 });
  // 主控制台上的终端
  addMonitor(dx + 0.35, 0.9, dz - 0.12, 0, 0, 0.5);
  addMonitor(dx + 1.02, 0.9, dz - 0.12, 0, 2, 0.48);
  addMonitor(dx + 0.68, 0.9, dz + 0.18, 0.0, 3, 0.42);
  addBox(dx + 0.55, 0.9, dz + 0.36, 0.55, 0.03, 0.2, MAT.dark, { cast: false });
  addDeskPhone(dx + 0.1, 0.9, dz + 0.32, 0.1);

  // 无线电控制台（可交互）
  const rx = dx - 1.15, rz = dz - 0.06;
  const radio = new THREE.Group();
  radio.add(addBoxMeshOnly(0.62, 0.3, 0.36, MAT.metalDark, 0, 0.15, 0));
  radio.add(addBoxMeshOnly(0.55, 0.2, 0.02, MAT.dark, 0, 0.16, 0.19));
  // 旋钮
  for (const [ox, oy] of [[-0.17, 0.22], [-0.02, 0.22], [0.15, 0.12]]) {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 12), MAT.metal);
    knob.rotation.x = Math.PI / 2; knob.position.set(ox, oy, 0.21); radio.add(knob);
  }
  // 天线
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.72, 6), MAT.metal);
  ant.position.set(0.24, 0.62, -0.08); ant.rotation.z = -0.18; radio.add(ant);
  radio.position.set(rx, 0.9, rz);
  scene.add(radio);
  radioControlModel = radio;
  addIndicator(rx - 0.23, 1.1, rz + 0.2, 0xff5a48, 0.04, 0.055, 0.055, 0.025);
  interactables.push({ type: 'radio', id: 'control_radio', name: '无线电控制台', x: rx, y: 1.05, z: rz + 0.32, radius: 2.5, level: 'F1' });

  // 靠前墙的辅助控制台
  const dx2 = 13.4, dz2 = 13.25;
  addProp('F1', dx2, dz2, 4.45, 0.92, 0.66, MAT.metalDark, { tag: 'counter', sight: false });
  addBox(dx2, 0.92, dz2, 4.5, 0.045, 0.7, MAT.metal, { cast: false });
  addMonitor(12.35, 0.965, dz2 - 0.03, Math.PI, 2, 0.48);
  addMonitor(13.25, 0.965, dz2 - 0.03, Math.PI, 1, 0.5);
  addMonitor(14.65, 0.965, dz2 - 0.03, Math.PI, 0, 0.46);
  for (let i = 0; i < 6; i++) addIndicator(11.65 + i * 0.24, 1.02, dz2 - 0.18, i % 2 ? 0xffc266 : 0x77e6b4, 0.03, 0.08, 0.03, 0.02);
  // 文件柜 + 储物柜
  addProp('F1', 8.45, 12.65, 0.6, 1.4, 1.0, MAT.metal, { tag: 'cabinet', sight: false });
  addLocker('F1', 17.24, 11.45, 'W', { hide: { id: 'control_locker', label: '控制室储物柜' }, mat: MAT.metalGreen });
  addChair('F1', 14.55, 6.75, 0.35, {});
}

/* ================= 地下室走廊 ================= */
function furnishB1Corridor() {
  // 顶部管线
  addCableTray('B1', 0, -0.55, 0.2, true, 26.2);
  addPipeRun(-5.6, -0.72, -4.5, 7.6, -0.72, -4.5, 0.13, MAT.metalRust);
  addPipeRun(-5.6, -0.86, 9.0, 7.6, -0.86, 9.0, 0.11, MAT.metalGreen);
  addPipeRun(-5.6, -0.8, 0.0, -5.6, -0.8, 13.2, 0.11, MAT.metalRust);
  addCylinder(2.5, -0.78, -4.5, 0.22, 0.22, 0.1, MAT.metalDark, { rz: Math.PI / 2, seg: 10 });
  addCylinder(4.2, -0.78, -4.5, 0.22, 0.22, 0.1, MAT.metalDark, { rz: Math.PI / 2, seg: 10 });
  // 木箱与推车
  addCrate('B1', -5.1, -4.4, 0.88, {});
  addCrate('B1', -5.1, -4.4, 0.58, { lift: 0.88, ry: 0.3 });
  addCrate('B1', 6.9, 4.6, 0.95, {});
  addCrate('B1', 6.9, 5.65, 0.72, {});
  // 铁架推车
  addBox(6.35, -3.55, 1.8, 0.85, 0.06, 1.45, MAT.metalDark, { cast: false });
  addBox(6.35, -3.95, 1.8, 0.85, 0.06, 1.45, MAT.metalDark, { cast: false });
  for (const sx of [-0.38, 0.38]) for (const sz of [-0.66, 0.66]) addBox(6.35 + sx, -3.95, 1.8 + sz, 0.045, 0.42, 0.045, MAT.metal, { cast: false });
  addCollider('B1', 5.9, 6.8, 1.05, 2.55, { tag: 'cart', blocksSight: false });
  // 水渍
  addPuddle('B1', 1.8, 1.6, 1.3, 0.65);
  addPuddle('B1', 2.3, -7.8, 0.9, 0.45);
  addPuddle('B1', -1.4, 11.0, 0.7, 0.4);
  // 储物柜躲藏点
  addLocker('B1', -5.56, 12.25, 'E', { hide: { id: 'b1_locker', label: '地下室储物柜' }, mat: MAT.metalBlue });
  // 楼层指示牌底板
  addBox(-5.86, -2.8, 0.0, 0.03, 0.55, 1.1, MAT.metalDark, { cast: false });
  addIndicator(-5.8, -2.45, 0.0, 0xffbb66, 0.03, 0.05, 0.05, 0.3);
}

/* ================= 地下室电源室 ================= */
function furnishPowerRoom() {
  const y = -4.0;
  // 发电机组
  addBox(-12.3, y, -8.4, 4.3, 0.24, 2.15, MAT.metalDark, { uv: [3, 1] });
  addBox(-12.95, y + 0.24, -8.4, 2.0, 1.15, 1.3, MAT.metalRed, { uv: [1.6, 1.2] });
  // 缸体细节
  for (let i = 0; i < 5; i++) addBox(-13.65 + i * 0.39, y + 1.39, -8.4, 0.24, 0.22, 1.15, MAT.metalDark, { cast: false });
  addBox(-13.68, y + 0.34, -7.68, 1.35, 0.18, 0.06, MAT.metal, { cast: false });
  // 交流发电机（横向圆柱）
  addCylinder(-10.55, y + 0.78, -8.4, 0.66, 0.66, 1.5, MAT.metalGreen, { rz: Math.PI / 2, seg: 18, uv: [2, 1] });
  addCylinder(-9.76, y + 0.78, -8.4, 0.72, 0.72, 0.12, MAT.metalDark, { rz: Math.PI / 2, seg: 18 });
  // 散热器
  addBox(-14.22, y + 0.24, -8.4, 0.36, 1.35, 1.55, MAT.metalDark, { uv: [1, 1.4] });
  for (let i = 0; i < 5; i++) addBox(-14.42, y + 0.35 + i * 0.23, -8.4, 0.03, 0.09, 1.25, MAT.metalRust, { cast: false });
  // 排气管
  addPipeRun(-13.55, y + 1.45, -8.95, -13.55, y + 2.9, -8.95, 0.11, MAT.metalRust);
  addCylinder(-13.55, y + 2.86, -8.95, 0.2, 0.2, 0.75, MAT.metalRust, { rz: Math.PI / 2, seg: 10 });
  addPipeRun(-13.1, y + 3.3, -8.95, -11.4, y + 3.3, -8.95, 0.11, MAT.metalRust);
  // 燃油箱
  addCylinder(-16.1, y, -11.5, 0.9, 0.9, 2.25, MAT.metalRust, { seg: 18, uv: [2, 1] });
  addCylinder(-16.1, y + 2.25, -11.5, 0.72, 0.9, 0.18, MAT.metalDark, { seg: 18 });
  addPipeRun(-16.1, y + 1.0, -11.5, -13.9, y + 0.95, -9.2, 0.075, MAT.metalDark);
  addCollider('B1', -16.85, -15.35, -12.25, -10.75, { tag: 'tank', blocksSight: true });
  // 主控制柜（发电机东端）
  addBox(-9.88, y + 0.24, -8.4, 0.34, 1.55, 1.12, MAT.metalDark, { cast: false });
  addBox(-9.69, y + 0.55, -8.4, 0.025, 0.85, 0.82, MAT.dark, { cast: false });
  for (let i = 0; i < 4; i++) addCylinder(-9.67, y + 1.18, -8.72 + i * 0.2, 0.055, 0.055, 0.035, MAT.metal, { rz: Math.PI / 2, seg: 10 });
  const genLed = addIndicator(-9.67, y + 1.48, -8.4, 0xff5045, 0.03, 0.025, 0.08, 0.2);
  addIndicator(-9.67, y + 0.72, -8.55, 0x6d86c8, 0.02, 0.025, 0.035, 0.05);
  // 警示条
  addBox(-10.1, y + 2.0, -8.4, 0.06, 0.2, 2.2, MAT.hazard, { cast: false, uv: [1.5, 1] });
  addCollider('B1', -14.45, -9.6, -9.5, -7.3, { tag: 'generator', blocksSight: true });
  generatorModel = { led: genLed };
  // 发电机提示（可交互线索）
  interactables.push({ type: 'clue', id: 'generator_clue', name: '发电机组', x: -9.35, y: y + 1.2, z: -8.4, radius: 2.5, level: 'B1' });

  // 配电柜
  addProp('B1', -9.2, -13.24, 0.95, 1.9, 0.55, MAT.metal, { tag: 'cabinet', sight: true });
  addProp('B1', -10.35, -13.24, 0.95, 1.9, 0.55, MAT.metalDark, { tag: 'cabinet', sight: true });
  for (let i = 0; i < 3; i++) addIndicator(-9.55, y + 1.45, -12.95, i === 0 ? 0xffb04f : 0x7be4ae, 0.025, 0.04, 0.04, 0.015);
  // 电缆桥架与管道
  addCableTray('B1', -12.0, y + 3.45, -6.4, true, 8.5);
  addPipeRun(-17.0, y + 3.25, -3.0, -7.0, y + 3.25, -3.0, 0.16, MAT.metalRust);
  addPipeRun(-7.0, y + 3.25, -3.0, -7.0, y + 3.25, -12.8, 0.13, MAT.metalRust);
  // 储物柜躲藏点
  addLocker('B1', -17.2, -5.2, 'E', { hide: { id: 'power_locker', label: '电源室储物柜' }, mat: MAT.metalGreen });
  // 油渍
  addPuddle('B1', -11.6, -6.9, 0.8, 0.45);
}

/* ================= 地下泵房 ================= */
function furnishPumpRoom() {
  const y = -4.0;
  // 两个立式储罐
  for (const [tx, tz] of [[-15.35, 2.1], [-15.35, 7.5]]) {
    addCylinder(tx, y, tz, 1.12, 1.12, 2.75, MAT.metalBlue, { seg: 22, uv: [2.4, 1.3] });
    addCylinder(tx, y + 2.75, tz, 0.45, 1.12, 0.36, MAT.metalDark, { seg: 22 });
    addCylinder(tx, y + 3.11, tz, 0.16, 0.16, 0.28, MAT.metalRust, { seg: 10 });
    for (let i = 0; i < 3; i++) addCylinder(tx, y + 0.35 + i * 0.8, tz, 1.14, 1.14, 0.07, MAT.metalDark, { seg: 22, cast: false });
    addCollider('B1', tx - 0.93, tx + 0.93, tz - 0.93, tz + 0.93, { tag: 'tank', blocksSight: true });
  }
  // 管道连接
  addPipeRun(-15.35, y + 2.2, 3.2, -15.35, y + 2.2, 6.4, 0.13, MAT.metalRust);
  addPipeRun(-15.35, y + 2.65, 3.2, -11.4, y + 2.65, 3.2, 0.12, MAT.metalRust);
  addPipeRun(-11.4, y + 2.65, 3.2, -11.4, y + 1.05, 3.2, 0.12, MAT.metalRust);
  addPipeRun(-15.35, y + 2.65, 6.4, -13.6, y + 2.65, 6.4, 0.11, MAT.metalGreen);
  addPipeRun(-13.6, y + 2.65, 6.4, -13.6, y + 3.35, 6.4, 0.11, MAT.metalGreen);
  addPipeRun(-13.6, y + 3.35, 6.4, -6.5, y + 3.35, 6.4, 0.11, MAT.metalGreen);
  // 水泵机组
  for (const [px, pz] of [[-10.9, 2.3], [-11.3, 9.6]]) {
    addBox(px, y, pz, 1.7, 0.2, 1.15, MAT.metalDark, { cast: false });
    addBox(px, y + 0.2, pz, 1.25, 0.8, 0.85, MAT.metalGreen, { uv: [1.2, 1] });
    addCylinder(px - 0.85, y + 0.55, pz, 0.37, 0.37, 0.95, MAT.metal, { rz: Math.PI / 2, seg: 14 });
    addCylinder(px + 0.55, y + 0.66, pz, 0.18, 0.18, 0.95, MAT.metalDark, { rz: Math.PI / 2, seg: 10 });
    addCollider('B1', px - 1.28, px + 1.28, pz - 0.62, pz + 0.62, { tag: 'pump', blocksSight: true });
    addPipeRun(px + 0.95, y + 0.66, pz, px + 0.95, y + 2.35, pz, 0.12, MAT.metalRust);
  }
  // 阀门手轮
  for (const v of [[-13.6, 1.1, 6.4], [-15.35, 2.3, 5.0]]) addCylinder(v[0], y + v[1], v[2], 0.28, 0.28, 0.06, MAT.metalRed, { rz: Math.PI / 2, seg: 16 });
  // 储物柜
  addLocker('B1', -17.2, 12.25, 'E', { hide: { id: 'pump_locker', label: '泵房储物柜' }, mat: MAT.metalBlue });
  // 积水
  addPuddle('B1', -11.0, 5.7, 1.8, 1.0);
  addPuddle('B1', -8.0, 10.6, 1.0, 0.6);
  addCableTray('B1', -11.0, y + 3.3, 5.2, true, 10.0);
}

/* ================= 地下室储藏间 ================= */
function furnishStorage() {
  const y = -4.0;
  addShelf('B1', 12.8, 2.0, 4.5, 0.66, 2.25, { boards: 5 });
  addShelf('B1', 12.8, 12.1, 4.5, 0.66, 2.25, { boards: 5 });
  addShelf('B1', 17.2, 6.7, 0.66, 4.2, 2.25, { boards: 5 });
  addCrate('B1', 9.55, 3.4, 0.95, {});
  addCrate('B1', 9.55, 3.4, 0.62, { lift: 0.95, ry: 0.25 });
  addCrate('B1', 10.6, 3.55, 0.72, {});
  addCrate('B1', 15.8, 10.4, 0.98, {});
  addCrate('B1', 16.0, 11.3, 0.66, {});
  addCableTray('B1', 12.7, y + 3.35, 8.2, true, 8.6);
  addLocker('B1', 8.45, 12.85, 'E', { hide: { id: 'storage_locker', label: '储藏间储物柜' }, mat: MAT.metalGreen });
  // 贴着门口右侧的货箱（不挡路）
  addCrate('B1', 8.7, 5.4, 0.8, {});
}

function furnishF1AndB1() {
  furnishHall();
  furnishKitchen();
  furnishSecurity();
  furnishArchive();
  furnishControl();
  furnishB1Corridor();
  furnishPowerRoom();
  furnishPumpRoom();
  furnishStorage();
}
