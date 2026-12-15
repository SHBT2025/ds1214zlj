/* =====================================================================
   24 家具与道具生成器（全部由基础几何体拼装）
   ===================================================================== */
const monitorScreenMats = monitorTextures.map((tex, i) => {
  const m = new THREE.MeshBasicMaterial({ map: tex, color: 0xffffff, toneMapped: false, fog: true });
  m.userData.baseColor = i === 2 ? 0xa8e6c0 : 0x9ed0dc;
  monitorMats.push(m);
  return m;
});

function levelBase(level) { return LEVELS[level].base; }

/* 带碰撞的立方体道具。yBase 默认为楼层地面。 */
function addProp(level, x, z, w, h, d, mat, opts = {}) {
  const yBase = opts.y !== undefined ? opts.y : levelBase(level);
  const ry = opts.ry || 0;
  const mesh = addBox(x, yBase, z, w, h, d, mat, { ry, uv: opts.uv, cast: opts.cast, receive: opts.receive });
  if (opts.collide !== false) {
    const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry));
    const cw = w * c + d * s, cd = w * s + d * c;
    addCollider(level, x - cw / 2, x + cw / 2, z - cd / 2, z + cd / 2, {
      tag: opts.tag || 'prop', blocksSight: !!opts.sight, nav: opts.nav !== false, y0: yBase, y1: yBase + h
    });
  }
  return mesh;
}

function addCylProp(level, x, z, r, h, mat, opts = {}) {
  const yBase = opts.y !== undefined ? opts.y : levelBase(level);
  const mesh = addCylinder(x, yBase, z, opts.rTop !== undefined ? opts.rTop : r, r, h, mat, { seg: opts.seg || 16, uv: opts.uv });
  if (opts.collide !== false) {
    const hr = r * (opts.colScale || 0.82);
    addCollider(level, x - hr, x + hr, z - hr, z + hr, { tag: opts.tag || 'prop', blocksSight: !!opts.sight, nav: opts.nav !== false, y0: yBase, y1: yBase + h });
  }
  return mesh;
}

function registerHideSpot(o) {
  const spot = {
    id: o.id, label: o.label, level: o.level,
    camX: o.camX, camY: o.camY, camZ: o.camZ, viewYaw: o.viewYaw,
    type: o.type || 'locker', maxYaw: o.maxYaw !== undefined ? o.maxYaw : (o.type === 'desk' ? 0.42 : 0.2),
    maxPitch: 0.38
  };
  hidingSpots.push(spot);
  interactables.push({ type: 'hide', spot, x: o.ix, y: o.iy, z: o.iz, radius: o.radius || 2.2, level: o.level });
  return spot;
}

function facingInfo(face) {
  // 返回门的朝向、相机 yaw、外法线、交互偏移
  switch (face) {
    case 'N': return { nx: 0, nz: -1, yaw: 0 };
    case 'S': return { nx: 0, nz: 1, yaw: Math.PI };
    case 'E': return { nx: 1, nz: 0, yaw: -Math.PI / 2 };
    default:  return { nx: -1, nz: 0, yaw: Math.PI / 2 };
  }
}

/* 储物柜（可指定为躲藏点） */
function addLocker(level, x, z, face = 'S', opts = {}) {
  const yBase = opts.y !== undefined ? opts.y : levelBase(level);
  const f = facingInfo(face);
  const alongX = face === 'N' || face === 'S';
  const W = 0.95, D = 0.58, H = 1.92;
  const bw = alongX ? W : D, bd = alongX ? D : W;
  const mat = opts.mat || MAT.metalGreen;
  const body = addBox(x, yBase, z, bw, H, bd, mat, { uv: [1.2, 1.8] });
  // 门板（朝向 face 的略突出薄板）
  const doorW = alongX ? W - 0.08 : 0.035, doorD = alongX ? 0.035 : W - 0.08;
  const fx = x + f.nx * (bd / 2 + 0.018), fz = z + f.nz * (bd / 2 + 0.018);
  addBox(fx, yBase + 0.08, fz, doorW, H - 0.14, doorD, opts.doorMat || MAT.metalDark, { cast: false });
  // 通风百叶
  for (let i = 0; i < 3; i++) {
    const vy = yBase + H - 0.32 - i * 0.09;
    if (alongX) addBox(fx + f.nx * 0.02, vy, fz + f.nz * 0.02, 0.42, 0.035, 0.022, MAT.black, { cast: false, receive: false });
    else addBox(fx + f.nx * 0.02, vy, fz + f.nz * 0.02, 0.022, 0.035, 0.42, MAT.black, { cast: false, receive: false });
  }
  // 把手
  const hx = fx + f.nx * 0.045 + (alongX ? 0.31 : 0), hz = fz + f.nz * 0.045 + (alongX ? 0 : 0.31);
  addBox(hx, yBase + 0.92, hz, 0.045, 0.2, 0.045, MAT.metal, { cast: false });
  addCollider(level, x - bw / 2, x + bw / 2, z - bd / 2, z + bd / 2, { tag: 'locker', blocksSight: true, y0: yBase, y1: yBase + H });
  if (opts.hide) {
    registerHideSpot({
      id: opts.hide.id, label: opts.hide.label || opts.label || '储物柜', level, type: 'locker', maxYaw: 0.22,
      camX: x, camY: yBase + 1.36, camZ: z, viewYaw: f.yaw,
      ix: x + f.nx * (Math.max(bw, bd) / 2 + 0.38), iy: yBase + 1.2, iz: z + f.nz * (Math.max(bw, bd) / 2 + 0.38),
      radius: opts.hide.radius || 2.15
    });
  }
  return body;
}

/* 桌子（会议室长桌 / 厨房操作台等）。可选注册桌下躲藏点。 */
function addTable(level, x, z, w, d, h, topMat, legMat = MAT.metalDark, opts = {}) {
  const yBase = opts.y !== undefined ? opts.y : levelBase(level);
  const topT = opts.topT || 0.075;
  addBox(x, yBase + h - topT, z, w, topT, d, topMat, { uv: opts.uv });
  const legW = 0.075;
  if (opts.pedestals) {
    // 两条板式桌腿
    addBox(x - w / 2 + 0.35, yBase, z, 0.12, h - topT, d - 0.25, legMat, { cast: false });
    addBox(x + w / 2 - 0.35, yBase, z, 0.12, h - topT, d - 0.25, legMat, { cast: false });
  } else {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      addBox(x + sx * (w / 2 - 0.09), yBase, z + sz * (d / 2 - 0.09), legW, h - topT, legW, legMat, { cast: false });
    }
  }
  if (opts.drawers) {
    addBox(x + w / 2 - 0.38, yBase + 0.1, z + (opts.drawerSide || 1) * (d / 2 - 0.04), 0.62, h - topT - 0.1, d * 0.55, opts.drawerMat || legMat, { cast: false });
  }
  addCollider(level, x - w / 2, x + w / 2, z - d / 2, z + d / 2, { tag: 'table', blocksSight: !!opts.sight, nav: true, y0: yBase, y1: yBase + h });
  if (opts.hide) {
    registerHideSpot({
      id: opts.hide.id, label: opts.hide.label || '桌下', level, type: 'desk', maxYaw: 0.46,
      camX: x, camY: yBase + (opts.camY || 0.58), camZ: z, viewYaw: opts.hide.yaw,
      ix: opts.hide.ix, iy: yBase + 0.55, iz: opts.hide.iz, radius: 2.0
    });
  }
  return { topY: yBase + h };
}

function addChair(level, x, z, ry = 0, opts = {}) {
  const yBase = opts.y !== undefined ? opts.y : levelBase(level);
  const mat = opts.mat || MAT.fabricGreen;
  const g = new THREE.Group();
  // 用盒子拼装，围绕中心旋转
  const seat = addBoxMeshOnly(0.46, 0.07, 0.46, mat, 0, 0.47, 0);
  const back = addBoxMeshOnly(0.46, 0.5, 0.065, mat, 0, 0.74, -0.2);
  const legM = MAT.metalDark;
  const legs = [
    addBoxMeshOnly(0.045, 0.44, 0.045, legM, -0.18, 0.22, -0.18),
    addBoxMeshOnly(0.045, 0.44, 0.045, legM, 0.18, 0.22, -0.18),
    addBoxMeshOnly(0.045, 0.44, 0.045, legM, -0.18, 0.22, 0.18),
    addBoxMeshOnly(0.045, 0.44, 0.045, legM, 0.18, 0.22, 0.18)
  ];
  g.add(seat, back, ...legs);
  g.position.set(x, yBase, z); g.rotation.y = ry;
  scene.add(g);
  addCollider(level, x - 0.27, x + 0.27, z - 0.27, z + 0.27, { tag: 'chair', blocksSight: false, y0: yBase, y1: yBase + 0.95 });
  return g;
}

function addCrate(level, x, z, size = 0.8, opts = {}) {
  const yBase = opts.y !== undefined ? opts.y : levelBase(level);
  const h = opts.h || size;
  addProp(level, x, z, size, h, size, opts.mat || MAT.woodDark, { y: yBase + (opts.lift || 0), ry: opts.ry || 0, sight: !!opts.sight, tag: 'crate' });
  // 箱体木条
  const y = yBase + (opts.lift || 0);
  addBox(x, y + h * 0.5 - 0.03, z, size + 0.04, 0.06, size + 0.04, MAT.wood, { cast: false });
}

/* 旧式 CRT 显示器。screenFace: 'N'|'S'|'E'|'W' 为屏幕朝向 */
function addMonitor(x, yBottom, z, ry = 0, variant = 0, size = 0.5) {
  const g = new THREE.Group();
  const body = addBoxMeshOnly(size, size * 0.78, size * 0.7, MAT.dark, 0, size * 0.39, 0);
  const screenMat = monitorScreenMats[variant % monitorScreenMats.length];
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.78, size * 0.56), screenMat);
  screen.position.set(0, size * 0.41, size * 0.352);
  g.add(body, screen);
  // 底座
  const stand = addBoxMeshOnly(size * 0.55, size * 0.08, size * 0.45, MAT.dark, 0, 0.04, 0);
  g.add(stand);
  g.position.set(x, yBottom, z);
  g.rotation.y = ry;
  scene.add(g);
  return g;
}

function addDeskPhone(x, yBottom, z, ry = 0) {
  const g = new THREE.Group();
  const base = addBoxMeshOnly(0.3, 0.06, 0.22, MAT.dark, 0, 0.03, 0);
  const hand = addBoxMeshOnly(0.26, 0.055, 0.08, MAT.metalDark, 0, 0.088, -0.04);
  g.add(base, hand);
  g.position.set(x, yBottom, z); g.rotation.y = ry; scene.add(g);
}

function addPipeRun(x1, y, z1, x2, y2, z2, thickness, mat) {
  return addBarBetween(new THREE.Vector3(x1, y, z1), new THREE.Vector3(x2, y2, z2), thickness, mat);
}

/* 亮着的小指示灯（彩色小方块） */
function addIndicator(x, y, z, color, size = 0.05, w = size, h = size, d = size) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  m.position.set(x, y, z);
  scene.add(m);
  return m;
}

/* 地面水渍 */
function addPuddle(level, x, z, rx, rz, yOff = 0.016) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 22), MAT.water);
  m.rotation.x = -Math.PI / 2;
  m.scale.set(rx, rz, 1);
  m.position.set(x, levelBase(level) + yOff, z);
  m.receiveShadow = false;
  scene.add(m);
}

/* 地标牌、警告牌 */
function addWallSign(tex, x, y, z, w, h, ry = 0, opts = {}) {
  return addSignPlane(tex, x, y, z, w, h, 0, ry, 0, opts);
}
