/* =====================================================================
   29 灯光配置、标牌与楼层示意牌
   ===================================================================== */
function buildLightingFixtures() {
  // ---- 主楼真实点光源 ----
  addFixture({ id: 'hallFront', level: 'F1', x: 0, y: 6.5, z: 6.2, shape: 'panel', size: 1.0, emergencyColor: 0x97b2dd, emergencyIntensity: 9, powerColor: 0xdde7f4, powerIntensity: 56, distance: 30, emergencyOn: true, flicker: 0.12, phase: 1.2 });
  addFixture({ id: 'hallGallery', level: 'F1', x: 0, y: 3.35, z: -8.5, shape: 'tube', len: 1.7, emergencyColor: 0x97b2dd, emergencyIntensity: 0, powerColor: 0xdde7f4, powerIntensity: 19, distance: 13, emergencyOn: false, flicker: 0.2, phase: 4.1 });
  addFixture({ id: 'kitchen', level: 'F1', x: -12.3, y: 3.28, z: 8.2, shape: 'tube', len: 1.5, emergencyColor: 0x9db9df, emergencyIntensity: 0, powerColor: 0xe3e7dc, powerIntensity: 16, distance: 9, emergencyOn: false, flicker: 0.85, phase: 2.2 });
  addFixture({ id: 'control', level: 'F1', x: 12.7, y: 3.3, z: 8.9, shape: 'tube', len: 1.35, emergencyColor: 0x97b2dd, emergencyIntensity: 4, powerColor: 0xdce8f2, powerIntensity: 18, distance: 9, emergencyOn: true, flicker: 0.22, phase: 5.3 });
  addFixture({ id: 'security', level: 'F1', x: -13.1, y: 3.3, z: 0.0, shape: 'panel', size: 0.66, emergencyColor: 0x97b2dd, emergencyIntensity: 3, powerColor: 0xdbe4eb, powerIntensity: 12, distance: 8, emergencyOn: true, flicker: 0.36, phase: 3.7 });
  addFixture({ id: 'b1Corridor', level: 'B1', x: 0.8, y: -0.9, z: 4.0, shape: 'tube', len: 1.5, emergencyColor: 0xff7b66, emergencyIntensity: 6, powerColor: 0xd6e0ea, powerIntensity: 12, distance: 12, emergencyOn: true, flicker: 0.78, phase: 0.4 });
  addFixture({ id: 'b1Power', level: 'B1', x: -12.0, y: -0.9, z: -7.6, shape: 'tube', len: 1.5, emergencyColor: 0xff7b66, emergencyIntensity: 0, powerColor: 0xd6e0ea, powerIntensity: 11, distance: 9, emergencyOn: false, flicker: 0.55, phase: 2.8 });
  addFixture({ id: 'f2Corridor', level: 'F2', x: 0, y: 7.2, z: 4.0, shape: 'panel', size: 0.88, emergencyColor: 0x97b2dd, emergencyIntensity: 5, powerColor: 0xdce7f2, powerIntensity: 17, distance: 14, emergencyOn: true, flicker: 0.1, phase: 4.6 });
  addFixture({ id: 'computer', level: 'F2', x: -13.0, y: 7.2, z: 9.0, shape: 'tube', len: 1.5, emergencyColor: 0x97b2dd, emergencyIntensity: 2.6, powerColor: 0xd7e6ee, powerIntensity: 14, distance: 9, emergencyOn: true, flicker: 0.34, phase: 1.9 });
  addFixture({ id: 'lab', level: 'F2', x: -13.0, y: 7.2, z: -5.2, shape: 'tube', len: 1.45, emergencyColor: 0x8fd8b4, emergencyIntensity: 3, powerColor: 0xbfe3d2, powerIntensity: 13, distance: 9, emergencyOn: true, flicker: 0.64, phase: 3.2 });
  addFixture({ id: 'shedLamp', level: 'F1', x: 12.0, y: 2.68, z: 40.3, shape: 'bulb', size: 0.17, emergencyColor: 0xffb35c, emergencyIntensity: 8, powerColor: 0xffd7a0, powerIntensity: 12, distance: 9, emergencyOn: true, flicker: 0.12, phase: 0.9 });
  addFixture({ id: 'porchLamp', level: 'F1', x: 0, y: 3.52, z: 15.0, shape: 'bulb', size: 0.16, emergencyColor: 0xffc07a, emergencyIntensity: 11, powerColor: 0xffd9a6, powerIntensity: 16, distance: 11, emergencyOn: true, flicker: 0.06, phase: 2.4 });

  // ---- 只发光、不产生真实点光源的灯具（保持氛围并控制光源数量） ----
  addFixture({ id: 'archiveLamp', level: 'F1', x: -13.0, y: 3.32, z: -8.7, shape: 'tube', len: 1.2, actual: false, emergencyIntensity: 0, powerIntensity: 15, emergencyOn: false, flicker: 0.25, emergencyColor: 0x97b2dd, powerColor: 0xdde7f4 });
  addFixture({ id: 'meetingLamp', level: 'F2', x: 13.2, y: 7.25, z: 9.0, shape: 'tube', len: 1.35, actual: false, emergencyIntensity: 0, powerIntensity: 15, emergencyOn: false, flicker: 0.18, emergencyColor: 0x97b2dd, powerColor: 0xdde7f4 });
  addFixture({ id: 'roofStairLamp', level: 'F2', x: 14.5, y: 7.25, z: -9.2, shape: 'tube', len: 1.2, actual: false, emergencyIntensity: 2, powerIntensity: 14, emergencyOn: true, flicker: 0.6, emergencyColor: 0xff846e, powerColor: 0xdbe6f0 });
  addFixture({ id: 'f1BackStairs', level: 'F1', x: 12.5, y: 3.38, z: -3.65, shape: 'bulb', size: 0.15, actual: false, emergencyIntensity: 2, powerIntensity: 12, emergencyOn: true, flicker: 0.4, emergencyColor: 0xff846e, powerColor: 0xdbe6f0 });
  addFixture({ id: 'b1Landing', level: 'B1', x: 12.5, y: -0.85, z: -11.4, shape: 'tube', len: 1.2, actual: false, emergencyIntensity: 2, powerIntensity: 11, emergencyOn: true, flicker: 0.45, emergencyColor: 0xff846e, powerColor: 0xd9e2ec });
  addFixture({ id: 'b1Pump', level: 'B1', x: -12.0, y: -0.85, z: 5.0, shape: 'tube', len: 1.3, actual: false, emergencyIntensity: 0, powerIntensity: 11, emergencyOn: false, flicker: 0.58, emergencyColor: 0xff846e, powerColor: 0xd9e2ec });
  addFixture({ id: 'b1Storage', level: 'B1', x: 12.8, y: -0.85, z: 7.0, shape: 'tube', len: 1.3, actual: false, emergencyIntensity: 0, powerIntensity: 11, emergencyOn: false, flicker: 0.22, emergencyColor: 0xff846e, powerColor: 0xd9e2ec });
  addFixture({ id: 'roofBulkhead', level: 'ROOF', x: 14.5, y: 10.15, z: -5.75, shape: 'bulb', size: 0.16, actual: false, emergencyIntensity: 8, powerIntensity: 14, emergencyOn: true, flicker: 0.15, emergencyColor: 0xffb45e, powerColor: 0xffdca8 });
  addFixture({ id: 'shedB', level: 'SHED_B', x: 12.0, y: -0.55, z: 40.6, shape: 'bulb', size: 0.16, actual: false, emergencyIntensity: 6, powerIntensity: 12, emergencyOn: true, flicker: 0.06, emergencyColor: 0xffb45e, powerColor: 0xffe2ba });
  // 二楼平台应急灯
  addFixture({ id: 'f2Landing', level: 'F2', x: 12.4, y: 7.2, z: 1.5, shape: 'bulb', size: 0.14, actual: false, emergencyIntensity: 2, powerIntensity: 10, emergencyOn: true, flicker: 0.3, emergencyColor: 0xff846e, powerColor: 0xd9e2ec });
  addFixture({ id: 'greenhouse', level: 'F1', x: 13.2, y: 3.0, z: 5.4, shape: 'panel', size: 0.6, actual: false, emergencyIntensity: 0, powerIntensity: 0.4, emergencyOn: false, flicker: 0, emergencyColor: 0x7f9, powerColor: 0x7fd8a6 });
}

/* ---------------- 一楼平面索引图（场景内线索，不是 HUD 导航） ---------------- */
function makeDirectoryTexture() {
  const tex = canvasTex(768, 1024, (ctx, w, h) => {
    const rnd = mulberry32(2701);
    ctx.fillStyle = '#162022'; ctx.fillRect(0, 0, w, h);
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(255,255,255,0.04)'); grad.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(230,215,177,0.35)'; ctx.lineWidth = 5; ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.fillStyle = '#e7d5a6'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold 44px "Microsoft YaHei",sans-serif'; ctx.fillText('游客中心 · 1F 平面索引', 48, 78);
    ctx.fillStyle = '#7f9590'; ctx.font = '20px Consolas,monospace'; ctx.fillText('VISITOR CENTER · GROUND FLOOR DIRECTORY', 48, 110);
    ctx.fillStyle = 'rgba(210,220,210,0.25)'; ctx.fillRect(48, 128, w - 96, 2);
    // 坐标映射（z 越大越靠图纸下方）
    const X = x => 64 + (x + 17.8) / 35.6 * 640;
    const Z = z => 176 + (z + 13.8) / 27.6 * 640;
    const rect = (x0, x1, z0, z1, fill, stroke, label, sub, fs) => {
      ctx.fillStyle = fill; ctx.fillRect(X(x0), Z(z0), X(x1) - X(x0), Z(z1) - Z(z0));
      ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.strokeRect(X(x0), Z(z0), X(x1) - X(x0), Z(z1) - Z(z0));
      ctx.textAlign = 'center';
      ctx.fillStyle = '#dde0d2'; ctx.font = `bold ${fs || 24}px "Microsoft YaHei",sans-serif`;
      ctx.fillText(label, (X(x0) + X(x1)) / 2, (Z(z0) + Z(z1)) / 2);
      if (sub) { ctx.fillStyle = '#879a96'; ctx.font = '15px Consolas,monospace'; ctx.fillText(sub, (X(x0) + X(x1)) / 2, (Z(z0) + Z(z1)) / 2 + 23); }
    };
    const hallFill = 'rgba(122,147,143,0.2)', roomFill = 'rgba(62,78,80,0.55)', roomStroke = 'rgba(166,185,178,0.55)';
    rect(-8, 8, -13.6, 13.6, hallFill, 'rgba(231,213,166,0.7)', '大厅 / 展厅', 'GREAT HALL', 30);
    rect(-17.6, -8, 3, 13.6, roomFill, roomStroke, '厨房', 'KITCHEN');
    rect(-17.6, -8, -4, 3, roomFill, roomStroke, '保安室', 'SECURITY');
    rect(-17.6, -8, -13.6, -4, roomFill, roomStroke, '档案室', 'ARCHIVE');
    rect(8, 17.6, 4, 13.6, roomFill, roomStroke, '控制室', 'CONTROL');
    rect(8, 17.6, -2.5, 4, roomFill, roomStroke, '楼梯厅', 'STAIRS');
    rect(8, 17.6, -13.6, -2.5, roomFill, roomStroke, '地下室楼梯', 'BASEMENT');
    // 门洞（小缺口标记）
    const gap = (x, z, horizontal) => {
      ctx.fillStyle = '#e7d5a6';
      if (horizontal) ctx.fillRect(X(x) - 16, Z(z) - 5, 32, 10);
      else ctx.fillRect(X(x) - 5, Z(z) - 16, 10, 32);
    };
    gap(0, 13.6, true); gap(-8, 8.5, false); gap(-8, 0, false); gap(-8, -9, false); gap(8, 9, false); gap(8, 0.9, false); gap(8, -3.5, false);
    // 正门与当前位置
    ctx.fillStyle = '#e7d5a6'; ctx.font = 'bold 20px "Microsoft YaHei",sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('▲ 正门 / MAIN ENTRANCE', w / 2, Z(13.6) + 30);
    ctx.fillStyle = '#ff8c6c';
    const px = X(0), pz = Z(9.2);
    ctx.beginPath(); ctx.arc(px, pz, 11, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffd6c7'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px, pz, 18, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ffd6c7'; ctx.font = 'bold 19px "Microsoft YaHei",sans-serif'; ctx.fillText('您在此处', px + 96, pz - 2);
    ctx.strokeStyle = '#ffd6c7'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px + 14, pz - 4); ctx.lineTo(px + 44, pz - 4); ctx.stroke();
    // 图例
    ctx.fillStyle = 'rgba(210,220,210,0.2)'; ctx.fillRect(48, h - 84, w - 96, 2);
    ctx.fillStyle = '#8fa19d'; ctx.font = '18px "Microsoft YaHei",sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('屋顶撤离点由二楼屋顶楼梯间进入  ·  应急照明由备用电源供电', 48, h - 44);
    // 旧纸污渍
    blotches(ctx, w, h, rnd, 20, 30, 150, 0.2, '8,12,11');
    speckle(ctx, w, h, rnd, 900, 2.5, 0.12, true);
  });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/* ---------------- 场景标牌 ---------------- */
function buildSignage() {
  const roomSign = (main, sub, w = 1.2, h = 0.36, style = {}) =>
    signTexture(main, sub, Object.assign({ w: 512, h: 160, bg: '#1a2223', fg: '#ded8c7', subFg: '#8fa09c' }, style));

  // 房间门牌：一楼大厅西墙（面向东）
  const sKitchen = roomSign('厨房', 'KITCHEN');
  const sSecurity = roomSign('保安室', 'SECURITY');
  const sArchive = roomSign('档案室', 'ARCHIVE');
  addSignPlane(sKitchen, -7.88, 2.93, 8.5, 1.0, 0.31, 0, Math.PI / 2);
  addSignPlane(sSecurity, -7.88, 2.93, 0.0, 1.05, 0.32, 0, Math.PI / 2);
  addSignPlane(sArchive, -7.88, 2.93, -9.0, 1.0, 0.31, 0, Math.PI / 2);
  // 一楼大厅东墙（面向西）
  const sControl = roomSign('控制室', 'CONTROL ROOM');
  const sStairs = roomSign('楼梯间', 'STAIRS', 1.3, 0.36);
  const sBasement = roomSign('地下室楼梯', 'BASEMENT STAIRS', 1.35, 0.35);
  addSignPlane(sControl, 7.88, 2.93, 9.0, 1.1, 0.33, 0, -Math.PI / 2);
  addSignPlane(sStairs, 7.88, 3.3, 0.9, 1.2, 0.34, 0, -Math.PI / 2);
  addSignPlane(sBasement, 7.88, 3.3, -3.5, 1.3, 0.34, 0, -Math.PI / 2);
  // 后展厅通往档案室的门牌
  addSignPlane(roomSign('档案室', 'ARCHIVE'), -7.88, 2.93, -9.0, 1.0, 0.31, 0, Math.PI / 2);

  // 一楼走廊里的方向提示（厨房—保安室、保安室—档案室）
  addSignPlane(roomSign('保安室', 'SECURITY'), -12.3 + 0.0, 2.93, 2.88, 0.95, 0.3, 0, 0);
  addSignPlane(roomSign('档案室', 'ARCHIVE'), -12.3 + 0.0, 2.93, -4.12, 0.95, 0.3, 0, Math.PI);

  // 安全出口
  addSignPlane(exitSignTexture, 0, 3.25, 13.58, 1.15, 0.43, 0, Math.PI);
  addSignPlane(exitSignTexture, 0, 3.34, 14.02, 1.1, 0.41, 0, 0);
  addSignPlane(exitSignTexture, 8.88, 6.54, -8.0, 0.95, 0.36, 0, -Math.PI / 2);

  // 二楼房间牌
  const sComputer = roomSign('计算机房', 'COMPUTER LAB');
  const sLab = roomSign('实验室', 'LABORATORY');
  const sMeeting = roomSign('会议室', 'MEETING ROOM');
  const sRoof = roomSign('屋顶楼梯间', 'ROOF ACCESS · 门禁需供电', 1.4, 1.45, { bg: '#211b1a', fg: '#e7cbb2', subFg: '#c38d7e' });
  addSignPlane(sComputer, -8.88, 6.93, 9.5, 1.25, 0.36, 0, Math.PI / 2);
  addSignPlane(sLab, -8.88, 6.93, -1.0, 1.1, 0.33, 0, Math.PI / 2);
  addSignPlane(sMeeting, 8.88, 6.93, 9.5, 1.15, 0.34, 0, -Math.PI / 2);
  addSignPlane(sRoof, 8.88, 6.93, -8.0, 1.35, 0.37, 0, -Math.PI / 2);

  // 二楼走廊的 F2 导视
  const sCorr = roomSign('实验室  ←  计算机房', 'LAB · COMPUTER LAB', 1.9, 0.38);
  addSignPlane(sCorr, 0.0, 6.95, -4.14, 1.7, 0.37, 0, 0);
  const sCorr2 = roomSign('会议室  →', 'MEETING ROOM', 1.2, 0.36);
  addSignPlane(sCorr2, 8.88, 6.4, 6.8, 1.0, 0.3, 0, -Math.PI / 2);

  // 地下室门牌
  const sPower = roomSign('电源室', 'POWER ROOM · 高压危险', 1.25, 0.38, { bg: '#1e1d1a', fg: '#e7d5a7', subFg: '#c49a67' });
  const sPump = roomSign('泵房', 'PUMP ROOM');
  const sStorage = roomSign('储藏间', 'STORAGE');
  const sB1Stairs = roomSign('楼梯', 'TO STAIRS');
  addSignPlane(sPower, -5.88, -1.06, -8.0, 1.1, 0.34, 0, Math.PI / 2);
  addSignPlane(sPump, -5.88, -1.06, 4.0, 0.9, 0.3, 0, Math.PI / 2);
  addSignPlane(sStorage, 7.88, -1.06, 8.0, 0.95, 0.31, 0, -Math.PI / 2);
  addSignPlane(sB1Stairs, 7.88, -1.06, -11.0, 0.85, 0.3, 0, -Math.PI / 2);
  // 电源室北墙的高压警示
  addSignPlane(dangerSignTexture, -13.3, -1.55, -13.37, 2.3, 0.8, 0, 0);
  // 泵房墙上的管道标识
  addSignPlane(roomSign('冷却水回路', 'COOLANT LOOP · PUMP 01/02', 1.5, 0.4, { bg: '#162022', fg: '#9bc8c1', subFg: '#6c8e89' }), -12.4, -1.75, 13.46, 1.5, 0.36, 0, Math.PI);
  // 地下室走廊的方向提示
  addSignPlane(roomSign('电源室 ←   泵房 ←', 'POWER · PUMP', 1.8, 0.38), -5.84, -2.15, -4.8, 1.6, 0.35, 0, Math.PI / 2, { bg: '#17201f', fg: '#c6d2c6', subFg: '#82938d' });

  // 一楼大厅平面索引
  const dirTex = makeDirectoryTexture();
  addSignPlane(dirTex, -7.86, 2.02, 5.1, 1.12, 1.5, 0, Math.PI / 2, 0, { depthWrite: false });
  // 平面索引旁边的小标题
  const sDir = signTexture('楼层索引', 'DIRECTORY', { w: 512, h: 120, bg: 'transparent', fg: '#d8c79e', subFg: '#8ea09b', border: false });
  addSignPlane(sDir, -7.855, 2.93, 5.1, 0.95, 0.25, 0, Math.PI / 2);

  // 屋顶：女儿墙旁的安全提示与出口标识
  const sRoofExit = signTexture('撤离点', 'HELIPAD EVA-01', { w: 512, h: 160, bg: '#14201d', fg: '#a9f0c7', subFg: '#7fa996' });
  addSignPlane(sRoofExit, 14.5, 10.82, -5.06, 1.45, 0.44, 0, 0);
  addSignPlane(exitSignTexture, 14.5, 10.33, -5.055, 0.92, 0.35, 0, 0);
  addSignPlane(roomSign('屋顶停机坪', 'ROOFTOP HELIPAD · EVA-01', 1.6, 0.42, { bg: '#17201f', fg: '#e6d5a9', subFg: '#8fa59f' }), 12.0, 9.55, -5.06, 1.7, 0.42, 0, 0);

  // 配电小楼外墙标牌
  const sShed = signTexture('配电小楼', 'SUBSTATION · EMERGENCY POWER', { w: 768, h: 200, bg: '#182220', fg: '#e9d8ad', subFg: '#93a8a0', borderColor: 'rgba(233,216,173,0.35)' });
  // 这面墙朝向庭院（-Z），标牌必须面向 -Z
  addSignPlane(sShed, 11.35, 2.65, 37.948, 2.4, 0.58, 0, Math.PI);
  addSignPlane(dangerSignTexture, 14.35, 2.65, 37.948, 1.85, 0.58, 0, Math.PI);
  // 配电小楼门边的绿色应急灯
  addIndicator(12.95, 2.4, 37.95, 0x7fe8b3, 0.06, 0.14, 0.26, 0.05);
  // 高压电塔般的警示柱（小径转弯处）
  const sPath = signTexture('配电小楼', 'SUBSTATION  →', { w: 512, h: 150, bg: '#161d1a', fg: '#d8c792', subFg: '#8da093' });
  addSignPlane(sPath, 3.85, 1.55, 19.35, 1.25, 0.37, 0, 0.55, 0, { doubleSide: true });
  addCylinder(3.85, 0, 19.4, 0.05, 0.06, 1.38, MAT.metalDark, { seg: 8, cast: false });

  // 入口门廊上的公园招牌（悬挂在雨棚前缘，避免挡住二楼中央大窗）
  addBox(0, 3.24, 15.82, 6.5, 0.74, 0.12, MAT.concrete, { cast: false });
  const parkTex = signTexture('JURASSIC PARK', 'VISITOR CENTER · ISLA NUBAR', {
    w: 1024, h: 170, bg: '#111817', fg: '#efc27a', subFg: '#93a39c', font: 'Georgia,"Times New Roman",serif', borderColor: 'rgba(239,194,122,0.4)'
  });
  addSignPlane(parkTex, 0, 3.61, 15.895, 6.35, 0.68, 0, 0);
  // 雨棚侧面的小字
  const sVisitor = signTexture('游客中心', 'VISITOR CENTER', { w: 640, h: 150, bg: 'transparent', fg: '#e5d7b5', subFg: '#99a7a1', border: false });
  addSignPlane(sVisitor, -5.5, 2.5, 14.04, 1.5, 0.36, 0, 0);
}

/* ---------------- 世界总装 ---------------- */
function buildWorld() {
  buildMainSlabs();
  buildMainFacades();
  buildMainInteriorWalls();
  buildVentShaft();
  buildMainHolesAndRails();
  buildMainDoorsAndStairs();
  buildRoofLandingWalls();
  buildShed();
  buildShedDoorsAndStairs();
  buildCeilings();
  furnishF1AndB1();
  furnishF2RoofShed();
  buildExterior();
  buildLightingFixtures();
  buildSignage();
  // 世界构建完成后的静态验证：楼梯、窗、门、藏身点数量
  return {
    colliders: Object.fromEntries(Object.entries(colliders).map(([k, v]) => [k, v.length])),
    sightBlockers: sightBlockers.length, doors: doors.length, windows: windows.length,
    stairs: stairs.length, interactables: interactables.length, hideSpots: hidingSpots.length, fixtures: fixtures.length
  };
}
