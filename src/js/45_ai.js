/* =====================================================================
   45 恐龙 AI：视觉锥 + 听觉广播 + 关门阻挡 + 枪声吸引 + 霸王龙窗口压迫
   ===================================================================== */
const AI = {
  raptors: [], trex: null,
  portals: [], windowPortals: [], doorPortals: [],
  raycastRoots: [],
  anyChasing: false, nearestThreat: 999, lastChaseSource: null
};

/* ---------------- 二维视线遮挡 ---------------- */
function losBlocked2D(ax, az, bx, bz, opts = {}) {
  const levels = opts.levels || null;
  const skipFacade = !!opts.skipFacade;
  const skipShedWalls = !!opts.skipShedWalls;
  const skipDoors = !!opts.skipDoors;
  for (let i = 0; i < sightBlockers.length; i++) {
    const b = sightBlockers[i];
    if (levels && !levels.includes(b.level)) continue;
    if (skipFacade && b.tag === 'facade') continue;
    if (skipShedWalls && b.tag === 'shedWall') continue;
    if (segmentHitsRect(ax, az, bx, bz, 0, b.x0, b.x1, b.z0, b.z1)) return true;
  }
  if (!skipDoors) {
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      if (levels && !levels.includes(d.level)) continue;
      if (d.amount > 0.55) continue;
      if (opts.ignoreDoorId && d.id === opts.ignoreDoorId) continue;
      const box = doorSightBox(d);
      if (segmentHitsRect(ax, az, bx, bz, 0, box.x0, box.x1, box.z0, box.z1)) return true;
    }
  }
  return false;
}

/* ---------------- 出口门窗“视觉门户” ---------------- */
function setupPortals() {
  AI.windowPortals = windows.map((w, i) => ({ kind: 'window', id: 'win' + i, level: w.level, x: w.x, y: w.y, z: w.z, axis: w.axis }));
  AI.doorPortals = [];
  for (const id of ['main', 'shed_door']) {
    const d = doors.find(q => q.id === id);
    if (d) AI.doorPortals.push({ kind: 'door', id, level: d.level, x: d.center.x, y: d.yBase + 1.2, z: d.center.z, door: d });
  }
  AI.portals = AI.windowPortals.concat(AI.doorPortals);
}
function nearestPortalTo(x, z, opts = {}) {
  if (opts.shed) {
    const sd = AI.doorPortals.find(p => p.id === 'shed_door');
    if (sd) return sd;
  }
  let best = null, bd = Infinity;
  for (const p of AI.portals) {
    let sc = Math.hypot(p.x - x, p.z - z);
    if (p.kind === 'door') sc -= 1.1;
    if (opts.level && p.level !== opts.level) {
      if (opts.level === 'B1' || opts.level === 'SHED_B') sc += 2.2; else sc += 5.0;
    }
    if (sc < bd) { bd = sc; best = p; }
  }
  return best;
}

/* ---------------- 创建迅猛龙 ---------------- */
const RAPTOR_ROUTES = [
  { // R-01：大厅 → 厨房 → 保安室 → 后展厅
    id: 'r1', name: 'R-01', variant: 0, scale: 0.96, start: { x: 1.8, z: -7.6, level: 'F1' },
    route: [
      { x: 0.8, z: -8.2, level: 'F1' }, { x: 1.9, z: -2.8, level: 'F1' }, { x: 1.7, z: 2.2, level: 'F1' },
      { x: 1.7, z: 7.8, level: 'F1' }, { x: -1.6, z: 9.8, level: 'F1' }, { x: -6.6, z: 8.6, level: 'F1' },
      { x: -10.4, z: 8.3, level: 'F1' }, { x: -10.2, z: 11.4, level: 'F1' }, { x: -10.4, z: 8.3, level: 'F1' },
      { x: -6.6, z: 8.6, level: 'F1' }, { x: -1.8, z: 5.0, level: 'F1' },
      { x: -1.8, z: 0.2, level: 'F1' }, { x: -6.6, z: 0.0, level: 'F1' },
      { x: -12.0, z: -1.8, level: 'F1' }, { x: -12.0, z: -1.8, level: 'F1' },
      { x: -6.6, z: 0.0, level: 'F1' }, { x: -1.8, z: -2.8, level: 'F1' },
      { x: -2.4, z: -8.0, level: 'F1' }
    ]
  },
  { // R-02：控制室 → 大厅东侧 → 楼梯厅 / 地下室楼梯平台
    id: 'r2', name: 'R-02', variant: 1, scale: 1.02, start: { x: 10.0, z: 7.8, level: 'F1' },
    route: [
      { x: 10.0, z: 8.3, level: 'F1' }, { x: 14.7, z: 8.1, level: 'F1' }, { x: 10.0, z: 8.3, level: 'F1' },
      { x: 7.0, z: 9.0, level: 'F1' }, { x: 2.3, z: 4.5, level: 'F1' }, { x: 2.3, z: -2.0, level: 'F1' },
      { x: 6.2, z: -3.5, level: 'F1' }, { x: 9.6, z: -3.5, level: 'F1' },
      { x: 9.4, z: -1.0, level: 'F1' }, { x: 9.4, z: 3.0, level: 'F1' },
      { x: 16.5, z: 3.1, level: 'F1' }, { x: 9.4, z: 3.0, level: 'F1' },
      { x: 9.4, z: -1.0, level: 'F1' }, { x: 9.6, z: -3.5, level: 'F1' },
      { x: 6.2, z: -3.5, level: 'F1' }, { x: 2.3, z: -2.0, level: 'F1' }, { x: 2.3, z: 4.5, level: 'F1' },
      { x: 7.0, z: 9.0, level: 'F1' }
    ]
  },
  { // R-03：地下室
    id: 'r3', name: 'R-03', variant: 0, scale: 1.0, start: { x: 2.5, z: -5.2, level: 'B1' },
    route: [
      { x: 2.5, z: -5.2, level: 'B1' }, { x: 2.5, z: 5.5, level: 'B1' }, { x: 4.0, z: 11.5, level: 'B1' },
      { x: 2.5, z: 8.0, level: 'B1' }, { x: 9.4, z: 8.0, level: 'B1' }, { x: 13.7, z: 8.6, level: 'B1' },
      { x: 9.4, z: 8.0, level: 'B1' }, { x: 2.5, z: 8.0, level: 'B1' }, { x: 0.5, z: 5.5, level: 'B1' },
      { x: -7.2, z: 4.0, level: 'B1' }, { x: -7.9, z: 7.0, level: 'B1' }, { x: -7.2, z: 4.0, level: 'B1' },
      { x: 0.5, z: -8.0, level: 'B1' }, { x: -7.2, z: -8.0, level: 'B1' }, { x: -8.4, z: -6.2, level: 'B1' },
      { x: -7.2, z: -8.0, level: 'B1' }, { x: 0.5, z: -11.0, level: 'B1' }, { x: 7.4, z: -11.0, level: 'B1' },
      { x: 0.5, z: -8.0, level: 'B1' }
    ]
  },
  { // R-04：二楼走廊与各房间
    id: 'r4', name: 'R-04', variant: 1, scale: 0.94, start: { x: 5.6, z: 12.0, level: 'F2' },
    route: [
      { x: 5.6, z: 12.0, level: 'F2' }, { x: -1.0, z: 12.15, level: 'F2' }, { x: -6.0, z: 12.2, level: 'F2' },
      { x: -7.4, z: 9.5, level: 'F2' }, { x: -10.5, z: 8.4, level: 'F2' }, { x: -15.6, z: 9.2, level: 'F2' },
      { x: -10.5, z: 8.4, level: 'F2' }, { x: -7.4, z: 9.5, level: 'F2' }, { x: -7.8, z: 4.0, level: 'F2' },
      { x: -7.8, z: -1.0, level: 'F2' }, { x: -10.5, z: -2.0, level: 'F2' }, { x: -13.2, z: -3.6, level: 'F2' },
      { x: -13.2, z: -8.4, level: 'F2' }, { x: -10.5, z: -2.0, level: 'F2' }, { x: -7.8, z: -1.0, level: 'F2' },
      { x: -7.8, z: -5.0, level: 'F2' }, { x: 0.0, z: -8.0, level: 'F2' }, { x: 7.8, z: -8.02, level: 'F2' },
      { x: 0.0, z: -8.0, level: 'F2' }, { x: 7.6, z: -4.2, level: 'F2' }, { x: 7.8, z: 4.0, level: 'F2' },
      { x: 7.4, z: 9.5, level: 'F2' }, { x: 10.2, z: 8.2, level: 'F2' }, { x: 10.3, z: 9.6, level: 'F2' },
      { x: 7.4, z: 9.5, level: 'F2' }, { x: 7.8, z: 5.0, level: 'F2' }, { x: 5.6, z: 12.0, level: 'F2' }
    ]
  }
];

function createRaptor(cfg) {
  const model = createRaptorModel(cfg.variant);
  const root = model.root;
  root.scale.setScalar(cfg.scale || 1);
  scene.add(root);
  // 初始位置吸附到最近的导航点
  let nodeIdx = graphNearest(NAV.raptor, cfg.start.x, LEVELS[cfg.start.level].base, cfg.start.z, cfg.start.level, 0.2);
  if (nodeIdx < 0) nodeIdx = 0;
  const sn = NAV.raptor.nodes[nodeIdx];
  const dino = {
    kind: 'raptor', id: cfg.id, name: cfg.name, isTRex: false,
    model, root, scale: cfg.scale || 1,
    x: sn.x, y: sn.y, z: sn.z, level: sn.level,
    heading: 0, desiredHeading: 0,
    route: cfg.route.slice(), routeIdx: 0, wait: 1.2 + RND() * 1.8,
    state: 'PATROL', alive: true, hp: 2,
    path: null, pathIdx: 0, pathDone: false, repathT: 0, doorWait: 0,
    lastHeard: null, lastHeardType: null, lastHeardT: -99,
    lastSeen: null, lastSeenT: -99, detect: 0, lostT: 0, searchT: 0,
    canSeeNow: false, canSeeWide: false, canSeeDirect: false,
    hideT: 0, growlCd: 0, roarT: 0, alertCallT: 1.2 + RND() * 1.6, animPhase: RND() * 6, lastStepIndex: 0, footsteps: 0,
    stepDist: 0, speedNow: 0, eyeOffset: { x: 0, y: 1.62, z: 0.88 },
    suspicionFace: false, hitFlashT: 0, deathT: 0
  };
  // 初始朝向：朝向第一个巡逻点
  const t0 = routeTargetNode(dino);
  if (t0) dino.heading = Math.atan2(t0.x - dino.x, t0.z - dino.z);
  dino.desiredHeading = dino.heading;
  root.traverse(o => { if (o.isMesh) o.userData.dinoRef = dino; });
  AI.raptors.push(dino);
  animateDino(dino, 0.016, 0, 0);
  return dino;
}

function routeTargetNode(dino) {
  const r = dino.route[dino.routeIdx % dino.route.length];
  const idx = graphNearest(NAV.raptor, r.x, LEVELS[r.level].base, r.z, r.level, 0.25);
  return idx >= 0 ? NAV.raptor.nodes[idx] : null;
}
function routeTargetPoint(dino) {
  return dino.route[dino.routeIdx % dino.route.length];
}

/* 将迅猛龙规划到目标坐标（使用最近的导航点） */
function planRaptorTo(dino, tx, ty, tz, preferLevel) {
  const start = graphNearest(NAV.raptor, dino.x, dino.y, dino.z, dino.level, 0.25);
  const goal = graphNearest(NAV.raptor, tx, ty, tz, preferLevel, 0.25);
  if (start < 0 || goal < 0) { dino.path = null; dino.pathDone = true; return false; }
  const path = findPath(NAV.raptor, start, goal);
  if (!path) { dino.path = null; dino.pathDone = true; return false; }
  dino.path = path; dino.pathIdx = Math.min(1, path.length - 1);
  dino.pathDone = path.length <= 1;
  dino.goalNode = goal;
  return true;
}

function followRaptorPath(dino, dt, speed) {
  if (!dino.path || dino.pathIdx >= dino.path.length) { dino.pathDone = true; return 0; }
  const node = NAV.raptor.nodes[dino.path[dino.pathIdx]];
  const dx = node.x - dino.x, dz = node.z - dino.z, dy = node.y - dino.y;
  const flat = Math.hypot(dx, dz);
  const dist = Math.hypot(flat, dy);
  const step = speed * dt;
  let moved = 0;
  if (dist <= Math.max(step + 0.03, 0.1)) {
    moved = flat;
    dino.x = node.x; dino.y = node.y; dino.z = node.z; dino.level = node.level;
    dino.pathIdx++;
    if (dino.pathIdx >= dino.path.length) dino.pathDone = true;
  } else {
    const k = step / dist;
    dino.x += dx * k; dino.y += dy * k; dino.z += dz * k;
    moved = flat * k;
    if (flat > 0.02) dino.desiredHeading = Math.atan2(dx, dz);
  }
  return moved;
}

/* 迅猛龙在关闭的门前会停下开门（上锁的门打不开，会暂时把它挡住） */
function handleRaptorDoors(dino, dt) {
  if (dino.doorWait > 0) { dino.doorWait -= dt; return true; }
  for (let i = 0; i < doors.length; i++) {
    const door = doors[i];
    if (door.level !== dino.level) continue;
    const cx = door.center.x, cz = door.center.z;
    if (Math.hypot(dino.x - cx, dino.z - cz) > 1.55) continue;
    if (door.amount >= 0.56 && door.open) continue;
    if (door.locked) { dino.doorWait = 0.55; return true; }
    if (!door.open) {
      door.open = true;
      Sound.playDoor({ x: cx, y: dino.y + 1.0, z: cz }, true);
    }
    dino.doorWait = 0.68;
    return true;
  }
  return false;
}

/* ---------------- 迅猛龙感知 ---------------- */
function raptorStartChase(dino) {
  if (!dino.alive) return;
  const prev = dino.state;
  dino.state = 'CHASE';
  dino.detect = 1; dino.lostT = 0; dino.searchT = 0;
  dino.path = null; dino.pathDone = false; dino.repathT = 0; dino.doorWait = 0; dino.wait = 0;
  dino.lastSeenT = G.simTime; dino.lastSeen = { x: P.x, z: P.z, y: P.floorY, level: P.level };
  dino.roarT = 0.95; dino.growlCd = 2.4;
  Sound.playRoar('raptor', { x: dino.x, y: dino.y + 1.4, z: dino.z }, 0.02);
  if (prev !== 'CHASE') {
    // 屏幕轻微震动，提醒玩家：它看见你了
    G.shake = Math.max(G.shake, 0.25);
    G.threat = Math.max(G.threat, 0.5);
  }
}

function raptorEnterSearch(dino) {
  dino.state = 'SEARCH'; dino.searchT = 0; dino.path = null; dino.pathDone = false; dino.repathT = 0;
  dino.doorWait = 0; dino.lostT = 0; dino.detect = Math.min(dino.detect, 0.65);
  if (!dino.lastSeen && dino.lastHeard) dino.lastSeen = { x: dino.lastHeard.x, z: dino.lastHeard.z, y: dino.lastHeard.y, level: dino.level };
}

function raptorPerceive(dino, dt) {
  const now = G.simTime;
  dino.canSeeNow = false; dino.canSeeWide = false; dino.canSeeDirect = false;
  if (dino.state !== 'CHASE') dino.suspicionFace = false;

  // 躲藏：隐藏时视觉完全失效；但若它刚刚看见你躲进去，会跟到藏身处把你拖出来
  if (P.hidden) {
    dino.detect = Math.max(0, dino.detect - dt * 0.5);
    if (dino.state === 'CHASE' || dino.state === 'SEARCH') {
      if (now - dino.lastSeenT < 1.35) {
        const hd = Math.hypot(dino.x - P.hidden.camX, dino.z - P.hidden.camZ);
        if (hd < 3.6) dino.hideT += dt; else dino.hideT = Math.max(0, dino.hideT - dt * 0.4);
        if (dino.hideT > 1.55 && hd < 2.25) {
          killPlayer('raptor');
        }
      } else dino.hideT = Math.max(0, dino.hideT - dt * 0.5);
    } else {
      dino.hideT = Math.max(0, dino.hideT - dt * 0.5);
    }
    return;
  }
  dino.hideT = 0;

  const dx = P.x - dino.x, dz = P.z - dino.z;
  const dist = Math.hypot(dx, dz) || 0.0001;
  const dy = P.floorY - dino.y;
  const vertOK = Math.abs(dy) < 2.35;
  const fx = Math.sin(dino.heading), fz = Math.cos(dino.heading);
  const dot = (dx * fx + dz * fz) / dist;
  const close = dist < 2.3;
  const los = vertOK && dist < 34 && !losBlocked2D(dino.x, dino.z, P.x, P.z, { levels: [dino.level] });
  const inConeNow = vertOK && (dot > Math.cos(0.68) || close);
  const seenNow = los && inConeNow;
  const wideOK = vertOK && los && dist < 23 && (dot > Math.cos(1.02) || close || (dino.state === 'CHASE' && dist < 4.2));
  dino.canSeeNow = seenNow;
  dino.canSeeWide = wideOK;
  dino.canSeeDirect = seenNow;

  if (seenNow) {
    dino.lastSeen = { x: P.x, z: P.z, y: P.floorY, level: P.level };
    dino.lastSeenT = now;
  }

  if (dino.state === 'CHASE') {
    dino.detect = 1;
    if (wideOK) {
      dino.lastSeen = { x: P.x, z: P.z, y: P.floorY, level: P.level };
      dino.lastSeenT = now; dino.lostT = 0;
    } else {
      dino.lostT += dt;
    }
    return;
  }

  // 非追击状态：根据距离、移动、姿态、手电与状态累积视觉暴露
  let range = 16, half = 0.68;
  if (dino.state === 'SEARCH') { range = 18; half = 0.92; }
  else if (dino.state === 'INVESTIGATE') { range = 17; half = 0.78; }
  const dotForState = dot;
  if (vertOK && dist <= range && los && (dotForState > Math.cos(half) || close)) {
    const speed = P.moveSpeed;
    let mf;
    if (P.crouch) mf = speed > 0.35 ? 0.31 : 0.13;
    else if (speed > 4.0) mf = 1.75;
    else if (speed > 0.35) mf = 1.0;
    else mf = 0.6;
    const light = G.flashlight ? 1.55 : 0.78;
    const stateMult = dino.state === 'PATROL' ? 0.9 : 1.16;
    const rf = Math.pow(clamp(1 - dist / range, 0.015, 1), 0.72);
    const closeBoost = dist < 2.6 ? 1.5 : 1;
    const rate = rf * mf * light * stateMult * closeBoost;
    dino.detect = Math.min(1, dino.detect + rate * dt);
  } else {
    dino.detect = Math.max(0, dino.detect - dt * 0.48);
  }

  if (dino.state === 'SEARCH' && wideOK) {
    if (seenNow) { dino.lastSeen = { x: P.x, z: P.z, y: P.floorY, level: P.level }; dino.lastSeenT = now; }
    raptorStartChase(dino);
    return;
  }
  if (dino.detect >= 1) {
    raptorStartChase(dino);
    return;
  }
  if (dino.state === 'PATROL' && dino.detect > 0.35) {
    dino.suspicionFace = true;
    dino.desiredHeading = Math.atan2(dx, dz);
  }
  if (dino.detect > 0.32 && dino.growlCd <= 0) {
    Sound.playGrowl({ x: dino.x, y: dino.y + 1.3, z: dino.z });
    dino.growlCd = 3.8;
  }
}

function raptorHear(dino, pos, radius, type) {
  if (!dino.alive) return false;
  const d3 = Math.hypot(dino.x - pos.x, (dino.y + 1.2) - (pos.y || 0), dino.z - pos.z);
  if (d3 > radius * 1.12) return false;
  if (dino.state === 'CHASE' && dino.canSeeWide) return false;
  const now = G.simTime;
  let tx = pos.x, tz = pos.z;
  if (type === 'gunshot') {
    const a = RND() * TAU, j = 1.2 + RND() * 1.6;
    tx += Math.cos(a) * j; tz += Math.sin(a) * j;
  } else if (type === 'radio') {
    const a = RND() * TAU, j = 0.7 + RND() * 0.8;
    tx += Math.cos(a) * j; tz += Math.sin(a) * j;
  }
  dino.lastHeard = { x: tx, y: pos.y !== undefined ? pos.y : dino.y, z: tz, t: now, type };
  dino.lastHeardType = type; dino.lastHeardT = now;
  if (dino.state === 'CHASE') {
    // 已在追击但暂时丢失目标时，新的巨响会把它引向声源
    if (dino.lostT > 1.4) {
      dino.state = 'INVESTIGATE'; dino.path = null; dino.pathDone = false; dino.searchT = 0; dino.repathT = 0; dino.doorWait = 0;
      dino.detect = Math.max(dino.detect, 0.4);
    }
    return true;
  }
  dino.state = 'INVESTIGATE';
  dino.searchT = 0; dino.path = null; dino.pathDone = false; dino.repathT = 0; dino.doorWait = 0; dino.wait = 0;
  dino.detect = Math.max(dino.detect, 0.12 + (type === 'gunshot' ? 0.2 : 0.06));
  if ((type === 'gunshot' || type === 'generator') && dino.growlCd < 1.3) dino.growlCd = 1.3;
  return true;
}

/* ---------------- 迅猛龙逐帧更新 ---------------- */
function updateRaptor(dino, dt) {
  if (!dino.alive) {
    dino.deathT += dt;
    animateDino(dino, dt, 0, 0);
    return;
  }
  const now = G.simTime;
  dino.growlCd = Math.max(0, dino.growlCd - dt);
  dino.repathT -= dt;
  // UPGRADE module 5: 被巨响引来时，远处迅猛龙会间断嘶吼；靠近后下一次吼声自然更响
  dino.alertCallT = Math.max(0, dino.alertCallT - dt);
  if (dino.alertCallT <= 0) {
    if (dino.state === 'INVESTIGATE' || dino.state === 'SEARCH') {
      dino.alertCallT = 3.6 + RND() * 2.4;
      dino.roarT = Math.max(dino.roarT, 0.5);
      Sound.playRoar('raptor', { x: dino.x, y: dino.y + 1.2, z: dino.z }, 0.03 + RND() * 0.16);
    } else {
      dino.alertCallT = 1.2 + RND() * 1.3;
    }
  }

  raptorPerceive(dino, dt);
  if (!dino.alive) return;
  if (dino.state === 'CHASE' && dino.canSeeWide && !dino.lastSeen) {
    dino.lastSeen = { x: P.x, z: P.z, y: P.floorY, level: P.level };
  }

  let speed = 0, moved = 0;
  let doorBlocked = false;
  const targetLevelBase = LEVELS[P.level] ? LEVELS[P.level].base : P.floorY;

  if (dino.state === 'CHASE') {
    speed = 4.35;
    doorBlocked = handleRaptorDoors(dino, dt);
    if (!doorBlocked) {
      const dxp = P.x - dino.x, dzp = P.z - dino.z;
      const distP = Math.hypot(dxp, dzp);
      const canDirect = dino.canSeeWide && !P.hidden && !P.onStair && P.level === dino.level && distP < 4.8 && Math.abs(P.floorY - dino.y) < 2.2 &&
        navEdgeClear(dino.level, dino.x, dino.z, P.x, P.z, 0.3, RAPTOR_HOLES[dino.level]);
      if (canDirect) {
        const step = Math.min(speed * dt, Math.max(0, distP - 0.05));
        if (distP > 0.001) {
          dino.x += (dxp / distP) * step; dino.z += (dzp / distP) * step;
          dino.desiredHeading = Math.atan2(dxp, dzp);
          moved = step;
        }
        dino.path = null;
      } else {
        if (dino.repathT <= 0 || !dino.path) {
          let tx, ty, tz, lvl;
          if (P.hidden) { tx = P.hidden.camX; tz = P.hidden.camZ; ty = LEVELS[P.hidden.level].base; lvl = P.hidden.level; }
          else if (dino.lastSeen) { tx = dino.lastSeen.x; tz = dino.lastSeen.z; ty = dino.lastSeen.y; lvl = dino.lastSeen.level; }
          else { tx = P.x; tz = P.z; ty = P.floorY; lvl = P.level; }
          planRaptorTo(dino, tx, ty, tz, lvl);
          dino.repathT = 0.4;
        }
        moved = followRaptorPath(dino, dt, speed);
      }
    }
    if (dino.lostT > 3.6) {
      raptorEnterSearch(dino);
    }
    // 近身攻击
    if (!P.hidden && dino.alive) {
      const distP = Math.hypot(P.x - dino.x, P.z - dino.z);
      const vDiff = Math.abs(P.floorY - dino.y);
      if (distP < 1.85 && vDiff < 2.4 && (dino.canSeeWide || dino.lostT < 0.45) && P.onStair !== undefined) {
        killPlayer('raptor');
        return;
      }
    }
  } else if (dino.state === 'INVESTIGATE') {
    speed = 2.7;
    doorBlocked = handleRaptorDoors(dino, dt);
    if (!doorBlocked) {
      if (dino.repathT <= 0 || !dino.path) {
        const lh = dino.lastHeard || { x: P.x, y: targetLevelBase, z: P.z };
        planRaptorTo(dino, lh.x, lh.y, lh.z, dino.level);
        dino.repathT = 0.7;
      }
      moved = followRaptorPath(dino, dt, speed);
    }
    if (dino.pathDone) {
      // 到达声源位置后转入搜索
      if (dino.lastHeard) dino.lastSeen = { x: dino.lastHeard.x, z: dino.lastHeard.z, y: dino.lastHeard.y, level: dino.level };
      raptorEnterSearch(dino);
    }
  } else if (dino.state === 'SEARCH') {
    speed = 2.15;
    dino.searchT += dt;
    if (!dino.path && !dino.pathDone && dino.repathT <= 0) {
      const seen = dino.lastSeen || dino.lastHeard || { x: P.x, y: P.floorY, z: P.z, level: P.level };
      planRaptorTo(dino, seen.x, seen.y, seen.z, dino.level);
      dino.repathT = 0.8;
    }
    if (!dino.pathDone) {
      doorBlocked = handleRaptorDoors(dino, dt);
      if (!doorBlocked) moved = followRaptorPath(dino, dt, speed);
    } else {
      // 原地缓慢扫视
      dino.desiredHeading = dino.heading + Math.sin(now * 0.9 + dino.animPhase) * 0.02;
      dino.desiredHeading = dino.heading + dt * 0.7 * Math.sin(now * 0.8 + dino.animPhase * 2.0);
      speed = 0;
    }
    if (dino.searchT > (dino.lastSeenT > now - 8 ? 15 : 10)) {
      dino.state = 'PATROL'; dino.path = null; dino.pathDone = false; dino.pathIdx = 0;
      dino.wait = 0.6; dino.repathT = 0; dino.detect = 0;
    }
  } else { // PATROL
    if (dino.suspicionFace) {
      // 它注意到了什么：停下、盯住那个方向
      dino.desiredHeading = Math.atan2(P.x - dino.x, P.z - dino.z);
      speed = 0;
    } else if (dino.wait > 0) {
      dino.wait -= dt;
      speed = 0;
    } else {
      speed = 1.32;
      const target = routeTargetPoint(dino);
      if (dino.routePausedDoor) { /* 无 */ }
      doorBlocked = handleRaptorDoors(dino, dt);
      if (!doorBlocked) {
        if (dino.repathT <= 0 || (dino.pathDone && dino.waitPending !== true)) {
          // 规划到当前巡逻点
          if (dino.path === null) {
            planRaptorTo(dino, target.x, LEVELS[target.level].base, target.z, target.level);
            dino.repathT = 1.0;
          }
        }
        if (dino.path) moved = followRaptorPath(dino, dt, speed);
        if (dino.pathDone) {
          // 到达巡逻点：停留，再前往下一个
          dino.wait = 0.9 + RND() * 1.8;
          dino.routeIdx = (dino.routeIdx + 1) % dino.route.length;
          dino.path = null; dino.pathDone = false; dino.pathIdx = 0; dino.repathT = 0;
        }
      }
    }
  }

  // 位置被门卡住太久：放弃当前路径，避免原地顶门
  dino.doorStuckT = (doorBlocked ? (dino.doorStuckT || 0) + dt : 0);
  if (dino.doorStuckT > 3.0 && dino.state !== 'PATROL') {
    dino.path = null; dino.pathDone = dino.state === 'INVESTIGATE'; dino.doorStuckT = 0; dino.repathT = 0;
  } else if (dino.doorStuckT > 3.0 && dino.state === 'PATROL') {
    dino.doorStuckT = 0; dino.wait = 0.5; dino.routeIdx = (dino.routeIdx + 1) % dino.route.length;
    dino.path = null; dino.pathDone = false; dino.pathIdx = 0; dino.repathT = 0;
  }

  // 转向与动画
  dino.speedNow = doorBlocked ? 0 : speed;
  if (dino.speedNow > 0.25) {
    dino.heading = dampAngle(dino.heading, dino.desiredHeading, 7.5, dt);
  } else {
    dino.heading = dampAngle(dino.heading, dino.desiredHeading, 3.0, dt);
  }
  dino.stepDist += moved;
  // UPGRADE module 2: 脚步声改由骨骼步态相位在 animateDino 内触发（不再依赖移动距离阈值）
  animateDino(dino, dt, moved, dino.speedNow);
}

/* ---------------- 霸王龙 ---------------- */
function createTRex() {
  const model = createTRexModel();
  const root = model.root;
  scene.add(root);
  // 初始点：主楼左侧的森林边缘
  let idx = graphNearest(NAV.ext, -24.5, 0, -5.0, null, 1);
  if (idx < 0) idx = 0;
  const n0 = NAV.ext.nodes[idx];
  const dino = {
    kind: 'trex', id: 'trex', name: '霸王龙', isTRex: true,
    model, root, scale: 1,
    x: n0.x, y: 0, z: n0.z, level: 'EXT',
    heading: Math.PI, desiredHeading: Math.PI,
    route: [
      { x: -24.5, z: -5.0 }, { x: -24.0, z: 9.0 }, { x: -14.0, z: 24.0 }, { x: 0.0, z: 25.5 },
      { x: 15.0, z: 24.0 }, { x: 23.0, z: 10.0 }, { x: 23.0, z: -7.0 }, { x: 12.0, z: -20.0 },
      { x: -5.0, z: -22.0 }, { x: -19.0, z: -17.0 }
    ],
    routeIdx: 0, wait: 5.0,
    state: 'PATROL', alive: true, hp: Infinity,
    path: null, pathIdx: 0, pathDone: false, repathT: 0,
    detect: 0, lastSeen: null, lastSeenT: -99, lostT: 0, investigateT: 0,
    portal: null, portalDist: 0, lostPortalT: 0, siegeRoarT: 0, scanT: 0,
    canSeeNow: false, directRate: 0, portalRate: 0, portalCandidate: null,
    roarT: 0, alertCallT: 1.4 + RND() * 1.8, animPhase: 0, lastStepIndex: 0, footsteps: 0, stepDist: 0, speedNow: 0, eyeOffset: { x: 0, y: 5.65, z: 3.25 },
    ambientRoarT: 12 + RND() * 10, deathT: 0, lastNoiseT: -99, settled: false
  };
  root.traverse(o => { if (o.isMesh) o.userData.dinoRef = dino; });
  AI.trex = dino;
  animateDino(dino, 0.016, 0, 0);
  return dino;
}

function trexSeesDirect(maxDist = 46) {
  const tx = AI.trex;
  if (!tx || !tx.alive) return false;
  if (P.hidden || !isExterior(P.x, P.z) || P.floorY > 1.2) return false;
  const dx = P.x - tx.x, dz = P.z - tx.z;
  const d = Math.hypot(dx, dz);
  if (d > maxDist) return false;
  const dot = (dx * Math.sin(tx.heading) + dz * Math.cos(tx.heading)) / (d || 1);
  if (dot < Math.cos(1.0) && d > 4.2) return false;
  if (losBlocked2D(tx.x, tx.z, P.x, P.z, { levels: ['F1'] })) return false;
  return true;
}

function planTrexTo(tx, tz) {
  const t = AI.trex;
  const start = graphNearest(NAV.ext, t.x, 0, t.z, null, 1);
  const goal = graphNearest(NAV.ext, tx, 0, tz, null, 1);
  if (start < 0 || goal < 0) { t.path = null; t.pathDone = true; return false; }
  const path = findPath(NAV.ext, start, goal);
  if (!path) { t.path = null; t.pathDone = true; return false; }
  t.path = path; t.pathIdx = Math.min(1, path.length - 1); t.pathDone = path.length <= 1;
  t.goalNode = goal;
  return true;
}

function followTrexPath(dt, speed) {
  const t = AI.trex;
  if (!t.path || t.pathIdx >= t.path.length) { t.pathDone = true; return 0; }
  const node = NAV.ext.nodes[t.path[t.pathIdx]];
  const dx = node.x - t.x, dz = node.z - t.z;
  const dist = Math.hypot(dx, dz);
  const step = speed * dt;
  let moved = 0;
  if (dist <= Math.max(step + 0.03, 0.1)) {
    moved = dist; t.x = node.x; t.z = node.z; t.pathIdx++;
    if (t.pathIdx >= t.path.length) { t.pathDone = true; t.path = null; }
  } else {
    const k = step / dist;
    t.x += dx * k; t.z += dz * k; moved = dist * k;
    t.desiredHeading = Math.atan2(dx, dz);
  }
  return moved;
}

/* 霸王龙听觉：直接巨响应前往声源；室内巨响则去最近的窗口/门口施压 */
function trexHearNoise(mode, target, portal, type) {
  const t = AI.trex;
  if (!t || !t.alive) return;
  if (t.seeNow && t.state === 'CHASE') return; // 正在追猎，不因噪声分心
  if (mode === 'siege' && portal) {
    t.state = 'SIEGE'; t.portal = portal; t.portalDist = 0; t.lostPortalT = 0; t.siegeRoarT = 0.35;
    t.goalPos = { x: portal.x, z: portal.z }; t.path = null; t.pathDone = false; t.repathT = 0; t.investigateT = 0;
    t.detect = Math.max(t.detect, 0.4); t.lastSeen = null;
    t.lostT = 0; t.settled = false;
  } else if (mode === 'investigate' && target) {
    t.state = 'INVESTIGATE'; t.portal = null;
    t.goalPos = { x: target.x, z: target.z }; t.path = null; t.pathDone = false; t.repathT = 0;
    t.investigateT = 0; t.detect = Math.max(t.detect, 0.25); t.settled = false;
    t.searchRoarDone = false;
  }
}

function trexStartChase() {
  const t = AI.trex;
  if (!t || t.state === 'CHASE') return;
  t.state = 'CHASE'; t.detect = 1; t.lostT = 0; t.path = null; t.pathDone = false; t.repathT = 0;
  t.portal = null; t.settled = false; t.roarT = 2.3; t.lastSeenT = G.simTime;
  t.lastSeen = { x: P.x, z: P.z, y: P.floorY };
  Sound.playRoar('trex', { x: t.x, y: 4.5, z: t.z }, 0.05);
  G.shake = Math.max(G.shake, 0.8);
}

function trexPerceive(dt) {
  const t = AI.trex;
  const now = G.simTime;
  t.directRate = 0; t.portalRate = 0; t.portalCandidate = null; t.seeNow = false;
  if (P.hidden) {
    t.detect = Math.max(0, t.detect - dt * 0.45);
    return;
  }
  const tx = t.x, tz = t.z;
  const tHx = Math.sin(t.heading), tHz = Math.cos(t.heading);

  // —— 玩家在室外：直接视觉锥 ——
  let directSeen = false, directRate = 0;
  if (isExterior(P.x, P.z) && P.floorY < 1.2) {
    const dx = P.x - tx, dz = P.z - tz;
    const dist = Math.hypot(dx, dz);
    if (dist < 44) {
      const dot = (dx * tHx + dz * tHz) / (dist || 1);
      if (dot > Math.cos(0.64) || dist < 4.0) {
        if (!losBlocked2D(tx, tz, P.x, P.z, { levels: ['F1'] })) {
          directSeen = true;
          const speed = P.moveSpeed;
          let mf;
          if (P.crouch) mf = speed > 0.35 ? 0.42 : 0.2;
          else if (speed > 4.0) mf = 1.55;
          else if (speed > 0.35) mf = 0.95;
          else mf = 0.55;
          const light = G.flashlight ? 1.5 : 0.82;
          const rf = Math.pow(clamp(1 - dist / 44, 0.02, 1), 0.72);
          directRate = rf * mf * light * 0.9;
          if (dist < 5) directRate *= 1.35;
        }
      }
    }
  }
  t.seeNow = directSeen;
  t.directRate = directRate;

  // —— 玩家在楼内：通过窗口 / 敞开的正门被发现（必须站在窗边） ——
  let portalRate = 0, candidate = null;
  if (!P.hidden && P.level) {
    for (let i = 0; i < AI.portals.length; i++) {
      const portal = AI.portals[i];
      if (portal.kind === 'door') {
        if (portal.door.amount <= 0.55) continue;
        if (P.level !== 'F1') continue;
      } else {
        if (P.level !== portal.level) continue;
      }
      const dp = Math.hypot(P.x - portal.x, P.z - portal.z);
      if (dp > 3.0) continue;
      const dtp = Math.hypot(portal.x - tx, portal.z - tz);
      if (dtp > 48) continue;
      const ndx = (portal.x - tx) / (dtp || 1), ndz = (portal.z - tz) / (dtp || 1);
      const dot = ndx * tHx + ndz * tHz;
      if (dot < Math.cos(0.64) && dtp > 8.5) continue;
      // 玩家到窗口 / 门：室内视线；需忽略外墙玻璃所在立面
      const interiorSkipDoor = portal.kind === 'door' ? portal.door.id : null;
      if (losBlocked2D(P.x, P.z, portal.x, portal.z, { levels: [portal.level], skipFacade: true, skipShedWalls: true, ignoreDoorId: interiorSkipDoor })) continue;
      // 霸王龙到窗口 / 门：室外视线（忽略外墙立面与所有门扇）
      if (losBlocked2D(tx, tz, portal.x, portal.z, { levels: ['F1'], skipFacade: true, skipShedWalls: true, skipDoors: true })) continue;
      const prox = clamp(1 - dp / 3.0, 0, 1);
      const df = Math.pow(clamp(1 - dtp / 48, 0.03, 1), 0.68);
      const posture = P.crouch ? 0.55 : 1.0;
      const light = G.flashlight ? 1.45 : 0.85;
      const rate = (0.22 + 0.78 * prox) * df * posture * light * 0.95;
      if (rate > portalRate) { portalRate = rate; candidate = portal; }
    }
  }
  t.portalRate = portalRate; t.portalCandidate = candidate;

  if (t.state === 'CHASE') {
    t.detect = 1;
    if (directSeen) { t.lostT = 0; t.lastSeen = { x: P.x, z: P.z, y: P.floorY }; t.lastSeenT = now; }
    else t.lostT += dt;
    return;
  }

  const rate = directRate + portalRate;
  if (rate > 0) {
    t.detect = Math.min(1, t.detect + rate * dt);
    if (directSeen) { t.lastSeen = { x: P.x, z: P.z, y: P.floorY }; t.lastSeenT = now; }
  } else {
    t.detect = Math.max(0, t.detect - dt * 0.42);
  }
  if (t.detect >= 1) {
    if (portalRate > directRate && candidate) {
      // 到窗前施压
      trexHearNoise('siege', null, candidate, 'sight');
      t.detect = 1;
      t.siegeRoarT = 0.25;
      Sound.playRoar('trex', { x: t.x, y: 4.5, z: t.z }, 0.1);
      G.shake = Math.max(G.shake, 0.5);
    } else {
      trexStartChase();
    }
  }
}

function updateTRex(dt) {
  const t = AI.trex;
  if (!t || !t.alive) return;
  const now = G.simTime;
  t.ambientRoarT -= dt;
  t.siegeRoarT -= dt;
  t.investigateT -= dt;
  t.repathT -= dt;
  // UPGRADE module 5: 被巨响引来的霸王龙在接近/搜索阶段低吼，声源位置随它移动，越近越响
  t.alertCallT = Math.max(0, t.alertCallT - dt);
  if (t.alertCallT <= 0) {
    if (t.state === 'INVESTIGATE') {
      t.alertCallT = 4.3 + RND() * 2.4;
      t.roarT = Math.max(t.roarT, 1.9);
      Sound.playRoar('trex', { x: t.x, y: 4.5, z: t.z }, 0.05 + RND() * 0.18);
    } else {
      t.alertCallT = 1.3 + RND() * 1.5;
    }
  }

  trexPerceive(dt);
  let speed = 0, moved = 0;

  if (t.state === 'CHASE') {
    speed = 4.25;
    const canDirect = t.seeNow && !P.hidden && isExterior(P.x, P.z) && extEdgeClear(t.x, t.z, P.x, P.z, 1.0);
    if (canDirect) {
      const dx = P.x - t.x, dz = P.z - t.z; const d = Math.hypot(dx, dz);
      const step = Math.min(speed * dt, Math.max(0, d - 0.1));
      if (d > 0.001) { t.x += (dx / d) * step; t.z += (dz / d) * step; t.desiredHeading = Math.atan2(dx, dz); moved = step; }
      t.path = null;
    } else {
      if (t.repathT <= 0 || !t.path) {
        const ls = t.lastSeen || { x: P.x, z: P.z };
        planTrexTo(ls.x, ls.z);
        t.repathT = 0.5;
      }
      if (t.path) moved = followTrexPath(dt, speed);
    }
    if (t.lostT > 4.6) {
      // 丢失目标：如果玩家已经进了建筑，就去最后看见位置附近的窗口 / 门口
      if (t.lastSeen) {
        if (!isExterior(P.x, P.z)) {
          const portal = nearestPortalTo(t.lastSeen.x, t.lastSeen.z, { level: P.level || 'F1' });
          if (portal) {
            trexHearNoise('siege', null, portal, 'lost');
          } else {
            t.state = 'INVESTIGATE'; t.goalPos = { x: t.lastSeen.x, z: t.lastSeen.z }; t.path = null; t.pathDone = false; t.repathT = 0; t.investigateT = 0;
          }
        } else {
          t.state = 'INVESTIGATE'; t.portal = null; t.goalPos = { x: t.lastSeen.x, z: t.lastSeen.z };
          t.path = null; t.pathDone = false; t.repathT = 0; t.investigateT = 0;
        }
      } else { t.state = 'PATROL'; t.path = null; t.pathDone = false; }
    }
    // 攻击：玩家在室外
    if (!P.hidden && isExterior(P.x, P.z) && P.floorY < 1.2) {
      const d = Math.hypot(P.x - t.x, P.z - t.z);
      if (d < 3.5 && (t.seeNow || t.lostT < 0.55) && extEdgeClear(t.x, t.z, P.x, P.z, 0.4)) {
        killPlayer('trex');
        return;
      }
    }
  } else if (t.state === 'SIEGE') {
    speed = 2.9;
    const portal = t.portal;
    if (!portal) { t.state = 'PATROL'; }
    else {
      // 若玩家在室外且被看见，立刻转入追猎
      if (t.seeNow) { trexStartChase(); }
      else {
        if (!t.settled && (t.repathT <= 0 || !t.path)) {
          planTrexTo(portal.x, portal.z);
          t.repathT = 2.0;
        }
        if (t.path && !t.pathDone) moved = followTrexPath(dt, speed);
        if (t.pathDone || !t.path) {
          t.settled = true;
          t.desiredHeading = Math.atan2(portal.x - t.x, portal.z - t.z);
        }
        // 玩家仍在窗口 / 门口附近 → 持续施压；否则倒计时离开
        const nearOldPortal = Math.hypot(P.x - portal.x, P.z - portal.z) < 3.2;
        if (t.portalRate > 0.02 && nearOldPortal) t.lostPortalT = 0; else t.lostPortalT += dt;
        if (t.settled && t.siegeRoarT <= 0) {
          t.siegeRoarT = 4.2 + RND() * 2.8;
          t.roarT = 2.2;
          Sound.playRoar('trex', { x: t.x, y: 4.5, z: t.z }, 0.05);
          G.shake = Math.max(G.shake, 0.5);
        }
        // 敞开的正门 / 配电小楼门：它会把门内的玩家拖出去
        if (t.settled && portal.kind === 'door' && portal.door.amount > 0.55 && !P.hidden) {
          const dp = Math.hypot(P.x - portal.x, P.z - portal.z);
          const dtp = Math.hypot(t.x - portal.x, t.z - portal.z);
          if (dp < 2.2 && dtp < 6.0 && isInsideMain(P.x, P.z) || (dp < 2.2 && dtp < 6.0 && portal.id === 'shed_door' && isInsideShed(P.x, P.z))) {
            if (P.level === 'F1') { killPlayer('trex'); return; }
          }
        }
        if (t.lostPortalT > 8.0) {
          // 失去兴趣：回到巡逻
          t.state = 'PATROL'; t.portal = null; t.detect = 0; t.path = null; t.pathDone = false; t.repathT = 0; t.wait = 1.2 + RND() * 1.5; t.settled = false;
          t.ambientRoarT = 14 + RND() * 8;
        }
      }
    }
  } else if (t.state === 'INVESTIGATE') {
    speed = 2.9;
    if (!t.goalPos) { t.state = 'PATROL'; t.path = null; }
    else {
      if (t.seeNow) { trexStartChase(); }
      else {
        if (!t.settled && (t.repathT <= 0 || !t.path)) {
          planTrexTo(t.goalPos.x, t.goalPos.z);
          t.repathT = 0.9;
        }
        if (t.path && !t.pathDone) moved = followTrexPath(dt, speed);
        if (t.pathDone) {
          t.settled = true;
          if (!t.searchRoarDone) {
            t.searchRoarDone = true; t.roarT = 2.0;
            Sound.playRoar('trex', { x: t.x, y: 4.5, z: t.z }, 0.1);
            G.shake = Math.max(G.shake, 0.35);
            t.investigateT = 5.0 + RND() * 2.0;
          }
          t.investigateT -= dt;
          t.desiredHeading = t.heading + Math.sin(now * 0.5) * dt * 1.2;
          if (t.investigateT <= 0) {
            t.state = 'PATROL'; t.path = null; t.pathDone = false; t.repathT = 0; t.wait = 1.0 + RND() * 1.5; t.settled = false; t.portal = null;
            t.ambientRoarT = 15 + RND() * 8;
          }
        }
      }
    }
  } else { // PATROL
    speed = 1.85;
    if (t.wait > 0) {
      t.wait -= dt; speed = 0;
      if (t.wait <= 0) {
        t.routeIdx = (t.routeIdx + 1) % t.route.length; t.path = null; t.pathDone = false; t.repathT = 0;
      }
    } else {
      const target = t.route[t.routeIdx];
      if (t.repathT <= 0 || (!t.path && !t.pathDone)) {
        planTrexTo(target.x, target.z); t.repathT = 1.2;
      }
      if (t.path) moved = followTrexPath(dt, speed);
      if (t.pathDone) {
        t.wait = 2.0 + RND() * 2.5; t.path = null; t.pathDone = false;
        if (RND() < 0.55) {
          t.roarT = 2.4; Sound.playRoar('trex', { x: t.x, y: 4.5, z: t.z }, 0.05);
        }
      }
    }
    if (t.ambientRoarT <= 0) {
      t.ambientRoarT = 17 + RND() * 11;
      t.roarT = 2.6;
      Sound.playRoar('trex', { x: t.x, y: 4.5, z: t.z }, 0.1);
    }
  }

  t.speedNow = speed;
  if (speed > 0.2) t.heading = dampAngle(t.heading, t.desiredHeading, t.state === 'CHASE' ? 5.5 : 3.2, dt);
  else t.heading = dampAngle(t.heading, t.desiredHeading, 2.2, dt);

  // UPGRADE module 2: 霸王龙脚步同样由骨骼步态相位触发（含镜头震动，见 dinoFootstep）
  t.stepDist += moved;
  animateDino(t, dt, moved, t.speedNow);
}

/* ---------------- 恐龙动画：程序化步态（骨骼 + sin 相位 + 落脚事件） ---------------- */
// UPGRADE module 2: 落脚事件同时驱动程序化音效与霸王龙镜头震动
function dinoFootstep(dino, side = 0) {
  dino.footsteps = (dino.footsteps || 0) + 1;
  const p = { x: dino.x, y: dino.y + (dino.kind === 'trex' ? 0.2 : 0.12), z: dino.z };
  if (dino.kind === 'trex') {
    Sound.playDinoStep('trex', p, dino.state === 'CHASE' ? 1.15 : 0.9);
    const dc = Math.hypot(dino.x - camera.position.x, dino.z - camera.position.z);
    if (dc < 30) G.shake = Math.max(G.shake, clamp(1 - dc / 30, 0, 1) * 0.32);
  } else {
    Sound.playDinoStep('raptor', p, dino.speedNow > 3.5 ? 1.25 : 0.8);
  }
}

function animateDino(dino, dt, moved, speed) {
  const m = dino.model;
  const isT = dino.kind === 'trex';
  const root = dino.root;
  if (!dino.alive) {
    root.position.set(dino.x, dino.y, dino.z);
    root.rotation.y = dino.heading;
    root.rotation.z = damp(root.rotation.z, Math.PI / 2 - 0.1, 4.5, dt);
    m.hip.position.y = damp(m.hip.position.y, (m.rest ? m.rest.hipBaseY : 0) - (isT ? 0.08 : 0.06), 4, dt);
    m.head.rotation.x = damp(m.head.rotation.x, 0.18, 3, dt);
    m.jaw.rotation.x = damp(m.jaw.rotation.x, 0.42, 4, dt);
    dino.lastStepIndex = Math.floor(dino.animPhase / Math.PI);
    return;
  }
  const t = G.simTime;
  const moving = speed > 0.25;
  const rate = isT ? Math.min(10, 1.4 + speed * 1.25) : Math.min(17, 2.0 + speed * 2.4);
  dino.animPhase += dt * (moving ? rate : 1.3);
  const ph = dino.animPhase;

  // 腿部链：大腿前后摆 + 小腿折叠 + 脚掌回正；迅猛龙步频快幅度大，霸王龙慢而沉重
  const thighAmp = moving ? (isT ? clamp(speed * 0.10, 0.18, 0.42) : clamp(speed * 0.14, 0.28, 0.66)) : 0.022;
  const kneeAmp = moving ? (isT ? thighAmp * 0.55 : thighAmp * 1.0) : 0.015;
  const legL = m.legL, legR = m.legR;
  legL.thigh.rotation.x = Math.sin(ph) * thighAmp;
  legR.thigh.rotation.x = -Math.sin(ph) * thighAmp;
  legL.calf.rotation.x = Math.max(0, -Math.sin(ph - 0.35)) * kneeAmp;
  legR.calf.rotation.x = Math.max(0, Math.sin(ph - 0.35)) * kneeAmp;
  legL.foot.rotation.x = -(legL.thigh.rotation.x + legL.calf.rotation.x) * 0.72 + 0.04;
  legR.foot.rotation.x = -(legR.thigh.rotation.x + legR.calf.rotation.x) * 0.72 + 0.04;

  dino.speedNow = speed;
  // 每跨过半个步态周期（π）触发一次落脚；左右脚交替
  const stepIdx = Math.floor(ph / Math.PI);
  if (moving && speed > 0.25 && stepIdx !== dino.lastStepIndex) dinoFootstep(dino, stepIdx & 1);
  dino.lastStepIndex = stepIdx;

  // 髋部起伏、身体前倾、左右重心摆动
  const bob = moving ? Math.abs(Math.sin(ph)) * (isT ? 0.075 : 0.035) : Math.sin(ph * 0.7) * 0.012;
  m.hip.position.y = damp(m.hip.position.y, (m.rest ? m.rest.hipBaseY : 0) + bob, 16, dt);
  const leanTarget = moving
    ? (isT ? (dino.state === 'CHASE' ? 0.055 : 0.032) : (dino.state === 'CHASE' ? 0.14 : 0.075))
    : (isT ? 0.012 : 0.02);
  m.spine1.rotation.x = damp(m.spine1.rotation.x, leanTarget + (moving ? Math.sin(ph * 2) * (isT ? 0.01 : 0.018) : 0), 5.5, dt);
  m.spine2.rotation.x = damp(m.spine2.rotation.x, leanTarget * 0.45, 5.0, dt);
  m.hip.rotation.z = damp(m.hip.rotation.z, moving ? Math.sin(ph) * (isT ? 0.018 : 0.035) : 0, 6, dt);

  // 颈部反向补偿，让头部在身体前倾时仍看向前方
  const neckTarget = -leanTarget * (isT ? 0.25 : 0.4) + Math.sin(t * 1.2 + ph * 0.5) * (moving ? 0.01 : 0.004);
  m.neck.rotation.x = damp(m.neck.rotation.x, neckTarget, 4, dt);

  // 头部扫视与张嘴
  let scan = 0, headPitch = 0;
  if (!isT) {
    if (dino.state === 'PATROL' || dino.state === 'SEARCH' || dino.state === 'INVESTIGATE') {
      if (!moving) scan = Math.sin(t * 1.15 + ph * 0.6) * 0.3;
    } else if (dino.state === 'CHASE') {
      scan = Math.sin(t * 3.0) * 0.04;
      headPitch = 0.06;
    }
  } else {
    if (dino.state === 'SIEGE') scan = Math.sin(t * 0.7) * 0.09;
    else if (dino.state === 'PATROL' && !moving) scan = Math.sin(t * 0.5 + ph * 0.3) * 0.16;
    else if (dino.state === 'CHASE') headPitch = 0.08;
  }
  m.head.rotation.y = damp(m.head.rotation.y, scan, 2.6, dt);
  m.head.rotation.x = damp(m.head.rotation.x, dino.roarT > 0 ? (isT ? -0.2 : -0.08) : headPitch, 3.2, dt);

  let jawTarget = isT ? 0.04 : 0.045;
  if (dino.state === 'CHASE') jawTarget = (isT ? 0.15 : 0.16) + Math.sin(t * 7 + ph) * (isT ? 0.035 : 0.05);
  if (dino.roarT > 0) jawTarget = (isT ? 0.6 : 0.52) + Math.sin(t * 19) * 0.08;
  if (dino.state === 'SEARCH' && !moving) jawTarget = 0.12;
  m.jaw.rotation.x = damp(m.jaw.rotation.x, jawTarget, 8, dt);
  if (dino.roarT > 0) dino.roarT = Math.max(0, dino.roarT - dt);

  // 尾巴 4 节骨链：迅猛龙左右配重摆动更明显，霸王龙更慢更沉
  const tailAmp = isT ? 0.055 : 0.075;
  const tailSpeed = moving ? (isT ? 1.8 : 3.0) : (isT ? 0.45 : 0.75);
  for (let i = 0; i < m.tails.length; i++) {
    const tb = m.tails[i], lag = i * 0.45;
    const yTarget = Math.sin(t * tailSpeed + ph * 0.45 + dino.animPhase * 0.15 - lag) * tailAmp + (dino.state === 'CHASE' ? -0.03 / (i + 1) : 0);
    tb.rotation.y = damp(tb.rotation.y, yTarget, 4, dt);
    tb.rotation.x = damp(tb.rotation.x, Math.sin(t * 0.8 + ph - lag) * 0.018, 3.5, dt);
  }

  // 前肢微摆
  if (m.arms) {
    const armAmp = isT ? 0.02 : 0.12;
    const base = m.rest ? m.rest.arms : [0.4, 0.4];
    m.arms.L.rotation.x = damp(m.arms.L.rotation.x, base[0] + (moving ? Math.sin(ph + 0.6) * armAmp : Math.sin(t * 1.4) * 0.02), 5, dt);
    m.arms.R.rotation.x = damp(m.arms.R.rotation.x, base[1] - (moving ? Math.sin(ph + 0.6) * armAmp : Math.sin(t * 1.4) * 0.02), 5, dt);
  }

  root.position.set(dino.x, dino.y, dino.z);
  root.rotation.y = dino.heading;
  root.rotation.z = damp(root.rotation.z, 0, 7, dt);
}

/* ---------------- 生成所有恐龙 ---------------- */
function spawnAllDinos() {
  AI.raptors.length = 0;
  setupPortals();
  // 阶段 1 没有恐龙；阶段 2/3 只有迅猛龙；阶段 4 加入霸王龙
  if (STAGE >= 2) for (const cfg of RAPTOR_ROUTES) createRaptor(cfg);
  AI.trex = null;
  if (STAGE >= 4) createTRex();
  AI.raycastRoots = AI.raptors.map(r => r.root);
  if (AI.trex) AI.raycastRoots.push(AI.trex.root);
  // 为每只恐龙记录初始位置，用于死亡重置回检查点
  for (const r of AI.raptors) { r.spawn = { x: r.x, y: r.y, z: r.z, level: r.level, heading: r.heading }; }
  if (AI.trex) AI.trex.spawn = { x: AI.trex.x, y: 0, z: AI.trex.z, heading: AI.trex.heading };
}

/* ---------------- 声音事件广播 ---------------- */
function emitNoise(pos, radius, type, opts = {}) {
  // 阶段 2 只做视觉锥；完整的听觉与枪声广播从阶段 3 开始启用
  if (STAGE < 3) return;
  const labelMap = { gunshot: '枪声', run: '奔跑声', walk: '脚步声', crouch: '轻步声', door: '开关门', radio: '无线电杂音', generator: '发电机轰鸣' };
  const label = opts.label || labelMap[type] || '声响';
  G.lastNoise = { radius, label, kind: type === 'gunshot' ? 'gunshot' : 'noise', time: G.simTime };
  const showHud = type === 'gunshot' || type === 'generator' || type === 'radio' || type === 'door' || (type === 'run' && radius >= 10);
  if (showHud && G.started && !G.won && !G.dead) {
    showSoundHud(radius, label, type === 'gunshot' ? 'gunshot' : 'noise');
  }

  // 迅猛龙：全部听见的个体都会前往声源（枪声带随机偏差）
  const heard = [];
  for (const r of AI.raptors) {
    if (!r.alive) continue;
    if (raptorHear(r, pos, radius, type)) heard.push(r);
  }
  // 枪声/巨响的“可感知恐惧”：远处随即响起回应般的吼声
  if (heard.length && (type === 'gunshot' || type === 'generator' || type === 'radio')) {
    const sorted = heard.slice().sort((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) - Math.hypot(b.x - pos.x, b.z - pos.z));
    const n = Math.min(2, sorted.length);
    for (let i = 0; i < n; i++) {
      const r = sorted[i];
      const delay = 0.45 + i * 0.55 + RND() * 0.4;
      Sound.playRoar('raptor', { x: r.x, y: r.y + 1.4, z: r.z }, delay);
      if (r.growlCd <= 0.1) r.roarT = 0.6;
    }
  }

  // 霸王龙
  const tx = AI.trex;
  if (tx && tx.alive) {
    const srcY = pos.y || 0;
    const td = Math.hypot(tx.x - pos.x, tx.z - pos.z, 4.5 - srcY);
    if (type === 'gunshot') {
      const ext = isExterior(pos.x, pos.z);
      const inShed = isInsideShed(pos.x, pos.z);
      if (ext) {
        if (td < 54) {
          trexHearNoise('investigate', { x: pos.x, z: pos.z }, null, type);
          Sound.playRoar('trex', { x: tx.x, y: 4.5, z: tx.z }, 0.9 + RND() * 0.4);
        }
      } else if (inShed) {
        if (td < 34) {
          const portal = nearestPortalTo(pos.x, pos.z, { shed: true });
          trexHearNoise('siege', null, portal, type);
          Sound.playRoar('trex', { x: tx.x, y: 4.5, z: tx.z }, 0.7 + RND() * 0.4);
        }
      } else {
        if (td < 27) {
          const portal = nearestPortalTo(pos.x, pos.z, { level: opts.level || P.level });
          trexHearNoise('siege', null, portal, type);
          Sound.playRoar('trex', { x: tx.x, y: 4.5, z: tx.z }, 0.75 + RND() * 0.4);
        }
      }
    } else if (type === 'run' || type === 'walk' || type === 'crouch') {
      if (isExterior(pos.x, pos.z)) {
        const hr = type === 'run' ? 19 : type === 'walk' ? 6.5 : 0;
        if (hr > 0 && td < hr) trexHearNoise('investigate', { x: pos.x, z: pos.z }, null, type);
      }
    } else if (type === 'door') {
      if (isExterior(pos.x, pos.z) && td < 9) trexHearNoise('investigate', { x: pos.x, z: pos.z }, null, type);
    } else if (type === 'radio') {
      if (td < 17) {
        const portal = nearestPortalTo(pos.x, pos.z, { level: opts.level || P.level });
        trexHearNoise('siege', null, portal, type);
      }
    } else if (type === 'generator') {
      if (td < 56) {
        const portal = nearestPortalTo(pos.x, pos.z, { shed: true });
        trexHearNoise('siege', null, portal, type);
        Sound.playRoar('trex', { x: tx.x, y: 4.5, z: tx.z }, 1.0 + RND() * 0.5);
      }
    }
  }
}

/* ---------------- 武器命中恐龙 ---------------- */
function damageDino(dino, amount) {
  if (!dino || !dino.alive) return { hit: false };
  if (dino.kind === 'trex') {
    Sound.playRicochet();
    dino.roarT = Math.max(dino.roarT, 2.0);
    G.shake = Math.max(G.shake, 0.6);
    return { hit: true, immune: true, killed: false, name: '霸王龙' };
  }
  dino.hp -= amount;
  Sound.playFleshHit();
  dino.lastSeen = { x: P.x, z: P.z, y: P.floorY, level: P.level };
  dino.lastSeenT = G.simTime;
  if (dino.hp <= 0) {
    dino.alive = false; dino.state = 'DEAD'; dino.deathT = 0;
    dino.path = null; dino.speedNow = 0;
    Sound.playRaptorDeath({ x: dino.x, y: dino.y + 0.8, z: dino.z });
    dino.root.rotation.z = 0;
    return { hit: true, killed: true, name: dino.name };
  }
  if (dino.state !== 'CHASE') {
    dino.state = 'CHASE'; dino.detect = 1; dino.lostT = 0; dino.lastSeenT = G.simTime;
    dino.path = null; dino.pathDone = false; dino.repathT = 0; dino.doorWait = 0; dino.roarT = 0.8;
    Sound.playRoar('raptor', { x: dino.x, y: dino.y + 1.4, z: dino.z }, 0.02);
  }
  return { hit: true, killed: false, name: dino.name };
}

/* ---------------- 每帧更新 ---------------- */
function updateAI(dt) {
  if (!G.started) return;
  let anyChase = false, nearest = 999;
  for (const r of AI.raptors) {
    if (r.alive) {
      updateRaptor(r, dt);
      if (r.state === 'CHASE') { anyChase = true; AI.lastChaseSource = r.name; }
      if (r.alive) {
        const d = Math.hypot(r.x - P.x, r.z - P.z);
        nearest = Math.min(nearest, d);
      }
    } else {
      animateDino(r, dt, 0, 0);
    }
  }
  updateTRex(dt);
  const t = AI.trex;
  if (t) {
    if (t.state === 'CHASE') { anyChase = true; AI.lastChaseSource = '霸王龙'; }
    if (t.state === 'CHASE' || t.state === 'SIEGE' || t.state === 'INVESTIGATE') nearest = Math.min(nearest, Math.hypot(t.x - P.x, t.z - P.z));
  }
  AI.anyChasing = anyChase;
  AI.nearestThreat = nearest;
  AI.raycastRoots = [];
  for (const r of AI.raptors) if (r.alive) AI.raycastRoots.push(r.root);
  if (t) AI.raycastRoots.push(t.root);
}

/* ---------------- 死亡后回到检查点：恐龙回到初始巡逻状态 ---------------- */
function resetDinosForRespawn() {
  for (const r of AI.raptors) {
    if (!r.alive) continue;
    r.state = 'PATROL'; r.detect = 0; r.lostT = 0; r.searchT = 0; r.doorWait = 0; r.doorStuckT = 0;
    r.path = null; r.pathDone = false; r.pathIdx = 0; r.repathT = 0;
    r.lastHeard = null; r.lastSeen = null; r.lastSeenT = -99; r.hideT = 0; r.growlCd = 0; r.roarT = 0;
    if (r.spawn) { r.x = r.spawn.x; r.y = r.spawn.y; r.z = r.spawn.z; r.level = r.spawn.level; r.heading = r.spawn.heading; r.desiredHeading = r.heading; }
    r.routeIdx = 0; r.wait = 0.8 + RND() * 1.5;
  }
  const t = AI.trex;
  if (t) {
    t.state = 'PATROL'; t.detect = 0; t.lostT = 0; t.path = null; t.pathDone = false; t.repathT = 0;
    t.portal = null; t.goalPos = null; t.settled = false; t.lastSeen = null; t.lastSeenT = -99;
    t.portalRate = 0; t.portalCandidate = null; t.seeNow = false; t.roarT = 0;
    if (t.spawn) { t.x = t.spawn.x; t.z = t.spawn.z; t.heading = t.spawn.heading; t.desiredHeading = t.heading; }
    t.routeIdx = 0; t.wait = 4.0 + RND() * 2.0; t.ambientRoarT = 10 + RND() * 8;
  }
}
