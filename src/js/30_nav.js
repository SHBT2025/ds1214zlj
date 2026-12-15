/* =====================================================================
   30 导航：建筑内网格图（迅猛龙，含跨层楼梯边）与室外巨兽网格图
   ===================================================================== */
const NAV = {
  raptor: { nodes: [], adj: [] },
  ext: { nodes: [], adj: [] }
};

const NAV_R = 0.36;          // 迅猛龙导航间隙半径
const EXT_R = 1.2;           // 霸王龙导航间隙半径

function rectContains(r, x, z, pad = 0) {
  return x >= r.x0 - pad && x <= r.x1 + pad && z >= r.z0 - pad && z <= r.z1 + pad;
}
function circleHitsCollider(c, x, z, r) {
  const nx = clamp(x, c.x0, c.x1), nz = clamp(z, c.z0, c.z1);
  const dx = x - nx, dz = z - nz;
  return dx * dx + dz * dz < r * r;
}
function navStaticHit(level, x, z, r) {
  const list = colliders[level];
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c.disabled || c.dynamic || c.nav === false) continue;
    if (circleHitsCollider(c, x, z, r)) return true;
  }
  return false;
}
/* 线段 vs 扩张矩形（Liang–Barsky），用于导航连线与视线检测 */
function segmentHitsRect(ax, az, bx, bz, pad, x0, x1, z0, z1) {
  const minX = x0 - pad, maxX = x1 + pad, minZ = z0 - pad, maxZ = z1 + pad;
  const dx = bx - ax, dz = bz - az;
  let tmin = 0, tmax = 1;
  if (Math.abs(dx) < 1e-9) {
    if (ax < minX || ax > maxX) return false;
  } else {
    let t1 = (minX - ax) / dx, t2 = (maxX - ax) / dx;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }
  if (Math.abs(dz) < 1e-9) {
    if (az < minZ || az > maxZ) return false;
  } else {
    let t1 = (minZ - az) / dz, t2 = (maxZ - az) / dz;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }
  return true;
}
function segmentHitsCircle(ax, az, bx, bz, pad, cx, cz) {
  // 线段到点的距离 < pad
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 1e-9 ? ((cx - ax) * dx + (cz - az) * dz) / l2 : 0;
  t = clamp(t, 0, 1);
  const px = ax + dx * t, pz = az + dz * t;
  return (px - cx) ** 2 + (pz - cz) ** 2 < pad * pad;
}

/* 迅猛龙导航区域（房间 / 走廊，不含室外与配电小楼） */
const RAPTOR_ZONES = {
  B1: [
    { x0: -17.5, x1: -6.12, z0: -13.5, z1: -2.1 },
    { x0: -17.5, x1: -6.12, z0: -1.9, z1: 13.5 },
    { x0: -5.85, x1: 7.85, z0: -13.5, z1: 13.5 },
    { x0: 8.15, x1: 17.5, z0: -2.35, z1: 13.5 },
    { x0: 8.15, x1: 17.5, z0: -13.5, z1: -9.9 }
  ],
  F1: [
    { x0: -7.85, x1: 7.85, z0: -13.45, z1: 13.45 },
    { x0: -17.45, x1: -8.05, z0: -13.45, z1: 13.45 },
    { x0: 8.05, x1: 17.45, z0: 4.05, z1: 13.45 },
    { x0: 8.05, x1: 17.45, z0: -2.45, z1: 3.95 },
    { x0: 8.05, x1: 17.45, z0: -4.65, z1: -2.55 }
  ],
  F2: [
    { x0: -17.45, x1: -9.05, z0: -13.45, z1: 13.45 },
    { x0: 9.05, x1: 17.45, z0: 4.05, z1: 13.45 },
    { x0: 9.05, x1: 17.45, z0: -2.45, z1: 3.95 },
    { x0: 9.05, x1: 17.45, z0: -13.45, z1: -2.55 },
    { x0: -9.0, x1: 9.0, z0: -13.45, z1: -4.0 },
    { x0: -9.0, x1: -6.03, z0: -4.05, z1: 11.03 },
    { x0: 6.03, x1: 9.0, z0: -4.05, z1: 11.03 },
    { x0: -9.0, x1: 9.0, z0: 11.03, z1: 13.45 }
  ],
  ROOF: [
    { x0: -17.3, x1: 17.3, z0: -13.3, z1: 13.3 },
    { x0: 13.65, x1: 15.35, z0: -6.12, z1: -5.25 }
  ]
};
const RAPTOR_HOLES = {
  B1: [],
  F1: [
    { x0: 9.8, x1: 15.5, z0: 0.0, z1: 2.0 },       // F1→F2 楼梯井
    { x0: 11.45, x1: 13.55, z0: -9.9, z1: -4.65 }  // F1→B1 楼梯井
  ],
  F2: [
    { x0: -6.03, x1: 6.03, z0: -4.05, z1: 11.05 }, // 中央挑空
    { x0: 9.8, x1: 15.5, z0: 0.0, z1: 2.0 },        // F1→F2 楼梯井
    { x0: 13.48, x1: 15.52, z0: -12.25, z1: -6.05 } // F2→屋顶 楼梯井
  ],
  ROOF: [
    { x0: 13.55, x1: 15.45, z0: -12.25, z1: -6.1 }
  ]
};

function inRaptorZone(level, x, z) {
  const zs = RAPTOR_ZONES[level];
  if (!zs) return false;
  for (const r of zs) if (rectContains(r, x, z)) return true;
  return false;
}
function inRaptorHole(level, x, z) {
  const hs = RAPTOR_HOLES[level];
  for (const r of hs) if (rectContains(r, x, z)) return true;
  return false;
}
function raptorSpotOK(level, x, z, r = NAV_R) {
  if (!inRaptorZone(level, x, z)) return false;
  if (inRaptorHole(level, x, z)) return false;
  return !navStaticHit(level, x, z, r);
}
function navEdgeClear(level, ax, az, bx, bz, r, holes) {
  const list = colliders[level];
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c.disabled || c.dynamic || c.nav === false) continue;
    if (segmentHitsRect(ax, az, bx, bz, r, c.x0, c.x1, c.z0, c.z1)) return false;
  }
  if (holes) for (const h of holes) if (segmentHitsRect(ax, az, bx, bz, r, h.x0, h.x1, h.z0, h.z1)) return false;
  return true;
}

/* 二叉堆 A* */
class MinHeap {
  constructor() { this.a = []; }
  push(f, i) {
    const a = this.a; a.push({ f, i });
    let k = a.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (a[p].f <= a[k].f) break;
      [a[p], a[k]] = [a[k], a[p]]; k = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last;
      let k = 0;
      for (;;) {
        let l = k * 2 + 1, r = l + 1, m = k;
        if (l < a.length && a[l].f < a[m].f) m = l;
        if (r < a.length && a[r].f < a[m].f) m = r;
        if (m === k) break;
        [a[m], a[k]] = [a[k], a[m]]; k = m;
      }
    }
    return top;
  }
  get size() { return this.a.length; }
}

function findPath(graph, startIdx, goalIdx) {
  const nodes = graph.nodes, adj = graph.adj;
  if (startIdx < 0 || goalIdx < 0) return null;
  if (nodes[startIdx].disabled || nodes[goalIdx].disabled) return null;
  if (startIdx === goalIdx) return [startIdx];
  const n = nodes.length;
  const g = new Float32Array(n).fill(Infinity);
  const f = new Float32Array(n).fill(Infinity);
  const came = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const heap = new MinHeap();
  const goal = nodes[goalIdx];
  g[startIdx] = 0;
  const h0 = Math.hypot(nodes[startIdx].x - goal.x, nodes[startIdx].y - goal.y, nodes[startIdx].z - goal.z);
  f[startIdx] = h0;
  heap.push(h0, startIdx);
  let guard = 0;
  while (heap.size) {
    if (++guard > n * 8) break;
    const cur = heap.pop().i;
    if (closed[cur]) continue;
    if (cur === goalIdx) {
      const path = [];
      let k = cur;
      while (k !== -1) { path.push(k); k = came[k]; }
      path.reverse();
      return path;
    }
    closed[cur] = 1;
    const cn = nodes[cur];
    for (const e of adj[cur]) {
      const to = e.to;
      if (nodes[to].disabled) continue;
      if (closed[to]) continue;
      const nn = nodes[to];
      const ng = g[cur] + e.cost;
      if (ng < g[to] - 1e-9) {
        g[to] = ng; came[to] = cur;
        const hh = Math.hypot(nn.x - goal.x, nn.y - goal.y, nn.z - goal.z);
        f[to] = ng + hh;
        heap.push(f[to], to);
      }
    }
  }
  return null;
}

function graphAddNode(graph, x, y, z, level, kind) {
  const idx = graph.nodes.length;
  graph.nodes.push({ x, y, z, level, kind });
  graph.adj.push([]);
  return idx;
}
function graphAddEdge(graph, a, b, cost, kind = 'walk') {
  if (a === b) return;
  if (graph.adj[a].some(e => e.to === b)) return;
  graph.adj[a].push({ to: b, cost, kind });
  graph.adj[b].push({ to: a, cost, kind });
}
function graphNearest(graph, x, y, z, preferLevel = null, weight = 0.4) {
  let best = -1, bd = Infinity;
  const nodes = graph.nodes;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.disabled) continue;
    let d2 = (n.x - x) ** 2 + (n.y - y) ** 2 + (n.z - z) ** 2;
    if (preferLevel && n.level === preferLevel) d2 *= weight;
    if (d2 < bd) { bd = d2; best = i; }
  }
  return best;
}

/* ---------------- 迅猛龙导航图 ---------------- */
function buildRaptorNav() {
  const graph = NAV.raptor;
  graph.nodes = []; graph.adj = [];
  const step = 0.95;
  const gridMap = new Map();
  const gridNodes = [];
  // 网格点
  for (const level of ['B1', 'F1', 'F2', 'ROOF']) {
    const y = LEVELS[level].base;
    for (let ix = -19; ix <= 19; ix++) {
      for (let iz = -15; iz <= 15; iz++) {
        const x = ix * step, z = iz * step;
        if (x < -17.45 || x > 17.45 || z < -13.45 || z > 13.45) continue;
        if (!raptorSpotOK(level, x, z, NAV_R)) continue;
        const idx = graphAddNode(graph, x, y, z, level, 'grid');
        gridMap.set(level + ':' + ix + ':' + iz, idx);
        gridNodes.push({ idx, level, ix, iz, x, z });
      }
    }
  }
  // 八方向网格边（对角移动要求两个正交相邻点也存在）
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (const gn of gridNodes) {
    const y = LEVELS[gn.level].base;
    for (const [dx, dz] of dirs) {
      const j = gridMap.get(gn.level + ':' + (gn.ix + dx) + ':' + (gn.iz + dz));
      if (j === undefined) continue;
      if (dx !== 0 && dz !== 0) {
        const a = gridMap.get(gn.level + ':' + (gn.ix + dx) + ':' + gn.iz);
        const b = gridMap.get(gn.level + ':' + gn.ix + ':' + (gn.iz + dz));
        if (a === undefined || b === undefined) continue;
      }
      if (j <= gn.idx) continue;
      const nn = graph.nodes[j];
      if (!navEdgeClear(gn.level, gn.x, gn.z, nn.x, nn.z, NAV_R, RAPTOR_HOLES[gn.level])) continue;
      graphAddEdge(graph, gn.idx, j, Math.hypot(nn.x - gn.x, nn.z - gn.z), 'walk');
    }
  }

  // 手动桥接点：门洞、拱门、楼梯口
  const manualByLevel = { B1: [], F1: [], F2: [], ROOF: [] };
  const addManual = (level, x, z, kind) => {
    // 手动点允许稍微越过 zone 的边界，但仍要求不在井道内、不与静态碰撞体重叠
    if (inRaptorHole(level, x, z)) return -1;
    if (navStaticHit(level, x, z, NAV_R)) return -1;
    // 稍微放宽 zone 判定（容纳门洞中心点）
    let inZone = false;
    for (const r of RAPTOR_ZONES[level]) if (rectContains(r, x, z, 0.6)) { inZone = true; break; }
    if (!inZone) return -1;
    const idx = graphAddNode(graph, x, LEVELS[level].base, z, level, kind);
    manualByLevel[level].push(idx);
    return idx;
  };
  const connectManual = (idx, radius) => {
    if (idx < 0) return;
    const node = graph.nodes[idx];
    const all = graph.nodes;
    for (let j = 0; j < all.length; j++) {
      if (j === idx) continue;
      const o = all[j];
      if (o.level !== node.level) continue;
      if (o.kind === 'stairTop' || o.kind === 'stairBottom') continue; // 楼梯点只与楼梯边和网格点连接
      const d = Math.hypot(o.x - node.x, o.z - node.z);
      if (d > radius) continue;
      if (d < 0.05) { graphAddEdge(graph, idx, j, 0.02, 'portal'); continue; }
      if (!navEdgeClear(node.level, node.x, node.z, o.x, o.z, NAV_R, RAPTOR_HOLES[node.level])) continue;
      graphAddEdge(graph, idx, j, d, 'portal');
    }
  };

  // 门洞桥接（忽略门扇本身；迅猛龙到达后自行开门）
  for (const door of doors) {
    if (!RAPTOR_ZONES[door.level]) continue;
    if (door.id === 'shed_door' || door.id === 'bulkhead') {
      // 配电小楼门不在迅猛龙活动范围内；屋顶小屋门仍由通用逻辑处理
    }
    const c = door.center;
    let ax, az, bx, bz;
    if (door.axis === 'x') { ax = c.x; az = door.at - 0.55; bx = c.x; bz = door.at + 0.55; }
    else { ax = door.at - 0.55; az = c.z; bx = door.at + 0.55; bz = c.z; }
    const ia = addManual(door.level, ax, az, 'door');
    const ib = addManual(door.level, bx, bz, 'door');
    if (ia >= 0 && ib >= 0) graphAddEdge(graph, ia, ib, Math.hypot(ax - bx, az - bz), 'door');
    connectManual(ia, 2.0); connectManual(ib, 2.0);
  }
  // 拱门 / 宽开口
  const portals = [
    { level: 'F1', axis: 'z', at: 8, center: -3.5 },
    { level: 'F1', axis: 'z', at: 8, center: 0.9 },
    { level: 'F1', axis: 'x', at: -2.5, center: 12.5 },
    { level: 'F2', axis: 'z', at: 9, center: -1.0 },
    { level: 'F2', axis: 'z', at: 9, center: 0.8 },
    { level: 'F2', axis: 'z', at: 9, center: 2.6 }
  ];
  for (const p of portals) {
    let ax, az, bx, bz;
    if (p.axis === 'x') { ax = p.center; az = p.at - 0.55; bx = p.center; bz = p.at + 0.55; }
    else { ax = p.at - 0.55; az = p.center; bx = p.at + 0.55; bz = p.center; }
    const ia = addManual(p.level, ax, az, 'portal');
    const ib = addManual(p.level, bx, bz, 'portal');
    if (ia >= 0 && ib >= 0) graphAddEdge(graph, ia, ib, Math.hypot(ax - bx, az - bz), 'portal');
    connectManual(ia, 2.1); connectManual(ib, 2.1);
  }
  // 楼梯端点是跨层图的唯一通道
  for (const s of stairs) {
    if (s.id === 'shedStairs') continue;
    const topX = s.top.x - s.dirX * 0.34, topZ = s.top.z - s.dirZ * 0.34;
    const botX = s.bottom.x + s.dirX * 0.34, botZ = s.bottom.z + s.dirZ * 0.34;
    const topIdx = addManual(s.topLevel, topX, topZ, 'stairTop');
    const botIdx = addManual(s.bottomLevel, botX, botZ, 'stairBottom');
    if (topIdx >= 0 && botIdx >= 0) {
      const a = graph.nodes[topIdx], b = graph.nodes[botIdx];
      graphAddEdge(graph, topIdx, botIdx, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), 'stair');
      // 连接同层附近的网格/门洞节点
      for (const [idx, node] of [[topIdx, a], [botIdx, b]]) {
        for (let j = 0; j < graph.nodes.length; j++) {
          const o = graph.nodes[j];
          if (j === idx || o.level !== node.level || o.kind === 'stairTop' || o.kind === 'stairBottom') continue;
          const d = Math.hypot(o.x - node.x, o.z - node.z);
          if (d > 2.1) continue;
          // 楼梯口节点贴着井道边缘：这里只检测实体碰撞（栏杆/家具），不再叠加井道安全间距
          if (!navEdgeClear(node.level, node.x, node.z, o.x, o.z, NAV_R, null)) continue;
          graphAddEdge(graph, idx, j, d, 'portal');
        }
      }
      // 楼梯口外侧再放一个“落脚点”：有些平台进深太浅，规则网格采不到点。
      // 落脚点与楼梯端点、周围的网格点直连；这里不叠加井道安全间距，但仍检测栏杆与墙。
      for (const [endIdx, level, ox, oz] of [
        [topIdx, s.topLevel, topX - s.dirX * 0.62, topZ - s.dirZ * 0.62],
        [botIdx, s.bottomLevel, botX + s.dirX * 0.62, botZ + s.dirZ * 0.62]
      ]) {
        if (endIdx < 0) continue;
        const deepIdx = addManual(level, ox, oz, 'stairLanding');
        if (deepIdx < 0) continue;
        const dn = graph.nodes[deepIdx], en = graph.nodes[endIdx];
        graphAddEdge(graph, endIdx, deepIdx, Math.hypot(dn.x - en.x, dn.y - en.y, dn.z - en.z), 'portal');
        for (let j = 0; j < graph.nodes.length; j++) {
          const o = graph.nodes[j];
          if (j === deepIdx || j === endIdx || o.level !== level) continue;
          if (o.kind === 'stairTop' || o.kind === 'stairBottom') continue;
          const d = Math.hypot(o.x - ox, o.z - oz);
          if (d > 2.6) continue;
          if (!navEdgeClear(level, ox, oz, o.x, o.z, NAV_R, null)) continue;
          graphAddEdge(graph, deepIdx, j, d, 'portal');
        }
      }
    }
  }
  const pruned = pruneGraphToLargest(graph);
  // 统计并返回
  let stairsEdges = 0;
  for (const arr of graph.adj) for (const e of arr) if (e.kind === 'stair') stairsEdges++;
  return { nodes: graph.nodes.length, usable: pruned.kept, pruned: pruned.removed, components: pruned.components, edges: graph.adj.reduce((a, l) => a + l.length, 0) / 2, stairsEdges: stairsEdges / 2 };
}

/* 只保留最大连通分量，避免恐龙把路径目标选进家具缝隙里的孤立点 */
function pruneGraphToLargest(graph) {
  const n = graph.nodes.length;
  const comp = new Int32Array(n).fill(-1);
  const sizes = [];
  for (let i = 0; i < n; i++) {
    if (comp[i] !== -1) continue;
    const cid = sizes.length;
    const stack = [i]; comp[i] = cid; let cnt = 0;
    while (stack.length) {
      const cur = stack.pop(); cnt++;
      for (const e of graph.adj[cur]) if (comp[e.to] === -1) { comp[e.to] = cid; stack.push(e.to); }
    }
    sizes.push(cnt);
  }
  let best = 0;
  for (let i = 1; i < sizes.length; i++) if (sizes[i] > sizes[best]) best = i;
  let removed = 0;
  for (let i = 0; i < n; i++) if (comp[i] !== best) { graph.nodes[i].disabled = true; removed++; }
  return { kept: sizes[best] || 0, removed, components: sizes.length };
}

/* ---------------- 室外霸王龙导航图 ---------------- */
const EXT_BOUNDS = { x0: -28.2, x1: 28.2, z0: -24.2, z1: 58.2 };
const EXT_BLOCK_RECTS = [
  { x0: -19.2, x1: 19.2, z0: -15.2, z1: 15.2 },   // 主楼
  { x0: 5.8, x1: 18.2, z0: 36.8, z1: 49.4 }       // 配电小楼
];
function inExtBlockedRect(x, z, pad = 0) {
  for (const r of EXT_BLOCK_RECTS) if (rectContains(r, x, z, pad)) return true;
  return false;
}
function extSpotBlocked(x, z, r) {
  if (x < EXT_BOUNDS.x0 || x > EXT_BOUNDS.x1 || z < EXT_BOUNDS.z0 || z > EXT_BOUNDS.z1) return true;
  for (const rrct of EXT_BLOCK_RECTS) if (circleHitsCollider(rrct, x, z, r)) return true;
  const list = colliders.F1;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c.disabled || c.dynamic || c.nav === false) continue;
    // 巨兽可以撞开/穿过树干与细灯柱；真正阻挡它的是建筑、车辆与树篱
    if (c.tag === 'tree' || c.tag === 'prop') continue;
    // 主楼外墙、室内隔墙在排除矩形内，但为了安全仍然检测
    if (circleHitsCollider(c, x, z, r)) return true;
  }
  return false;
}
function extEdgeClear(ax, az, bx, bz, r) {
  for (const rrct of EXT_BLOCK_RECTS) if (segmentHitsRect(ax, az, bx, bz, r, rrct.x0, rrct.x1, rrct.z0, rrct.z1)) return false;
  const list = colliders.F1;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c.disabled || c.dynamic || c.nav === false) continue;
    if (c.tag === 'tree' || c.tag === 'prop') continue;
    if (segmentHitsRect(ax, az, bx, bz, r, c.x0, c.x1, c.z0, c.z1)) return false;
  }
  return true;
}

function buildExtNav() {
  const graph = NAV.ext;
  graph.nodes = []; graph.adj = [];
  const step = 2.3;
  const x0 = -27.6, z0 = -23.0; // 对齐为步长的整数倍更方便
  const cols = Math.floor((EXT_BOUNDS.x1 - EXT_BOUNDS.x0) / step);
  const rows = Math.floor((EXT_BOUNDS.z1 - EXT_BOUNDS.z0) / step);
  const map = new Map();
  const nodes = [];
  for (let ix = 0; ix <= cols; ix++) {
    for (let iz = 0; iz <= rows; iz++) {
      const x = EXT_BOUNDS.x0 + 0.9 + ix * step, z = EXT_BOUNDS.z0 + 0.9 + iz * step;
      if (x > EXT_BOUNDS.x1 || z > EXT_BOUNDS.z1) continue;
      if (extSpotBlocked(x, z, EXT_R)) continue;
      const idx = graphAddNode(graph, x, 0, z, 'EXT', 'grid');
      map.set(ix + ':' + iz, idx);
      nodes.push({ idx, ix, iz, x, z });
    }
  }
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (const gn of nodes) {
    for (const [dx, dz] of dirs) {
      const j = map.get((gn.ix + dx) + ':' + (gn.iz + dz));
      if (j === undefined) continue;
      if (dx !== 0 && dz !== 0) {
        const a = map.get((gn.ix + dx) + ':' + gn.iz);
        const b = map.get(gn.ix + ':' + (gn.iz + dz));
        if (a === undefined || b === undefined) continue;
      }
      if (j <= gn.idx) continue;
      const nn = graph.nodes[j];
      if (!extEdgeClear(gn.x, gn.z, nn.x, nn.z, EXT_R)) continue;
      graphAddEdge(graph, gn.idx, j, Math.hypot(nn.x - gn.x, nn.z - gn.z), 'walk');
    }
  }
  const pruned = pruneGraphToLargest(graph);
  return { nodes: graph.nodes.length, usable: pruned.kept, pruned: pruned.removed, components: pruned.components, edges: graph.adj.reduce((a, l) => a + l.length, 0) / 2 };
}

function buildNavigation() {
  const r = buildRaptorNav();
  const e = buildExtNav();
  return { raptor: r, ext: e };
}

/* ---------------- 公共世界辅助 ---------------- */
function isInsideMain(x, z) {
  return x > -17.7 && x < 17.7 && z > -13.7 && z < 13.7;
}
function isInsideShed(x, z) {
  return x > 7.1 && x < 16.9 && z > 38.1 && z < 48.1;
}
function isExterior(x, z) {
  return !isInsideMain(x, z) && !isInsideShed(x, z);
}
