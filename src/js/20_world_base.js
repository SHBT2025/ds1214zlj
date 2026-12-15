/* =====================================================================
   20 世界基础：碰撞体 / 视觉遮挡 / 墙体 / 窗 / 门 / 楼梯 / 栏杆 / 灯具
   ===================================================================== */
const colliders = { B1: [], F1: [], F2: [], ROOF: [], SHED_B: [] };
const sightBlockers = [];       // 只记录静态视觉遮挡；关门遮挡在 AI 中动态判定
const doors = [];
const windows = [];             // 可被霸王龙窥视的窗（通向室外的玻璃）
const stairs = [];
const fixtures = [];
const interactables = [];
const hidingSpots = [];
const navZones = [];
const navHoles = [];
const monitorMats = [];
const helipadMarkers = [];
const extTreeColliders = [];    // 为室外巨兽导航提供更清晰的树木列表
let generatorModel = null;
let radioControlModel = null;
let radioComputerModel = null;

const OPEN_ANGLE = 1.62;

/* ---------------- 碰撞与视觉遮挡 ---------------- */
// UPGRADE module 4: 每个 AABB 都记录真实高度；显式碰撞体按 tag 取默认高度，墙体/门窗/栏杆用真实几何高度
const COLLIDER_HEIGHT = {
  wall: 4.0, glass: 2.2, door: 2.22, rail: 1.05, locker: 1.92, table: 0.95, chair: 0.95,
  column: 8.0, display: 2.0, bench: 0.95, counter: 1.05, cart: 1.1, tank: 2.2, generator: 1.6,
  pump: 1.1, plant: 1.0, roofProp: 1.0, barrel: 0.9, breaker: 2.0, cabinet: 2.0, stairwell: 1.05,
  bulkheadInner: 3.6, vent: 4.0, exterior: 1.1, tree: 9.0, cover: 1.4, prop: 1.3, shelf: 2.6,
  crate: 0.9, facade: 4.0, shedWall: 3.2, bulkhead: 3.4
};
function addCollider(level, x0, x1, z0, z1, opts = {}) {
  const tag = opts.tag || 'solid';
  const baseY = LEVELS[level].base;
  const y0 = opts.y0 !== undefined ? opts.y0 : baseY;
  const y1 = opts.y1 !== undefined ? opts.y1 : y0 + (COLLIDER_HEIGHT[tag] !== undefined ? COLLIDER_HEIGHT[tag] : 2.4);
  const c = {
    x0: Math.min(x0, x1), x1: Math.max(x0, x1),
    z0: Math.min(z0, z1), z1: Math.max(z0, z1),
    y0: Math.min(y0, y1), y1: Math.max(y0, y1),
    level, tag,
    blocksSight: !!opts.blocksSight,
    nav: opts.nav !== false,
    disabled: false, dynamic: !!opts.dynamic,
    doorId: opts.doorId || null,
    id: opts.id || null
  };
  colliders[level].push(c);
  if (c.blocksSight && !c.dynamic) {
    sightBlockers.push({ x0: c.x0, x1: c.x1, z0: c.z0, z1: c.z1, level, tag: c.tag, ref: c });
  }
  return c;
}

/* 为门等动态物体添加“静态位置”的视觉遮挡包装（AI 检查门开合状态） */
function doorSightBox(door) {
  if (door.axis === 'x') return { x0: door.from, x1: door.to, z0: door.at - 0.12, z1: door.at + 0.12 };
  return { x0: door.at - 0.12, x1: door.at + 0.12, z0: door.from, z1: door.to };
}

/* 圆 vs AABB 推出（玩家与迅猛龙共用） */
function resolveCircle(x, z, r, level, ignoreDoors = false, navOnly = false, footY = null, height = 1.7) {
  const list = colliders[level];
  if (!list) return { x, z, hit: false };
  const baseY = footY !== null ? footY : LEVELS[level].base;
  const headY = baseY + height;
  let hit = false;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c.disabled) continue;
    if (ignoreDoors && (c.dynamic || c.tag === 'door')) continue;
    if (navOnly && c.nav === false) continue;
    if (c.tag === 'vent') continue; // 通风管道：霸王龙与导航会被挡住，玩家蹲下可通过
    // 胶囊体垂直区间与 AABB 不重叠则忽略（门楣、窗楣等高位构件不再挡人；窗台/低顶会挡人）
    if (c.y1 <= baseY + 0.002 || c.y0 >= headY - 0.002) continue;
    const nx = clamp(x, c.x0, c.x1), nz = clamp(z, c.z0, c.z1);
    let dx = x - nx, dz = z - nz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    hit = true;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      x = nx + (dx / d) * r; z = nz + (dz / d) * r;
    } else {
      // 圆心在 AABB 内部：推向最近的面
      const left = x - c.x0, right = c.x1 - x, top = z - c.z0, bottom = c.z1 - z;
      const m = Math.min(left, right, top, bottom);
      if (m === left) x = c.x0 - r; else if (m === right) x = c.x1 + r;
      else if (m === top) z = c.z0 - r; else z = c.z1 + r;
    }
  }
  return { x, z, hit };
}

/* ---------------- 基础几何体 ---------------- */
function scaleUV(geo, su, sv) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
  return geo;
}

/* 以底面为基准放置一个盒子（方便摆放家具） */
function addBox(x, yBottom, z, w, h, d, mat, opts = {}) {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (opts.uv) scaleUV(geo, opts.uv[0], opts.uv[1]);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, yBottom + h / 2, z);
  if (opts.ry) mesh.rotation.y = opts.ry;
  if (opts.rx) mesh.rotation.x = opts.rx;
  if (opts.rz) mesh.rotation.z = opts.rz;
  mesh.castShadow = opts.cast !== false;
  mesh.receiveShadow = opts.receive !== false;
  if (opts.name) mesh.name = opts.name;
  scene.add(mesh);
  return mesh;
}

function addCylinder(x, yBottom, z, rTop, rBottom, h, mat, opts = {}) {
  const geo = new THREE.CylinderGeometry(rTop, rBottom, h, opts.seg || 14, 1, opts.open || false);
  if (opts.uv) scaleUV(geo, opts.uv[0], opts.uv[1]);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, yBottom + h / 2, z);
  if (opts.rx) mesh.rotation.x = opts.rx;
  if (opts.rz) mesh.rotation.z = opts.rz;
  if (opts.ry) mesh.rotation.y = opts.ry;
  mesh.castShadow = opts.cast !== false;
  mesh.receiveShadow = opts.receive !== false;
  scene.add(mesh);
  return mesh;
}

/* 扫帚/球体等装饰物 */
function addSphere(x, y, z, r, mat, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, opts.ws || 12, opts.hs || 8), mat);
  mesh.position.set(x, y, z);
  if (opts.sx) mesh.scale.x = opts.sx;
  if (opts.sy) mesh.scale.y = opts.sy;
  if (opts.sz) mesh.scale.z = opts.sz;
  mesh.castShadow = opts.cast !== false;
  mesh.receiveShadow = opts.receive !== false;
  if (opts.ry) mesh.rotation.y = opts.ry;
  if (opts.rz) mesh.rotation.z = opts.rz;
  scene.add(mesh);
  return mesh;
}

/* 两点之间的杆件（用于倾斜的楼梯扶手） */
function addBarBetween(a, b, thickness, mat) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.BoxGeometry(thickness, thickness, len);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
  mesh.castShadow = true; mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

function addSignPlane(tex, x, y, z, w, h, rx = 0, ry = 0, rz = 0, opts = {}) {
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, alphaTest: 0.04, toneMapped: false,
    color: opts.color !== undefined ? opts.color : 0xffffff,
    fog: opts.fog !== false, depthWrite: opts.depthWrite !== false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.renderOrder = opts.renderOrder || 0;
  scene.add(mesh);
  return mesh;
}

/* ---------------- 墙体构建（带门窗洞口） ---------------- */
function buildWall(cfg) {
  const level = cfg.level;
  const axis = cfg.axis;
  const at = cfg.at;
  const from = cfg.from, to = cfg.to;
  const yBase = cfg.yBase !== undefined ? cfg.yBase : LEVELS[level].base;
  const height = cfg.height !== undefined ? cfg.height : 4;
  const thick = cfg.thick !== undefined ? cfg.thick : 0.22;
  const mat = cfg.mat || MAT.wall;
  const tag = cfg.tag || 'wall';
  const blocksSight = cfg.sight !== false;
  const collide = cfg.collision !== false;
  const uvScale = cfg.uvScale || 2.6;
  const openings = (cfg.openings || []).slice().sort((p, q) => p.a - q.a);

  // full=true 表示落地的实体墙段；门楣 / 窗台 / 窗楣只做视觉，不产生 2D 碰撞与视线遮挡，
  // 否则会把门洞和窗洞重新“堵上”。
  const piece = (a, b, ya, yb, full = true) => {
    if (b - a < 0.01 || yb - ya < 0.01) return;
    const len = b - a, mid = (a + b) / 2, my = (ya + yb) / 2, ph = yb - ya;
    let mesh;
    if (axis === 'x') {
      mesh = addBox(mid, ya, at, len, ph, thick, mat, { uv: [len / uvScale, ph / uvScale], cast: false });
      // UPGRADE module 4: 门洞/窗洞按左、右、上过梁、下窗台拆成多个 AABB；过梁/窗台不参与 2D 导航
      if (collide) addCollider(level, a, b, at - thick / 2, at + thick / 2, { tag, blocksSight: full ? blocksSight : false, nav: full, y0: ya, y1: yb });
    } else {
      mesh = addBox(at, ya, mid, thick, ph, len, mat, { uv: [len / uvScale, ph / uvScale], cast: false });
      if (collide) addCollider(level, at - thick / 2, at + thick / 2, a, b, { tag, blocksSight: full ? blocksSight : false, nav: full, y0: ya, y1: yb });
    }
    return mesh;
  };

  let cursor = from;
  for (const op of openings) {
    const oa = Math.max(from, op.a), ob = Math.min(to, op.b);
    if (ob <= oa) continue;
    if (oa > cursor) piece(cursor, oa, yBase, yBase + height);
    const sill = op.sill || 0;
    const top = op.top !== undefined ? op.top : height;
    if (sill > 0) piece(oa, ob, yBase, yBase + sill, false);
    if (top < height) piece(oa, ob, yBase + top, yBase + height, false);
    if (op.type === 'window') {
      addWindowInOpening({ level, axis, at, a: oa, b: ob, yBase, sill, top, thick, portal: !!op.portal, mullions: op.mullions, frameMat: op.frameMat || MAT.metalDark });
    }
    cursor = Math.max(cursor, ob);
  }
  if (cursor < to) piece(cursor, to, yBase, yBase + height);
}

function addWindowInOpening(o) {
  const { level, axis, at, a, b, yBase, sill, top, thick, portal, mullions, frameMat } = o;
  const mid = (a + b) / 2, yc = yBase + (sill + top) / 2, winH = top - sill, span = b - a;
  const frame = frameMat || MAT.metalDark;
  const ft = 0.075;
  // 玻璃
  if (axis === 'x') {
    addBox(mid, yBase + sill + 0.03, at, span - 0.12, winH - 0.06, 0.035, MAT.glass, { cast: false, receive: false, name: 'window-glass' });
    // 上下横框
    addBox(mid, yBase + sill, at, span, ft, thick * 0.55, frame, { cast: false });
    addBox(mid, yBase + top - ft, at, span, ft, thick * 0.55, frame, { cast: false });
    // 两侧竖框
    addBox(a + ft / 2, yBase + sill, at, ft, winH, thick * 0.55, frame, { cast: false });
    addBox(b - ft / 2, yBase + sill, at, ft, winH, thick * 0.55, frame, { cast: false });
    // 中梃
    const mull = mullions !== undefined ? mullions : (span > 2.6 ? 2 : 1);
    for (let i = 1; i <= mull; i++) addBox(a + (span * i) / (mull + 1), yBase + sill, at, 0.055, winH, thick * 0.45, frame, { cast: false });
    if (winH > 2.15) addBox(mid, yBase + sill + winH * 0.58, at, span, 0.055, thick * 0.45, frame, { cast: false });
    addCollider(level, a, b, at - thick / 2, at + thick / 2, { tag: 'glass', blocksSight: false, y0: yBase + sill, y1: yBase + top });
    if (portal) windows.push({ level, x: mid, y: yc, z: at, axis, a, b, sill: yBase + sill, top: yBase + top });
  } else {
    addBox(at, yBase + sill + 0.03, mid, 0.035, winH - 0.06, span - 0.12, MAT.glass, { cast: false, receive: false, name: 'window-glass' });
    addBox(at, yBase + sill, mid, thick * 0.55, ft, span, frame, { cast: false });
    addBox(at, yBase + top - ft, mid, thick * 0.55, ft, span, frame, { cast: false });
    addBox(at, yBase + sill, a + ft / 2, thick * 0.55, winH, ft, frame, { cast: false });
    addBox(at, yBase + sill, b - ft / 2, thick * 0.55, winH, ft, frame, { cast: false });
    const mull = mullions !== undefined ? mullions : (span > 2.6 ? 2 : 1);
    for (let i = 1; i <= mull; i++) addBox(at, yBase + sill, a + (span * i) / (mull + 1), thick * 0.45, winH, 0.055, frame, { cast: false });
    if (winH > 2.15) addBox(at, yBase + sill + winH * 0.58, mid, thick * 0.45, 0.055, span, frame, { cast: false });
    addCollider(level, at - thick / 2, at + thick / 2, a, b, { tag: 'glass', blocksSight: false, y0: yBase + sill, y1: yBase + top });
    if (portal) windows.push({ level, x: at, y: yc, z: mid, axis, a, b, sill: yBase + sill, top: yBase + top });
  }
}

/* ---------------- 门（单扇/双扇；铰链旋转；关门可挡视线与通行） ---------------- */
function buildDoor(cfg) {
  const level = cfg.level;
  const yBase = cfg.yBase !== undefined ? cfg.yBase : LEVELS[level].base;
  const axis = cfg.axis, at = cfg.at, from = cfg.from, to = cfg.to;
  const height = cfg.height || 2.22;
  const thick = cfg.thick || 0.24;
  const width = to - from;
  const mat = cfg.mat || MAT.doorWood;
  const door = {
    id: cfg.id, label: cfg.label || '门', level, axis, at, from, to, yBase, width, height,
    swing: cfg.swing || 1, openAngle: cfg.openAngle || OPEN_ANGLE, double: !!cfg.double,
    locked: cfg.locked || null, open: false, amount: 0, target: 0, leaves: [],
    center: axis === 'x' ? { x: (from + to) / 2, z: at } : { x: at, z: (from + to) / 2 },
    interactY: yBase + 1.15, ledMat: null, tags: cfg.tags || null, kind: cfg.kind || 'single'
  };
  const leafMat = mat;
  const makeLeaf = (hx, hz, closedRot, swing, leafW) => {
    const group = new THREE.Group();
    group.position.set(hx, yBase, hz);
    const leaf = addBoxMeshOnly(leafW, height - 0.04, 0.07, leafMat, leafW / 2, (height - 0.04) / 2, 0);
    group.add(leaf);
    // 下部门板金属踢脚
    const kick = addBoxMeshOnly(leafW - 0.16, 0.28, 0.085, MAT.metalDark, leafW / 2, 0.26, 0);
    group.add(kick);
    // 门把手（双面）
    const handleGeo = new THREE.BoxGeometry(0.045, 0.2, 0.055);
    for (const s of [1, -1]) {
      const hd = new THREE.Mesh(handleGeo, MAT.metal);
      hd.position.set(leafW - 0.15, 1.08, s * 0.07); hd.castShadow = true; group.add(hd);
    }
    group.rotation.y = closedRot;
    scene.add(group);
    return { group, closedRot, openRot: closedRot + swing * door.openAngle, width: leafW };
  };
  if (door.double) {
    const half = width / 2;
    door.leaves.push(makeLeaf(from, at, 0, door.swing, half - 0.015));
    door.leaves.push(makeLeaf(to, at, Math.PI, -door.swing, half - 0.015));
  } else {
    const hingeAtLow = cfg.hinge !== 'high';
    if (axis === 'x') {
      const hx = hingeAtLow ? from : to;
      const closedRot = hingeAtLow ? 0 : Math.PI;
      door.leaves.push(makeLeaf(hx, at, closedRot, door.swing, width - 0.03));
    } else {
      const hz = hingeAtLow ? from : to;
      const closedRot = hingeAtLow ? -Math.PI / 2 : Math.PI / 2;
      door.leaves.push(makeLeaf(at, hz, closedRot, door.swing, width - 0.03));
    }
  }
  // 门洞碰撞（关闭时启用）
  // UPGRADE module 4: 门扇 AABB 带真实高度；开门时由 updateDoors 移除（disabled），关门时加回
  if (axis === 'x') door.collider = addCollider(level, from, to, at - thick / 2, at + thick / 2, { tag: 'door', blocksSight: true, dynamic: true, nav: false, doorId: door.id, y0: yBase, y1: yBase + door.height });
  else door.collider = addCollider(level, at - thick / 2, at + thick / 2, from, to, { tag: 'door', blocksSight: true, dynamic: true, nav: false, doorId: door.id, y0: yBase, y1: yBase + door.height });
  // 门禁 LED（仅在需要供电的门上）
  if (door.locked === 'power') {
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xff4d3d, toneMapped: false });
    door.ledMat = ledMat;
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.035), ledMat);
    if (axis === 'x') led.position.set((from + to) / 2, yBase + 1.55, at + (thick / 2 + 0.02)); else led.position.set(at + (thick / 2 + 0.02) * (at > 0 ? 1 : -1), yBase + 1.55, (from + to) / 2);
    scene.add(led);
  }
  doors.push(door);
  return door;
}

/* 仅创建不自动加入场景的盒网格（用于门扇等组内） */
function addBoxMeshOnly(w, h, d, mat, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

function updateDoors(dt) {
  for (const d of doors) {
    const target = d.open ? 1 : 0;
    if (d.amount !== target) {
      const sp = d.double ? 2.6 : 2.2;
      d.amount += clamp(target - d.amount, -sp * dt, sp * dt);
      if (Math.abs(target - d.amount) < 0.002) d.amount = target;
      for (const lf of d.leaves) lf.group.rotation.y = lerp(lf.closedRot, lf.openRot, smooth(0, 1, d.amount));
      d.collider.disabled = d.amount > 0.4;
    }
  }
}

function unlockPowerDoors() {
  let changed = false;
  for (const d of doors) {
    if (d.locked === 'power') {
      d.locked = null;
      changed = true;
      if (d.ledMat) d.ledMat.color.setHex(0x64e6a4);
    }
  }
  return changed;
}

/* ---------------- 栏杆 / 楼梯 ---------------- */
function addRailing(level, x1, z1, x2, z2, opts = {}) {
  const yBase = opts.yBase !== undefined ? opts.yBase : LEVELS[level].base;
  const height = opts.height || 1.05;
  const mat = opts.mat || MAT.metalDark;
  const collide = opts.collide !== false;
  const glass = !!opts.glass;
  const alongX = Math.abs(x2 - x1) > Math.abs(z2 - z1);
  const len = Math.hypot(x2 - x1, z2 - z1);
  const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
  // 顶部扶手
  if (alongX) addBox(mx, yBase + height - 0.04, mz, len, 0.055, 0.075, mat, { cast: false });
  else addBox(mx, yBase + height - 0.04, mz, 0.075, 0.055, len, mat, { cast: false });
  // 玻璃或横栏
  if (glass) {
    if (alongX) addBox(mx, yBase + 0.12, mz, len - 0.12, height - 0.22, 0.022, MAT.glass, { cast: false, receive: false });
    else addBox(mx, yBase + 0.12, mz, 0.022, height - 0.22, len - 0.12, MAT.glass, { cast: false, receive: false });
  } else {
    if (alongX) addBox(mx, yBase + height * 0.5, mz, len, 0.035, 0.035, mat, { cast: false });
    else addBox(mx, yBase + height * 0.5, mz, 0.035, 0.035, len, mat, { cast: false });
  }
  // 立柱
  const nPosts = Math.max(2, Math.round(len / 1.5) + 1);
  for (let i = 0; i < nPosts; i++) {
    const p = i / (nPosts - 1);
    const px = lerp(x1, x2, p), pz = lerp(z1, z2, p);
    addBox(px, yBase, pz, 0.06, height, 0.06, mat, { cast: false });
  }
  if (collide) {
    if (alongX) addCollider(level, Math.min(x1, x2), Math.max(x1, x2), mz - 0.09, mz + 0.09, { tag: opts.tag || 'rail', blocksSight: !!opts.sight, nav: opts.nav !== false, y0: yBase, y1: yBase + height });
    else addCollider(level, mx - 0.09, mx + 0.09, Math.min(z1, z2), Math.max(z1, z2), { tag: opts.tag || 'rail', blocksSight: !!opts.sight, nav: opts.nav !== false, y0: yBase, y1: yBase + height });
  }
}

function createStairs(cfg) {
  const s = {
    id: cfg.id, label: cfg.label, topLevel: cfg.topLevel, bottomLevel: cfg.bottomLevel,
    top: { x: cfg.top.x, z: cfg.top.z }, bottom: { x: cfg.bottom.x, z: cfg.bottom.z },
    width: cfg.width || 1.75, yTop: LEVELS[cfg.topLevel].base, yBottom: LEVELS[cfg.bottomLevel].base,
    hidden: !!cfg.hidden
  };
  s.len = Math.hypot(s.bottom.x - s.top.x, s.bottom.z - s.top.z);
  s.dirX = (s.bottom.x - s.top.x) / s.len; s.dirZ = (s.bottom.z - s.top.z) / s.len;
  s.perpX = -s.dirZ; s.perpZ = s.dirX;
  stairs.push(s);
  if (!cfg.hidden) buildStairVisual(s, cfg);
  return s;
}

function stairPoint(s, t, lateral = 0) {
  return {
    x: s.top.x + (s.bottom.x - s.top.x) * t + s.perpX * lateral,
    z: s.top.z + (s.bottom.z - s.top.z) * t + s.perpZ * lateral,
    y: lerp(s.yTop, s.yBottom, t)
  };
}
function stairSample(s, x, z) {
  const dx = x - s.top.x, dz = z - s.top.z;
  return {
    t: (dx * s.dirX + dz * s.dirZ) / s.len,
    lateral: dx * s.perpX + dz * s.perpZ
  };
}

function buildStairVisual(s, cfg) {
  const n = Math.round(Math.abs(s.yTop - s.yBottom) / 0.25);
  const rise = (s.yTop - s.yBottom) / n;
  const run = s.len / n;
  const alongX = Math.abs(s.bottom.x - s.top.x) > Math.abs(s.bottom.z - s.top.z);
  const mat = cfg.stepMat || MAT.concrete;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const p = stairPoint(s, t, 0);
    const topY = s.yTop - rise * (i + 1);
    const yb = topY - 0.18;
    if (alongX) addBox(p.x, yb, p.z, run + 0.04, 0.18, s.width, mat, { cast: false, uv: [0.4, 1] });
    else addBox(p.x, yb, p.z, s.width, 0.18, run + 0.04, mat, { cast: false, uv: [0.4, 1] });
    // 防滑条
    if (i % 2 === 0) {
      const ny = topY + 0.005;
      if (alongX) addBox(p.x - s.dirX * run * 0.32, ny, p.z, 0.045, 0.012, s.width - 0.16, MAT.metal, { cast: false, receive: false });
      else addBox(p.x, ny, p.z - s.dirZ * run * 0.32, s.width - 0.16, 0.012, 0.045, MAT.metal, { cast: false, receive: false });
    }
  }
  // 两侧扶手
  const halfW = s.width / 2 - 0.06;
  for (const side of [-1, 1]) {
    const lat = side * halfW;
    const a = stairPoint(s, 0, lat), b = stairPoint(s, 1, lat);
    const railA = new THREE.Vector3(a.x, a.y + 1.0, a.z);
    const railB = new THREE.Vector3(b.x, b.y + 1.0, b.z);
    addBarBetween(railA, railB, 0.065, MAT.metalDark);
    // 中间一根斜栏杆
    const midA = new THREE.Vector3(a.x, a.y + 0.55, a.z), midB = new THREE.Vector3(b.x, b.y + 0.55, b.z);
    addBarBetween(midA, midB, 0.04, MAT.metalDark);
    for (const t of [0.02, 0.34, 0.67, 0.98]) {
      const p = stairPoint(s, t, lat);
      addBox(p.x, p.y, p.z, 0.055, 1.0, 0.055, MAT.metalDark, { cast: false });
    }
  }
}

/* ---------------- 灯具（真实点光源 + 自发光灯罩） ---------------- */
function addFixture(cfg) {
  const f = {
    id: cfg.id,
    level: cfg.level || 'F1',
    emergencyColor: new THREE.Color(cfg.emergencyColor !== undefined ? cfg.emergencyColor : 0x9bb6e0),
    powerColor: new THREE.Color(cfg.powerColor !== undefined ? cfg.powerColor : 0xe2ebf5),
    emergencyIntensity: cfg.emergencyIntensity !== undefined ? cfg.emergencyIntensity : 0,
    powerIntensity: cfg.powerIntensity !== undefined ? cfg.powerIntensity : 20,
    emergencyOn: cfg.emergencyOn !== false,
    flicker: cfg.flicker || 0,
    phase: cfg.phase !== undefined ? cfg.phase : RND() * 10,
    actual: cfg.actual !== false,
    light: null, mat: null,
    x: cfg.x, y: cfg.y, z: cfg.z,
    powerOnly: !!cfg.powerOnly
  };
  let bulbMesh;
  const bmat = new THREE.MeshBasicMaterial({ color: 0x141818, toneMapped: false, fog: cfg.fog !== false });
  f.mat = bmat;
  const shape = cfg.shape || 'bulb';
  if (shape === 'tube') {
    bulbMesh = addBox(cfg.x, cfg.y - 0.025, cfg.z, cfg.len || 1.25, 0.05, 0.13, bmat, { cast: false, receive: false, name: 'fixture-tube' });
    addBox(cfg.x, cfg.y + 0.03, cfg.z, (cfg.len || 1.25) + 0.25, 0.07, 0.24, MAT.metalDark, { cast: false });
  } else if (shape === 'panel') {
    bulbMesh = addBox(cfg.x, cfg.y - 0.03, cfg.z, cfg.size || 0.8, 0.045, cfg.size || 0.8, bmat, { cast: false, receive: false, name: 'fixture-panel' });
    addBox(cfg.x, cfg.y + 0.02, cfg.z, (cfg.size || 0.8) + 0.14, 0.05, (cfg.size || 0.8) + 0.14, MAT.metalDark, { cast: false });
  } else {
    bulbMesh = addSphere(cfg.x, cfg.y, cfg.z, cfg.size || 0.15, bmat, { cast: false, receive: false });
    addCylinder(cfg.x, cfg.y + 0.08, cfg.z, (cfg.size || 0.15) * 1.2, (cfg.size || 0.15) * 1.1, 0.12, MAT.metalDark, { cast: false, seg: 10 });
  }
  if (f.actual) {
    const light = new THREE.PointLight(0xffffff, 0, cfg.distance || 12, 1.7);
    light.position.set(cfg.x, cfg.y - 0.25, cfg.z);
    scene.add(light);
    f.light = light;
  }
  fixtures.push(f);
  return f;
}

function updateFixtures(dt, t, pf) {
  for (const f of fixtures) {
    if (f.powerOnly && pf < 0.01) continue;
    let base, col;
    const em = f.emergencyOn ? f.emergencyIntensity : 0;
    base = lerp(em, f.powerIntensity, pf);
    col = f.emergencyColor.clone().lerp(f.powerColor, pf);
    let mul = 1;
    if (f.flicker > 0) {
      mul = 0.88 + 0.12 * Math.sin(t * 11.3 + f.phase) * Math.sin(t * 3.1 + f.phase * 0.7);
      const gate = Math.floor(t * 11 + f.phase * 3.1);
      const h = Math.sin(gate * 127.1 + f.phase * 311.7) * 43758.5453;
      const frac = h - Math.floor(h);
      if (frac < 0.035 + f.flicker * 0.11) mul *= 0.08 + frac * 5;
      if (frac > 0.97) mul *= 1.25;
    }
    if (f.light) {
      // 断电时只保留微弱的应急亮度；通电后整体提亮，让“来电”成为清晰可见的进度反馈
      f.light.intensity = base * mul * lerp(1.2, 1.62, pf);
      f.light.color.copy(col);
    }
    // 灯罩亮度（不受光照影响，自己就是光源）
    const strength = clamp(base / Math.max(f.emergencyIntensity, f.powerIntensity, 0.01), 0.06, 1.2) * (0.55 + 0.45 * mul);
    f.mat.color.copy(col).multiplyScalar(clamp(strength, 0.05, 1.25));
  }
}

function updateMonitorFlicker(t, pf) {
  for (let i = 0; i < monitorMats.length; i++) {
    const m = monitorMats[i];
    const base = m.userData.baseColor || 0xffffff;
    const k = 0.72 + 0.16 * Math.sin(t * (3.1 + (i % 4) * 0.7) + i * 2.1) + 0.05 * Math.sin(t * 17 + i);
    m.color.setHex(base).multiplyScalar(clamp((0.65 + pf * 0.35) * k, 0.25, 1.15));
  }
}
