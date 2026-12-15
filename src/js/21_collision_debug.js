/* =====================================================================
   21 碰撞体审计（?debug=collision）：AABB 线框 + 玩家胶囊线框 + 实时重叠检测
   ===================================================================== */
const COLLISION_DEBUG = {
  root: null, staticLines: null, doorLines: [], doorBoxes: 0, staticBoxes: 0,
  capsule: null, label: null
};

function collisionDebugColor(c) {
  if (c.tag === 'door') return 0xffcc55;
  if (c.tag === 'glass') return 0x82e7ff;
  if (c.tag === 'rail' || c.tag === 'stairwell' || c.tag === 'bulkheadInner' || c.tag === 'vent') return 0x74ffb2;
  if (c.tag === 'facade' || c.tag === 'wall' || c.tag === 'shedWall' || c.tag === 'bulkhead') return 0x5ab8ff;
  if (c.tag === 'tree' || c.tag === 'cover' || c.tag === 'exterior') return 0xff9c5b;
  return 0xb9ff98;
}

function pushDebugBoxEdges(pos, cols, x0, x1, y0, y1, z0, z1, color) {
  const edges = [
    [x0, y0, z0, x1, y0, z0], [x0, y0, z1, x1, y0, z1], [x0, y1, z0, x1, y1, z0], [x0, y1, z1, x1, y1, z1],
    [x0, y0, z0, x0, y0, z1], [x1, y0, z0, x1, y0, z1], [x0, y1, z0, x0, y1, z1], [x1, y1, z0, x1, y1, z1],
    [x0, y0, z0, x0, y1, z0], [x1, y0, z0, x1, y1, z0], [x0, y0, z1, x0, y1, z1], [x1, y0, z1, x1, y1, z1]
  ];
  for (const e of edges) {
    pos.push(e[0], e[1], e[2], e[3], e[4], e[5]);
    for (let i = 0; i < 2; i++) cols.push(color.r, color.g, color.b);
  }
}

function initCollisionDebug() {
  if (COLLISION_DEBUG.root) return;
  const root = new THREE.Group();
  root.name = 'collision-debug';
  root.visible = !!G.debugCollision;
  scene.add(root);
  COLLISION_DEBUG.root = root;
  G._collisionDebugRoot = root;
  const staticPos = [], staticCol = [];
  const staticColor = new THREE.Color(0x5ab8ff);

  // 静态 AABB 线段合并为一个 draw call
  for (const level of LEVEL_IDS) {
    for (const c of colliders[level]) {
      if (c.dynamic) continue;
      const col = new THREE.Color(collisionDebugColor(c));
      pushDebugBoxEdges(staticPos, staticCol, c.x0, c.x1, c.y0, c.y1, c.z0, c.z1, col);
      COLLISION_DEBUG.staticBoxes++;
    }
  }
  if (staticPos.length) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(staticPos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(staticCol, 3));
    const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.58, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
    const lines = new THREE.LineSegments(geo, mat);
    lines.frustumCulled = false;
    lines.renderOrder = 990;
    root.add(lines);
    COLLISION_DEBUG.staticLines = lines;
  }
  // 动态门扇 AABB：每扇门一条线，开门禁用时隐藏
  for (const level of LEVEL_IDS) {
    for (const c of colliders[level]) {
      if (!c.dynamic) continue;
      const p = [], col = [];
      pushDebugBoxEdges(p, col, c.x0, c.x1, c.y0, c.y1, c.z0, c.z1, new THREE.Color(0xffcc55));
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
      const line = new THREE.LineSegments(geo, mat);
      line.frustumCulled = false; line.renderOrder = 991;
      root.add(line);
      COLLISION_DEBUG.doorLines.push({ c, line });
      COLLISION_DEBUG.doorBoxes++;
    }
  }
  // 玩家胶囊：半径 0.3m、站立高 1.7m（蹲下缩放为 1.15m）
  const capGeo = new THREE.CapsuleGeometry(MOVE.radius, MOVE.height - MOVE.radius * 2, 6, 12);
  const capMat = new THREE.MeshBasicMaterial({ color: 0xff56d2, wireframe: true, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
  const capsule = new THREE.Mesh(capGeo, capMat);
  capsule.frustumCulled = false; capsule.renderOrder = 1000;
  root.add(capsule);
  COLLISION_DEBUG.capsule = capsule;
  COLLISION_DEBUG.label = document.getElementById('debug-collision');
  if (COLLISION_DEBUG.label) COLLISION_DEBUG.label.classList.toggle('hidden', !G.debugCollision);
}

function setCollisionDebug(v) {
  G.debugCollision = !!v;
  if (COLLISION_DEBUG.root) COLLISION_DEBUG.root.visible = G.debugCollision;
  if (COLLISION_DEBUG.label) COLLISION_DEBUG.label.classList.toggle('hidden', !G.debugCollision);
  updateCollisionDebug();
}

function updateCollisionDebug() {
  if (!COLLISION_DEBUG.root) return;
  if (!G.debugCollision) {
    COLLISION_DEBUG.root.visible = false;
    if (COLLISION_DEBUG.label) COLLISION_DEBUG.label.classList.add('hidden');
    return;
  }
  COLLISION_DEBUG.root.visible = true;
  const h = P.crouch ? MOVE.crouchHeight : MOVE.height;
  if (COLLISION_DEBUG.capsule) {
    COLLISION_DEBUG.capsule.position.set(P.x, P.floorY + h * 0.5, P.z);
    COLLISION_DEBUG.capsule.scale.set(1, h / MOVE.height, 1);
  }
  for (const d of COLLISION_DEBUG.doorLines) d.line.visible = !d.c.disabled;
  if (COLLISION_DEBUG.label) {
    COLLISION_DEBUG.label.classList.remove('hidden');
    const total = COLLISION_DEBUG.staticBoxes + COLLISION_DEBUG.doorBoxes;
    COLLISION_DEBUG.label.textContent =
      `AABB 审计 · ${total} 个碰撞体（静态 ${COLLISION_DEBUG.staticBoxes} / 动态门扇 ${COLLISION_DEBUG.doorBoxes}）\n` +
      `玩家胶囊 r=${MOVE.radius.toFixed(2)}m · h=${h.toFixed(2)}m（站立 ${MOVE.height.toFixed(2)}）· 第三人称审计机位\n` +
      `?debug=collision / ?postfx=off · 青色=墙与门窗 · 绿色=栏杆/楼梯 · 黄色=门扇 · 橙色=室外掩体`;
  }
}

function collisionAudit() {
  const h = P.crouch ? MOVE.crouchHeight : MOVE.height;
  const foot = P.floorY, head = foot + h, r = MOVE.radius;
  const overlaps = [];
  const list = colliders[P.level] || [];
  for (const c of list) {
    if (c.disabled) continue;
    if (c.tag === 'vent') continue; // 通风管道导航阻挡体：玩家可通过
    if (c.y1 <= foot + 0.002 || c.y0 >= head - 0.002) continue;
    const nx = clamp(P.x, c.x0, c.x1), nz = clamp(P.z, c.z0, c.z1);
    const dx = P.x - nx, dz = P.z - nz;
    if (dx * dx + dz * dz < (r - 0.004) * (r - 0.004)) {
      overlaps.push({ tag: c.tag, x0: c.x0, x1: c.x1, y0: c.y0, y1: c.y1, z0: c.z0, z1: c.z1 });
    }
  }
  return { level: P.level, x: +P.x.toFixed(3), z: +P.z.toFixed(3), foot: +foot.toFixed(3), head: +head.toFixed(3), capsuleHeight: +h.toFixed(2), radius: r, overlaps };
}
