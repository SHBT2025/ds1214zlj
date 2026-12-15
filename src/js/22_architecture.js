/* =====================================================================
   22 建筑主体：主楼 / 屋顶 / 配电小楼（地面 + 地下室）
   ===================================================================== */

function addFloor(level, x0, x1, z0, z1, mat, opt = {}) {
  const topY = opt.topY !== undefined ? opt.topY : LEVELS[level].base;
  const th = opt.thickness !== undefined ? opt.thickness : 0.26;
  const w = x1 - x0, d = z1 - z0;
  addBox((x0 + x1) / 2, topY - th, (z0 + z1) / 2, w, th, d, mat, {
    uv: [w / (opt.uvScale || 2.8), d / (opt.uvScale || 2.8)], cast: false
  });
}
function addFloorOverlay(x0, x1, z0, z1, y, mat, uvScale = 2.6) {
  const w = x1 - x0, d = z1 - z0;
  const geo = new THREE.PlaneGeometry(w, d);
  scaleUV(geo, w / uvScale, d / uvScale);
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  m.receiveShadow = true;
  m.material.polygonOffset = true;
  scene.add(m);
  return m;
}
function addCeilingPlane(x0, x1, z0, z1, y, mat, uvScale = 2.4) {
  const w = x1 - x0, d = z1 - z0;
  const geo = new THREE.PlaneGeometry(w, d);
  scaleUV(geo, w / uvScale, d / uvScale);
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = Math.PI / 2;
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  scene.add(m);
  return m;
}

/* ================= 主楼：地面、楼板、屋顶板 ================= */
function buildMainSlabs() {
  // F1 大厅及后侧展厅
  addFloor('F1', -8.2, 8.2, -13.8, 13.8, MAT.floorTile);
  // F1 西侧房间
  addFloor('F1', -17.8, -8.0, 3, 13.8, MAT.floorKitchen);
  addFloor('F1', -17.8, -8.0, -4, 3, MAT.floorTile);
  addFloor('F1', -17.8, -8.0, -13.8, -4, MAT.floorTile);
  // F1 控制室
  addFloor('F1', 8, 17.8, 4, 13.8, MAT.floorTile);
  // F1 东侧楼梯厅（避开 F1→F2 的楼梯井）
  addFloor('F1', 8, 10, -2.5, 4, MAT.floorTile);
  addFloor('F1', 15.35, 17.8, -2.5, 4, MAT.floorTile);
  addFloor('F1', 10, 15.35, -2.5, 0.125, MAT.floorTile);
  addFloor('F1', 10, 15.35, 1.875, 4, MAT.floorTile);
  // F1→B1 楼梯所在的楼梯间只有顶部平台有地板
  addFloor('F1', 8, 17.8, -4.8, -2.5, MAT.floorTile);

  // F2 地板（中央挑空 x[-6,6], z[-4,11]）
  addFloor('F2', -17.8, -9, -13.8, 13.8, MAT.floorTile);
  addFloor('F2', 9, 17.8, 4, 13.8, MAT.floorTile);
  addFloor('F2', -9, -6, -4, 11, MAT.floorTile);
  addFloor('F2', 6, 9, -4, 11, MAT.floorTile);
  addFloor('F2', -9, 9, -13.8, -4, MAT.floorTile);
  addFloor('F2', -9, 9, 11, 13.8, MAT.floorTile);
  // F2 东侧平台（避开 F1→F2 楼梯井）
  addFloor('F2', 9, 10, -2.5, 4, MAT.floorTile);
  addFloor('F2', 15.35, 17.8, -2.5, 4, MAT.floorTile);
  addFloor('F2', 10, 15.35, -2.5, 0.125, MAT.floorTile);
  addFloor('F2', 10, 15.35, 1.875, 4, MAT.floorTile);
  // F2 屋顶楼梯间（避开 F2→屋顶 楼梯井）
  addFloor('F2', 9, 13.6, -13.8, -2.5, MAT.floorTile);
  addFloor('F2', 15.4, 17.8, -13.8, -2.5, MAT.floorTile);
  addFloor('F2', 13.6, 15.4, -13.8, -12.2, MAT.floorTile);
  addFloor('F2', 13.6, 15.4, -6.15, -2.5, MAT.floorTile);

  // 房间地面色差
  addFloorOverlay(-17.6, -9.1, 4.1, 13.6, 4.012, MAT.floorTile);
  addFloorOverlay(-17.6, -9.1, -13.4, 3.9, 4.012, MAT.floorLab);
  addFloorOverlay(9.1, 17.6, 4.1, 13.6, 4.012, MAT.floorKitchen);
  addFloorOverlay(-17.6, -8.1, 3.1, 13.6, 0.012, MAT.floorKitchen);

  // 屋顶板（避开屋顶楼梯井）
  const roofY = 8.0;
  addFloor('ROOF', -17.8, 13.6, -13.8, 13.8, MAT.floorConcrete, { topY: roofY, thickness: 0.27, uvScale: 2.4 });
  addFloor('ROOF', 15.4, 17.8, -13.8, 13.8, MAT.floorConcrete, { topY: roofY, thickness: 0.27, uvScale: 2.4 });
  addFloor('ROOF', 13.6, 15.4, -13.8, -12.2, MAT.floorConcrete, { topY: roofY, thickness: 0.27, uvScale: 2.4 });
  addFloor('ROOF', 13.6, 15.4, -6.15, 13.8, MAT.floorConcrete, { topY: roofY, thickness: 0.27, uvScale: 2.4 });
  // 配电小楼屋顶
  addFloor('F1', 6.8, 17.2, 37.8, 48.4, MAT.concrete, { topY: 3.25, thickness: 0.3, uvScale: 2.2 });
  // 屋顶女儿墙
  const parY = 8.0, parH = 1.05;
  buildWall({ level: 'ROOF', axis: 'x', at: 13.72, from: -17.72, to: 17.72, yBase: parY, height: parH, thick: 0.3, mat: MAT.concreteLight, tag: 'parapet', uvScale: 2 });
  buildWall({ level: 'ROOF', axis: 'x', at: -13.72, from: -17.72, to: 17.72, yBase: parY, height: parH, thick: 0.3, mat: MAT.concreteLight, tag: 'parapet', uvScale: 2 });
  buildWall({ level: 'ROOF', axis: 'z', at: -17.72, from: -13.72, to: 13.72, yBase: parY, height: parH, thick: 0.3, mat: MAT.concreteLight, tag: 'parapet', uvScale: 2 });
  buildWall({ level: 'ROOF', axis: 'z', at: 17.72, from: -13.72, to: 13.72, yBase: parY, height: parH, thick: 0.3, mat: MAT.concreteLight, tag: 'parapet', uvScale: 2 });
}

/* ================= 主楼：外墙（含窗与正门） ================= */
function buildMainFacades() {
  const W = 17.8, D = 13.8, TH = 0.4;
  // 一楼正面
  buildWall({
    level: 'F1', axis: 'x', at: D, from: -W, to: W, yBase: 0, height: 4, thick: TH, mat: MAT.wallHall, tag: 'facade', openings: [
      { a: -15.6, b: -13.2, sill: 1.0, top: 2.7, type: 'window', portal: true },
      { a: -12.2, b: -9.8, sill: 1.0, top: 2.7, type: 'window', portal: true },
      { a: -6.8, b: -3.2, sill: 1.0, top: 3.0, type: 'window', portal: true },
      { a: -2.0, b: 2.0, type: 'door', sill: 0, top: 2.6 },
      { a: 3.2, b: 6.8, sill: 1.0, top: 3.0, type: 'window', portal: true },
      { a: 10.1, b: 12.5, sill: 1.0, top: 2.7, type: 'window', portal: true },
      { a: 13.6, b: 16.0, sill: 1.0, top: 2.7, type: 'window', portal: true }
    ]
  });
  // 二楼正面（挑高大厅上方的三大窗）
  buildWall({
    level: 'F2', axis: 'x', at: D, from: -W, to: W, yBase: 4, height: 4, thick: TH, mat: MAT.wallF2, tag: 'facade', openings: [
      { a: -16.2, b: -13.8, sill: 1.0, top: 2.8, type: 'window', portal: true },
      { a: -12.8, b: -10.4, sill: 1.0, top: 2.8, type: 'window', portal: true },
      { a: -6.6, b: -3.3, sill: 0.85, top: 3.0, type: 'window', portal: true },
      { a: -2.3, b: 2.3, sill: 0.65, top: 3.35, type: 'window', portal: true, mullions: 2 },
      { a: 3.3, b: 6.6, sill: 0.85, top: 3.0, type: 'window', portal: true },
      { a: 10.2, b: 12.6, sill: 1.0, top: 2.8, type: 'window', portal: true },
      { a: 13.8, b: 16.2, sill: 1.0, top: 2.8, type: 'window', portal: true }
    ]
  });
  // 一楼背面
  buildWall({
    level: 'F1', axis: 'x', at: -D, from: -W, to: W, yBase: 0, height: 4, thick: TH, mat: MAT.wall, tag: 'facade', openings: [
      { a: -15.6, b: -13.2, sill: 1.0, top: 2.7, type: 'window', portal: true },
      { a: -12.0, b: -9.6, sill: 1.0, top: 2.7, type: 'window', portal: true },
      { a: -5.6, b: -2.8, sill: 1.0, top: 2.7, type: 'window', portal: true },
      { a: 2.8, b: 5.6, sill: 1.0, top: 2.7, type: 'window', portal: true },
      { a: 11.2, b: 13.8, sill: 2.2, top: 3.4, type: 'window', portal: false }
    ]
  });
  // 二楼背面
  buildWall({
    level: 'F2', axis: 'x', at: -D, from: -W, to: W, yBase: 4, height: 4, thick: TH, mat: MAT.wallF2, tag: 'facade', openings: [
      { a: -15.6, b: -13.2, sill: 1.0, top: 2.8, type: 'window', portal: true },
      { a: -12.0, b: -9.6, sill: 1.0, top: 2.8, type: 'window', portal: true },
      { a: -5.6, b: -2.8, sill: 1.0, top: 2.8, type: 'window', portal: true },
      { a: 2.8, b: 5.6, sill: 1.0, top: 2.8, type: 'window', portal: true },
      { a: 10.4, b: 12.6, sill: 1.4, top: 2.7, type: 'window', portal: true }
    ]
  });
  // 一楼西侧
  buildWall({
    level: 'F1', axis: 'z', at: -W, from: -D, to: D, yBase: 0, height: 4, thick: TH, mat: MAT.wall, tag: 'facade', openings: [
      { a: -11.8, b: -9.6, sill: 1.0, top: 2.7, type: 'window', portal: true },
      { a: -7.2, b: -5.0, sill: 1.0, top: 2.7, type: 'window', portal: true },
      { a: -2.3, b: -0.3, sill: 1.0, top: 2.7, type: 'window', portal: true },
      { a: 5.0, b: 7.2, sill: 1.0, top: 2.7, type: 'window', portal: true },
      { a: 9.0, b: 11.2, sill: 1.0, top: 2.7, type: 'window', portal: true }
    ]
  });
  // 二楼西侧
  buildWall({
    level: 'F2', axis: 'z', at: -W, from: -D, to: D, yBase: 4, height: 4, thick: TH, mat: MAT.wallF2, tag: 'facade', openings: [
      { a: -12.4, b: -10.2, sill: 1.0, top: 2.8, type: 'window', portal: true },
      { a: -6.5, b: -4.3, sill: 1.0, top: 2.8, type: 'window', portal: true },
      { a: -0.8, b: 1.4, sill: 1.0, top: 2.8, type: 'window', portal: true },
      { a: 5.2, b: 7.4, sill: 1.0, top: 2.8, type: 'window', portal: true },
      { a: 9.0, b: 11.2, sill: 1.0, top: 2.8, type: 'window', portal: true }
    ]
  });
  // 一楼东侧
  buildWall({
    level: 'F1', axis: 'z', at: W, from: -D, to: D, yBase: 0, height: 4, thick: TH, mat: MAT.wall, tag: 'facade', openings: [
      { a: -12.0, b: -10.4, sill: 2.2, top: 3.3, type: 'window', portal: false },
      { a: -7.8, b: -6.0, sill: 2.0, top: 3.2, type: 'window', portal: false },
      { a: 5.2, b: 7.4, sill: 1.0, top: 2.7, type: 'window', portal: true },
      { a: 9.2, b: 11.4, sill: 1.0, top: 2.7, type: 'window', portal: true }
    ]
  });
  // 二楼东侧
  buildWall({
    level: 'F2', axis: 'z', at: W, from: -D, to: D, yBase: 4, height: 4, thick: TH, mat: MAT.wallF2, tag: 'facade', openings: [
      { a: -11.4, b: -9.0, sill: 1.4, top: 2.7, type: 'window', portal: true },
      { a: -6.4, b: -4.2, sill: 1.6, top: 2.7, type: 'window', portal: true },
      { a: -1.0, b: 1.2, sill: 1.0, top: 2.8, type: 'window', portal: true },
      { a: 5.2, b: 7.4, sill: 1.0, top: 2.8, type: 'window', portal: true },
      { a: 9.2, b: 11.4, sill: 1.0, top: 2.8, type: 'window', portal: true }
    ]
  });

  // 楼层之间的檐口线脚、转角壁柱
  const band = (y, extra = 0.18, h = 0.3) => {
    addBox(0, y, D + 0.04, 36.3, h, 0.26 + extra, MAT.concreteLight, { cast: false });
    addBox(0, y, -D - 0.04, 36.3, h, 0.26 + extra, MAT.concreteLight, { cast: false });
    addBox(-W - 0.04, y, 0, 0.26 + extra, h, 28.4, MAT.concreteLight, { cast: false });
    addBox(W + 0.04, y, 0, 0.26 + extra, h, 28.4, MAT.concreteLight, { cast: false });
  };
  band(3.86, 0.18, 0.32);
  band(-0.02, 0.12, 0.35);
  // 屋顶檐口
  band(7.93, 0.24, 0.25);
  // 转角的石块壁柱
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addBox(sx * (W + 0.02), 0, sz * (D + 0.02), 0.7, 7.9, 0.7, MAT.concreteLight, { cast: false });
  }
  // 正面窗下石裙（避开入口）
  addBox(-11.7, 0, D + 0.06, 11.2, 0.62, 0.22, MAT.concrete, { cast: false });
  addBox(11.7, 0, D + 0.06, 11.2, 0.62, 0.22, MAT.concrete, { cast: false });
  addBox(0, 0, -D - 0.06, 33.4, 0.62, 0.22, MAT.concrete, { cast: false });
  addBox(-W - 0.06, 0, 0, 0.22, 0.62, 23.4, MAT.concrete, { cast: false });
  addBox(W + 0.06, 0, 0, 0.22, 0.62, 23.4, MAT.concrete, { cast: false });
}

/* ================= 主楼：室内隔墙 ================= */
function buildMainInteriorWalls() {
  const DH = 2.25;
  // F1 x=-8：大厅西墙（厨房 / 保安室 / 档案室）
  buildWall({
    level: 'F1', axis: 'z', at: -8, from: -13.6, to: 13.6, yBase: 0, height: 4, thick: 0.22, mat: MAT.wallHall, tag: 'wall', openings: [
      { a: -9.9, b: -8.1, type: 'door', sill: 0, top: DH },
      { a: -0.9, b: 0.9, type: 'door', sill: 0, top: DH },
      { a: 7.6, b: 9.4, type: 'door', sill: 0, top: DH }
    ]
  });
  // F1 x=8：大厅东墙（控制室 / 楼梯厅 / 地下室楼梯平台）
  buildWall({
    level: 'F1', axis: 'z', at: 8, from: -13.6, to: 13.6, yBase: 0, height: 4, thick: 0.22, mat: MAT.wallHall, tag: 'wall', openings: [
      { a: -4.2, b: -2.8, type: 'open', sill: 0, top: 2.8 },
      { a: -0.3, b: 2.1, type: 'open', sill: 0, top: 2.8 },
      { a: 8.1, b: 9.9, type: 'door', sill: 0, top: DH }
    ]
  });
  // F1 西侧房间之间的横墙
  buildWall({ level: 'F1', axis: 'x', at: 3, from: -17.8, to: -8, yBase: 0, height: 4, thick: 0.22, mat: MAT.wall, tag: 'wall', openings: [{ a: -14.4, b: -12.6, type: 'door', sill: 0, top: DH }] });
  buildWall({ level: 'F1', axis: 'x', at: -4, from: -17.8, to: -8, yBase: 0, height: 4, thick: 0.22, mat: MAT.wall, tag: 'wall', openings: [{ a: -14.4, b: -12.6, type: 'door', sill: 0, top: DH }] });
  // F1 控制室北墙、楼梯厅与地下室楼梯平台之间的横墙
  buildWall({ level: 'F1', axis: 'x', at: 4, from: 8, to: 17.8, yBase: 0, height: 4, thick: 0.22, mat: MAT.wallHall, tag: 'wall' });
  buildWall({ level: 'F1', axis: 'x', at: -2.5, from: 8, to: 17.8, yBase: 0, height: 4, thick: 0.22, mat: MAT.wallHall, tag: 'wall', openings: [{ a: 11.2, b: 13.8, type: 'open', sill: 0, top: 2.8 }] });

  // F2 x=-9：计算机房 / 实验室
  buildWall({
    level: 'F2', axis: 'z', at: -9, from: -13.6, to: 13.6, yBase: 4, height: 4, thick: 0.22, mat: MAT.wallF2, tag: 'wall', openings: [
      { a: -1.9, b: -0.1, type: 'door', sill: 0, top: DH },
      { a: 8.6, b: 10.4, type: 'door', sill: 0, top: DH }
    ]
  });
  buildWall({ level: 'F2', axis: 'x', at: 4, from: -17.8, to: -9, yBase: 4, height: 4, thick: 0.22, mat: MAT.wallF2, tag: 'wall', openings: [{ a: -14.4, b: -12.6, type: 'door', sill: 0, top: DH }] });
  // F2 x=9：走道与东侧房间
  buildWall({
    level: 'F2', axis: 'z', at: 9, from: -13.6, to: 13.6, yBase: 4, height: 4, thick: 0.22, mat: MAT.wallF2, tag: 'wall', openings: [
      { a: -8.9, b: -7.1, type: 'door', sill: 0, top: DH },
      { a: -2.5, b: 4.0, type: 'open', sill: 0, top: 4.0 },
      { a: 8.6, b: 10.4, type: 'door', sill: 0, top: DH }
    ]
  });
  buildWall({ level: 'F2', axis: 'x', at: 4, from: 9, to: 17.8, yBase: 4, height: 4, thick: 0.22, mat: MAT.wallF2, tag: 'wall' });
  buildWall({ level: 'F2', axis: 'x', at: -2.5, from: 9, to: 17.8, yBase: 4, height: 4, thick: 0.22, mat: MAT.wallF2, tag: 'wall' });
  // F2 东侧平台与走廊之间的短墙垛（保留 4.7m 宽入口）
  buildWall({ level: 'F2', axis: 'z', at: 9, from: -2.5, to: -1.6, yBase: 4, height: 4, thick: 0.22, mat: MAT.wallF2, tag: 'wall' });
  buildWall({ level: 'F2', axis: 'z', at: 9, from: 3.2, to: 4.0, yBase: 4, height: 4, thick: 0.22, mat: MAT.wallF2, tag: 'wall' });

  // 地下室（B1）
  buildWall({ level: 'B1', axis: 'x', at: -13.8, from: -17.8, to: 17.8, yBase: -4, height: 4, thick: 0.4, mat: MAT.wallBasement, tag: 'basementWall' });
  buildWall({ level: 'B1', axis: 'x', at: 13.8, from: -17.8, to: 17.8, yBase: -4, height: 4, thick: 0.4, mat: MAT.wallBasement, tag: 'basementWall' });
  buildWall({ level: 'B1', axis: 'z', at: -17.8, from: -13.8, to: 13.8, yBase: -4, height: 4, thick: 0.4, mat: MAT.wallBasement, tag: 'basementWall' });
  buildWall({ level: 'B1', axis: 'z', at: 17.8, from: -13.8, to: 13.8, yBase: -4, height: 4, thick: 0.4, mat: MAT.wallBasement, tag: 'basementWall' });
  buildWall({
    level: 'B1', axis: 'z', at: -6, from: -13.6, to: 13.6, yBase: -4, height: 4, thick: 0.22, mat: MAT.wallBasement, tag: 'wall', openings: [
      { a: -8.9, b: -7.1, type: 'door', sill: 0, top: DH },
      { a: 3.1, b: 4.9, type: 'door', sill: 0, top: DH }
    ]
  });
  // 电源室与泵房之间有一处低矮的通风管道（只能蹲下通过，见 buildVentShaft）
  buildWall({ level: 'B1', axis: 'x', at: -2, from: -17.8, to: -6, yBase: -4, height: 4, thick: 0.22, mat: MAT.wallBasement, tag: 'wall', openings: [{ a: -17.3, b: -15.9, type: 'open', sill: 0, top: 1.25 }] });
  buildWall({
    level: 'B1', axis: 'z', at: 8, from: -13.6, to: 13.6, yBase: -4, height: 4, thick: 0.22, mat: MAT.wallBasement, tag: 'wall', openings: [
      { a: -11.9, b: -10.1, type: 'door', sill: 0, top: DH },
      { a: 7.1, b: 8.9, type: 'door', sill: 0, top: DH }
    ]
  });
  buildWall({ level: 'B1', axis: 'x', at: -2.5, from: 8, to: 17.8, yBase: -4, height: 4, thick: 0.22, mat: MAT.wallBasement, tag: 'wall' });
}

/* ================= 地下室：电源室 ↔ 泵房的低矮通风管道（蹲下通过） ================= */
function buildVentShaft() {
  const y = -4.0, cx = -16.6;
  // 金属风道衬板与门槛
  addBox(cx, y + 1.25, -2.0, 1.52, 0.085, 0.68, MAT.metalRust, { cast: false });
  addBox(-17.33, y, -2.0, 0.075, 1.25, 0.52, MAT.metalDark, { cast: false });
  addBox(-15.87, y, -2.0, 0.075, 1.25, 0.52, MAT.metalDark, { cast: false });
  addBox(cx, y + 0.004, -2.0, 1.36, 0.022, 0.66, MAT.metal, { cast: false });
  // 被拆下后靠在泵房一侧墙边的百叶格栅
  const gr = new THREE.Group();
  gr.add(addBoxMeshOnly(1.3, 0.08, 0.065, MAT.metalDark, 0, 0.62, 0));
  gr.add(addBoxMeshOnly(1.3, 0.08, 0.065, MAT.metalDark, 0, 0.07, 0));
  gr.add(addBoxMeshOnly(0.08, 0.68, 0.065, MAT.metalDark, -0.61, 0.34, 0));
  gr.add(addBoxMeshOnly(0.08, 0.68, 0.065, MAT.metalDark, 0.61, 0.34, 0));
  for (let i = 1; i < 6; i++) gr.add(addBoxMeshOnly(0.045, 0.045, 0.045, MAT.metal, -0.5 + i * 0.2, 0.34, 0));
  gr.position.set(-15.22, y + 0.17, -1.72);
  gr.rotation.set(-0.12, 0.32, 0.4);
  scene.add(gr);
  // 迅猛龙不能钻通风管：视觉上不挡视线，但导航会被这枚碰撞体截断
  addCollider('B1', -17.3, -15.9, -2.15, -1.85, { tag: 'vent', blocksSight: false, nav: true });
  // 两侧的指示牌
  const vtex = signTexture('通风管道', 'VENTILATION DUCT · 蹲下通过', { w: 640, h: 180, bg: '#16221f', fg: '#b7e2cf', subFg: '#82a79a', borderColor: 'rgba(183,226,207,0.35)' });
  addSignPlane(vtex, cx, y + 1.73, -1.879, 1.28, 0.36, 0, 0);
  addSignPlane(vtex, cx, y + 1.73, -2.121, 1.28, 0.36, 0, Math.PI);
  // 管道口内侧的微弱冷光，引导玩家发现这条捷径
  addIndicator(-17.16, y + 1.12, -2.0, 0x84c7d4, 0.02, 0.03, 0.06, 0.48);
  addIndicator(-16.04, y + 1.12, -2.0, 0x84c7d4, 0.02, 0.03, 0.06, 0.48);
}

/* ================= 主楼：楼板孔洞 / 平台 / 井道护栏碰撞 ================= */
function buildMainHolesAndRails() {
  // ---- F1→B1 楼梯井 ----
  addCollider('F1', 8, 11.55, -9.95, -4.8, { tag: 'stairwell', blocksSight: false });
  addCollider('F1', 13.45, 17.8, -9.95, -4.8, { tag: 'stairwell', blocksSight: false });
  addCollider('F1', 11.5, 13.5, -10.25, -9.8, { tag: 'stairwell', blocksSight: false });
  // 平台边缘的玻璃栏杆
  addRailing('F1', 8.2, -4.76, 11.5, -4.76, { yBase: 0, glass: true, height: 1.05, collide: false });
  addRailing('F1', 13.5, -4.76, 17.65, -4.76, { yBase: 0, glass: true, height: 1.05, collide: false });
  // 井道两侧的细栏杆
  addRailing('F1', 11.5, -9.92, 11.5, -4.8, { yBase: 0, glass: true, height: 1.05, collide: false });
  addRailing('F1', 13.5, -9.92, 13.5, -4.8, { yBase: 0, glass: true, height: 1.05, collide: false });

  // ---- F1→F2 楼梯井：F1 侧阻挡 + F2 侧栏杆 ----
  addCollider('F1', 9.0, 10.0, -0.06, 0.125, { tag: 'stairwell', blocksSight: false });
  addCollider('F1', 10.0, 15.6, -0.06, 0.125, { tag: 'stairwell', blocksSight: false });
  addCollider('F1', 9.0, 15.6, 1.875, 2.06, { tag: 'stairwell', blocksSight: false });
  addCollider('F1', 15.35, 15.6, 0.0, 2.0, { tag: 'stairwell', blocksSight: false });
  addRailing('F1', 10.0, 0.08, 15.35, 0.08, { yBase: 0, glass: true, height: 1.0, collide: false });
  addRailing('F1', 10.0, 1.92, 15.35, 1.92, { yBase: 0, glass: true, height: 1.0, collide: false });
  addRailing('F1', 15.35, 0.0, 15.35, 2.0, { yBase: 0, glass: true, height: 1.0, collide: false });

  addRailing('F2', 9.95, 0.08, 15.35, 0.08, { yBase: 4, glass: true, height: 1.02 });
  addRailing('F2', 9.95, 1.92, 15.35, 1.92, { yBase: 4, glass: true, height: 1.02 });
  addCollider('F2', 9.8, 10.0, 0.0, 2.0, { tag: 'stairwell', blocksSight: false });
  addRailing('F2', 9.9, 0.0, 9.9, 2.0, { yBase: 4, glass: true, height: 1.02, collide: false });

  // ---- F2→屋顶 楼梯井 ----
  addRailing('F2', 13.52, -12.2, 13.52, -6.15, { yBase: 4, glass: true, height: 1.02 });
  addRailing('F2', 15.48, -12.2, 15.48, -6.15, { yBase: 4, glass: true, height: 1.02 });
  addRailing('F2', 13.6, -6.06, 15.4, -6.06, { yBase: 4, glass: true, height: 1.02 });
  // 楼梯井南端（z=-12.2）保持敞开：从楼梯间西门进来后，需要沿两侧通道绕到南端平台再上楼

  // ---- F2 中央挑空栏杆 ----
  addRailing('F2', -6, -4, -6, 11, { yBase: 4, glass: true, height: 1.08 });
  addRailing('F2', 6, -4, 6, 11, { yBase: 4, glass: true, height: 1.08 });
  addRailing('F2', -6, -4, 6, -4, { yBase: 4, glass: true, height: 1.08 });
  addRailing('F2', -6, 11, 6, 11, { yBase: 4, glass: true, height: 1.08 });
}

/* ================= 主楼：门、楼梯 ================= */
function buildMainDoorsAndStairs() {
  // 正门（双扇，向大厅内开）
  buildDoor({ id: 'main', label: '大厅正门', level: 'F1', axis: 'x', at: 13.8, from: -2, to: 2, height: 2.54, thick: 0.34, double: true, swing: 1, mat: MAT.doorWood, kind: 'main' });
  // 一楼门
  buildDoor({ id: 'kitchen', label: '厨房门', level: 'F1', axis: 'z', at: -8, from: 7.6, to: 9.4, hinge: 'low', swing: -1, mat: MAT.doorWood });
  buildDoor({ id: 'security', label: '保安室门', level: 'F1', axis: 'z', at: -8, from: -0.9, to: 0.9, hinge: 'low', swing: -1, mat: MAT.doorWood });
  buildDoor({ id: 'archive', label: '档案室门', level: 'F1', axis: 'z', at: -8, from: -9.9, to: -8.1, hinge: 'low', swing: -1, mat: MAT.doorWood });
  buildDoor({ id: 'control', label: '控制室门', level: 'F1', axis: 'z', at: 8, from: 8.1, to: 9.9, hinge: 'low', swing: 1, mat: MAT.doorWood });
  buildDoor({ id: 'kitchen_security', label: '厨房—保安室门', level: 'F1', axis: 'x', at: 3, from: -14.4, to: -12.6, hinge: 'low', swing: 1, mat: MAT.doorWood });
  buildDoor({ id: 'security_archive', label: '保安室—档案室门', level: 'F1', axis: 'x', at: -4, from: -14.4, to: -12.6, hinge: 'low', swing: 1, mat: MAT.doorWood });
  // 二楼门
  buildDoor({ id: 'computer', label: '计算机房门', level: 'F2', axis: 'z', at: -9, from: 8.6, to: 10.4, hinge: 'low', swing: -1, mat: MAT.doorWood });
  buildDoor({ id: 'lab', label: '实验室门', level: 'F2', axis: 'z', at: -9, from: -1.9, to: -0.1, hinge: 'low', swing: -1, mat: MAT.doorMetal });
  buildDoor({ id: 'lab_computer', label: '实验室—计算机房门', level: 'F2', axis: 'x', at: 4, from: -14.4, to: -12.6, hinge: 'low', swing: 1, mat: MAT.doorWood });
  buildDoor({ id: 'meeting', label: '会议室门', level: 'F2', axis: 'z', at: 9, from: 8.6, to: 10.4, hinge: 'low', swing: 1, mat: MAT.doorWood });
  const roofDoor = buildDoor({ id: 'roof_access', label: '屋顶楼梯间门', level: 'F2', axis: 'z', at: 9, from: -8.9, to: -7.1, hinge: 'low', swing: 1, mat: MAT.doorLocked, locked: 'power' });
  // 屋顶出口门（楼梯间小屋通向停机坪）
  buildDoor({ id: 'bulkhead', label: '屋顶出口门', level: 'ROOF', axis: 'x', at: -5.2, from: 13.8, to: 15.2, hinge: 'low', swing: -1, mat: MAT.doorMetal, thick: 0.25 });
  // 地下室门
  buildDoor({ id: 'power_room', label: '电源室门', level: 'B1', axis: 'z', at: -6, from: -8.9, to: -7.1, hinge: 'low', swing: -1, mat: MAT.doorMetal });
  buildDoor({ id: 'pump_room', label: '泵房门', level: 'B1', axis: 'z', at: -6, from: 3.1, to: 4.9, hinge: 'low', swing: -1, mat: MAT.doorMetal });
  buildDoor({ id: 'storage', label: '储藏间门', level: 'B1', axis: 'z', at: 8, from: 7.1, to: 8.9, hinge: 'low', swing: 1, mat: MAT.doorMetal });
  buildDoor({ id: 'b1_landing', label: '地下室楼梯门', level: 'B1', axis: 'z', at: 8, from: -11.9, to: -10.1, hinge: 'low', swing: 1, mat: MAT.doorMetal });

  // 楼梯
  createStairs({ id: 'f1b1', label: '地下室楼梯', topLevel: 'F1', bottomLevel: 'B1', top: { x: 12.5, z: -4.8 }, bottom: { x: 12.5, z: -9.8 }, width: 1.75, stepMat: MAT.concrete });
  createStairs({ id: 'f1f2', label: '二楼楼梯', topLevel: 'F2', bottomLevel: 'F1', top: { x: 15.35, z: 1.0 }, bottom: { x: 10.0, z: 1.0 }, width: 1.75, stepMat: MAT.floorTile });
  createStairs({ id: 'f2roof', label: '屋顶楼梯', topLevel: 'ROOF', bottomLevel: 'F2', top: { x: 14.5, z: -6.15 }, bottom: { x: 14.5, z: -12.2 }, width: 1.75, stepMat: MAT.concrete });
  // 屋顶楼梯间小屋
  const y = 8;
  buildWall({ level: 'ROOF', axis: 'z', at: 12.1, from: -13.6, to: -5.2, yBase: y, height: 3.4, thick: 0.24, mat: MAT.concreteLight, tag: 'bulkhead' });
  buildWall({ level: 'ROOF', axis: 'z', at: 17.55, from: -13.6, to: -5.2, yBase: y, height: 3.4, thick: 0.24, mat: MAT.concreteLight, tag: 'bulkhead' });
  buildWall({ level: 'ROOF', axis: 'x', at: -13.6, from: 12.1, to: 17.55, yBase: y, height: 3.4, thick: 0.24, mat: MAT.concreteLight, tag: 'bulkhead' });
  buildWall({ level: 'ROOF', axis: 'x', at: -5.2, from: 12.1, to: 17.55, yBase: y, height: 3.4, thick: 0.24, mat: MAT.concreteLight, tag: 'bulkhead', openings: [{ a: 13.8, b: 15.2, type: 'door', sill: 0, top: 2.25 }] });
  addBox(14.82, y + 3.4, -9.4, 5.9, 0.26, 8.7, MAT.concrete, { cast: false });
  // 楼梯间小屋内部：阻止玩家进入楼梯井两侧的“虚空”
  addCollider('ROOF', 11.9, 13.6, -13.7, -5.2, { tag: 'bulkheadInner', blocksSight: false });
  addCollider('ROOF', 15.4, 17.7, -13.7, -5.2, { tag: 'bulkheadInner', blocksSight: false });
  addCollider('ROOF', 13.6, 15.4, -13.7, -12.2, { tag: 'bulkheadInner', blocksSight: false });
}

/* ================= 屋顶出口 / 女儿墙后面的空腔遮挡、楼梯间小屋门厅 ================= */
function buildRoofLandingWalls() {
  // 门厅两侧的短护墙（防止从楼梯顶走偏）
  addBox(13.52, 8, -5.75, 0.12, 1.0, 0.9, MAT.concreteLight, { cast: false });
  addBox(15.48, 8, -5.75, 0.12, 1.0, 0.9, MAT.concreteLight, { cast: false });
  addCollider('ROOF', 13.42, 13.62, -6.2, -5.2, { tag: 'bulkheadInner', blocksSight: false, nav: true });
  addCollider('ROOF', 15.38, 15.58, -6.2, -5.2, { tag: 'bulkheadInner', blocksSight: false, nav: true });
}

/* ================= 配电小楼（庭院外） ================= */
function buildShed() {
  // 尺寸：x[7.2,16.8] 外墙以内，z[38.2,48.0]
  // ---- 地面层外墙（F1 高度 3.2） ----
  buildWall({
    level: 'F1', axis: 'x', at: 38.2, from: 7.2, to: 16.8, yBase: 0, height: 3.2, thick: 0.4, mat: MAT.concreteLight, tag: 'shedWall', openings: [
      { a: 11.15, b: 12.85, type: 'door', sill: 0, top: 2.25 },
      { a: 13.6, b: 15.2, sill: 1.15, top: 2.2, type: 'window', portal: true }
    ]
  });
  buildWall({ level: 'F1', axis: 'x', at: 48.0, from: 7.2, to: 16.8, yBase: 0, height: 3.2, thick: 0.4, mat: MAT.concreteLight, tag: 'shedWall' });
  buildWall({ level: 'F1', axis: 'z', at: 7.2, from: 38.2, to: 48.0, yBase: 0, height: 3.2, thick: 0.4, mat: MAT.concreteLight, tag: 'shedWall' });
  buildWall({ level: 'F1', axis: 'z', at: 16.8, from: 38.2, to: 48.0, yBase: 0, height: 3.2, thick: 0.4, mat: MAT.concreteLight, tag: 'shedWall' });
  // 门厅与楼梯间隔墙
  buildWall({ level: 'F1', axis: 'x', at: 42.2, from: 7.2, to: 16.8, yBase: 0, height: 3.2, thick: 0.22, mat: MAT.concreteLight, tag: 'shedWall', openings: [{ a: 13.7, b: 16.1, type: 'open', sill: 0, top: 2.8 }] });
  // 地面层地板（门厅 + 东侧平台）
  addFloor('F1', 7.0, 17.0, 38.0, 42.2, MAT.floorShed);
  addFloor('F1', 13.45, 17.0, 42.2, 48.2, MAT.floorShed);
  // 地面层楼梯井周边阻挡（没有地板的地方不能让玩家走过去）
  addCollider('F1', 7.4, 13.45, 42.4, 44.1, { tag: 'stairwell', blocksSight: false });
  addCollider('F1', 7.4, 13.45, 45.9, 47.8, { tag: 'stairwell', blocksSight: false });
  addCollider('F1', 7.4, 9.2, 44.1, 45.9, { tag: 'stairwell', blocksSight: false });
  addRailing('F1', 13.45, 42.4, 13.45, 44.05, { yBase: 0, glass: true, height: 1.0, collide: false });
  addRailing('F1', 13.45, 45.95, 13.45, 47.7, { yBase: 0, glass: true, height: 1.0, collide: false });
  addRailing('F1', 9.2, 44.1, 13.45, 44.1, { yBase: 0, glass: true, height: 1.0, collide: false });
  addRailing('F1', 9.2, 45.9, 13.45, 45.9, { yBase: 0, glass: true, height: 1.0, collide: false });

  // ---- 地下室（SHED_B，y=-3.2） ----
  buildWall({ level: 'SHED_B', axis: 'x', at: 38.2, from: 7.2, to: 16.8, yBase: -3.4, height: 3.4, thick: 0.4, mat: MAT.concrete, tag: 'shedWall' });
  buildWall({ level: 'SHED_B', axis: 'x', at: 48.0, from: 7.2, to: 16.8, yBase: -3.4, height: 3.4, thick: 0.4, mat: MAT.concrete, tag: 'shedWall' });
  buildWall({ level: 'SHED_B', axis: 'z', at: 7.2, from: 38.2, to: 48.0, yBase: -3.4, height: 3.4, thick: 0.4, mat: MAT.concrete, tag: 'shedWall' });
  buildWall({ level: 'SHED_B', axis: 'z', at: 16.8, from: 38.2, to: 48.0, yBase: -3.4, height: 3.4, thick: 0.4, mat: MAT.concrete, tag: 'shedWall' });
  // 地下室隔墙：楼梯平台（西侧）与配电室（门厅下方）之间留门洞
  buildWall({ level: 'SHED_B', axis: 'x', at: 42.2, from: 7.2, to: 16.8, yBase: -3.2, height: 3.2, thick: 0.22, mat: MAT.concrete, tag: 'wall', openings: [{ a: 7.45, b: 9.15, type: 'open', sill: 0, top: 2.45 }] });
  addFloor('SHED_B', 7.0, 17.0, 38.0, 48.2, MAT.floorConcrete);
  // 天花板（遮住 F1 楼梯井洞）
  addCeilingPlane(7.4, 16.6, 38.4, 42.2, -0.262, MAT.ceilingConcrete, 2.2);
  addCeilingPlane(7.4, 9.2, 42.2, 47.8, -0.262, MAT.ceilingConcrete, 2.2);
  // 地下室里的管道/梁
  addBox(12.0, -0.5, 40.3, 8.4, 0.22, 0.24, MAT.metalRust, { cast: false });
  addBox(8.5, -0.5, 45.0, 0.24, 0.22, 5.2, MAT.metalRust, { cast: false });
}

function buildShedDoorsAndStairs() {
  buildDoor({ id: 'shed_door', label: '配电小楼门', level: 'F1', axis: 'x', at: 38.2, from: 11.15, to: 12.85, height: 2.2, thick: 0.34, hinge: 'low', swing: -1, mat: MAT.doorMetal });
  createStairs({ id: 'shedStairs', label: '配电小楼楼梯', topLevel: 'F1', bottomLevel: 'SHED_B', top: { x: 13.45, z: 45.0 }, bottom: { x: 9.2, z: 45.0 }, width: 1.75, stepMat: MAT.concreteLight });
}

/* ================= 主楼与院子的地面/墙体后的“空房间”封口 ================= */
function buildCeilings() {
  // 主楼一楼房间的吊顶（位于二楼楼板下方）
  addCeilingPlane(-17.6, -8.1, 3.1, 13.6, 3.73, MAT.ceiling);
  addCeilingPlane(-17.6, -8.1, -4.0, 2.9, 3.73, MAT.ceiling);
  addCeilingPlane(-17.6, -8.1, -13.6, -4.1, 3.73, MAT.ceiling);
  addCeilingPlane(8.1, 17.6, 4.1, 13.6, 3.73, MAT.ceiling);
  addCeilingPlane(-8.1, 8.1, -13.6, -4.0, 3.73, MAT.ceiling);
  // 二楼房间与走廊的吊顶（位于屋顶板下方）
  addCeilingPlane(-17.6, -9.1, 4.1, 13.6, 7.72, MAT.ceiling);
  addCeilingPlane(-17.6, -9.1, -13.6, 3.9, 7.72, MAT.ceiling);
  addCeilingPlane(9.1, 17.6, 4.1, 13.6, 7.72, MAT.ceiling);
  addCeilingPlane(9.1, 17.6, -2.4, 3.9, 7.72, MAT.ceiling);
  // 屋顶楼梯间：吊顶必须避开楼梯井，否则会挡住通往屋顶的楼梯
  addCeilingPlane(9.1, 13.6, -13.6, -2.6, 7.72, MAT.ceilingConcrete);
  addCeilingPlane(15.4, 17.6, -13.6, -2.6, 7.72, MAT.ceilingConcrete);
  addCeilingPlane(13.6, 15.4, -6.15, -2.6, 7.72, MAT.ceilingConcrete);
  addCeilingPlane(13.6, 15.4, -13.6, -12.2, 7.72, MAT.ceilingConcrete);
  addCeilingPlane(-6.1, 6.1, -13.6, -4.1, 7.72, MAT.ceiling);
  addCeilingPlane(-9.0, -6.1, -4.0, 10.9, 7.72, MAT.ceiling);
  addCeilingPlane(6.1, 9.0, -4.0, 10.9, 7.72, MAT.ceiling);
  addCeilingPlane(-6.1, 6.1, 11.1, 13.6, 7.72, MAT.ceiling);
  // 地下室吊顶（位于一楼楼板下方）
  addCeilingPlane(-17.6, -6.1, -13.6, -2.1, -0.265, MAT.ceilingConcrete);
  addCeilingPlane(-17.6, -6.1, -1.9, 13.6, -0.265, MAT.ceilingConcrete);
  addCeilingPlane(-6.1, 8.1, -13.6, 13.6, -0.265, MAT.ceilingConcrete);
  addCeilingPlane(8.1, 17.6, -2.4, 13.6, -0.265, MAT.ceilingConcrete);
  addCeilingPlane(8.1, 17.6, -13.6, -10.0, -0.265, MAT.ceilingConcrete);
}
