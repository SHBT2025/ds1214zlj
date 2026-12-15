/* =====================================================================
   40 恐龙模型：THREE.Bone 骨架层级 + 刚性蒙皮网格 + 程序化表皮/粗糙度/法线
   本地坐标系：+Z 为前进方向，脚底 y=0
   ===================================================================== */
function dinoSkinTexture(seed, base, dark, stripe, accent) {
  return canvasTex(256, 256, (ctx, w, h) => {
    const rnd = mulberry32(seed);
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    // 鳞片状斑块
    for (let i = 0; i < 1900; i++) {
      const x = rnd() * w, y = rnd() * h, r = 2 + rnd() * 6;
      ctx.fillStyle = rnd() < 0.55 ? dark : accent;
      ctx.globalAlpha = 0.1 + rnd() * 0.26;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * (0.45 + rnd() * 0.5), rnd() * TAU, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // 深色条纹
    for (let i = 0; i < 11; i++) {
      ctx.strokeStyle = stripe; ctx.globalAlpha = 0.2 + rnd() * 0.25;
      ctx.lineWidth = 5 + rnd() * 11;
      const y = rnd() * h;
      ctx.beginPath(); ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 28) ctx.lineTo(x, y + Math.sin(x * 0.04 + i * 1.7) * 9 + (rnd() - 0.5) * 8);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // 擦痕与泥污
    blotches(ctx, w, h, rnd, 10, 10, 40, 0.25, '12,14,10');
    speckle(ctx, w, h, rnd, 1000, 2, 0.18, true);
  });
}

// UPGRADE module 2: 每张皮肤同时生成 color / roughness / normal 三张贴图（鳞片区域粗糙度 0.6–0.9）
function dinoSurfaceMaps(seed, base, dark, stripe, accent) {
  const map = dinoSkinTexture(seed, base, dark, stripe, accent);
  const roughnessMap = canvasTex(256, 256, (ctx, w, h) => {
    const rnd = mulberry32(seed + 31);
    ctx.fillStyle = '#b8b8b8'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1750; i++) {
      const x = rnd() * w, y = rnd() * h, r = 2 + rnd() * 7;
      const v = Math.round(rnd() < 0.5 ? 202 + rnd() * 26 : 160 + rnd() * 24);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.globalAlpha = 0.16 + rnd() * 0.24;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * (0.45 + rnd() * 0.5), rnd() * TAU, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 10; i++) {
      const y = rnd() * h, v = Math.round(172 + rnd() * 28);
      ctx.strokeStyle = `rgba(${v},${v},${v},0.5)`; ctx.lineWidth = 5 + rnd() * 10;
      ctx.beginPath(); ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 28) ctx.lineTo(x, y + Math.sin(x * 0.04 + i * 1.7) * 9 + (rnd() - 0.5) * 8);
      ctx.stroke();
    }
    // 限制粗糙度在 0.62–0.90 (158–230/255)
    const img = ctx.getImageData(0, 0, w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = clamp(d[i], 158, 230);
      d[i] = d[i + 1] = d[i + 2] = v;
    }
    ctx.putImageData(img, 0, 0);
  }, false);

  const normalMap = canvasTex(256, 256, (ctx, w, h) => {
    const rnd = mulberry32(seed + 47);
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1900; i++) {
      const x = rnd() * w, y = rnd() * h, r = 2 + rnd() * 6;
      const v = Math.round(rnd() < 0.5 ? 156 + rnd() * 42 : 88 + rnd() * 40);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.globalAlpha = 0.25 + rnd() * 0.35;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * (0.45 + rnd() * 0.5), rnd() * TAU, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 11; i++) {
      ctx.strokeStyle = 'rgba(48,48,48,0.38)'; ctx.lineWidth = 4 + rnd() * 9;
      const y = rnd() * h;
      ctx.beginPath(); ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 28) ctx.lineTo(x, y + Math.sin(x * 0.04 + i * 1.7) * 9 + (rnd() - 0.5) * 8);
      ctx.stroke();
    }
    const src = ctx.getImageData(0, 0, w, h).data;
    const lum = (x, y) => {
      x = (x + w) % w; y = (y + h) % h;
      return src[(y * w + x) * 4] / 255;
    };
    const out = ctx.createImageData(w, h), d = out.data, strength = 2.6;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (lum(x + 1, y) - lum(x - 1, y)) * strength;
      const dy = (lum(x, y - 1) - lum(x, y + 1)) * strength;
      let nx = -dx, ny = -dy, nz = 1;
      const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      const i = (y * w + x) * 4;
      d[i] = Math.round((nx * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
    ctx.putImageData(out, 0, 0);
  }, false);
  return { map, roughnessMap, normalMap };
}

const raptorMapsA = dinoSurfaceMaps(4101, '#4d553a', '#252a1b', '#1c2114', '#758055');
const raptorMapsB = dinoSurfaceMaps(4102, '#554839', '#2a2118', '#1d1710', '#86705b');
const trexMaps = dinoSurfaceMaps(4103, '#4a4f40', '#23261d', '#151810', '#6e7259');

function dinoSkinMaterial(maps, color, extra = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({
    map: maps.map, roughnessMap: maps.roughnessMap, normalMap: maps.normalMap,
    normalScale: new THREE.Vector2(0.62, 0.62),
    roughness: 1.0, metalness: 0.03, color, envMapIntensity: 0.85
  }, extra));
}
const DINO_MAT = {
  raptorA: dinoSkinMaterial(raptorMapsA, 0xd9d7c7),
  raptorB: dinoSkinMaterial(raptorMapsB, 0xd6d0c2),
  raptorDark: dinoSkinMaterial(raptorMapsA, 0x9f9c8e),
  trex: dinoSkinMaterial(trexMaps, 0xd4d1c2),
  trexDark: dinoSkinMaterial(trexMaps, 0x9d9a8c),
  // 霸王龙背部湿润高光：低透明度 + 极低 emissive
  trexWet: new THREE.MeshStandardMaterial({ color: 0x384433, roughness: 0.32, metalness: 0.12, emissive: 0x1f2a18, emissiveIntensity: 0.045, transparent: true, opacity: 0.46, depthWrite: true }),
  belly: new THREE.MeshStandardMaterial({ color: 0x7c765f, roughness: 0.94, metalness: 0.02 }),
  bellyDark: new THREE.MeshStandardMaterial({ color: 0x4b4739, roughness: 0.97, metalness: 0.02 }),
  claws: new THREE.MeshStandardMaterial({ color: 0x1b1a15, roughness: 0.55, metalness: 0.2 }),
  teeth: new THREE.MeshStandardMaterial({ color: 0xcdc6ae, roughness: 0.5, metalness: 0.05 }),
  eyeRaptor: new THREE.MeshBasicMaterial({ color: 0xffb347, toneMapped: false }),
  eyeTRex: new THREE.MeshBasicMaterial({ color: 0xff5d36, toneMapped: false }),
  mouth: new THREE.MeshStandardMaterial({ color: 0x3a1e1c, roughness: 0.8 })
};

function meshPart(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/* 骨架构建工具：以根节点坐标中的“静止世界位置”定义每根骨骼，网格按静止位置挂到骨骼上 */
function makeBoneRig(root) {
  const makeBone = (name, parent, rest) => {
    const b = new THREE.Bone(); b.name = name;
    if (parent) {
      const pr = parent.userData.rest;
      b.position.set(rest[0] - pr[0], rest[1] - pr[1], rest[2] - pr[2]);
      parent.add(b);
    } else {
      b.position.set(rest[0], rest[1], rest[2]);
      root.add(b);
    }
    b.userData.rest = rest.slice();
    return b;
  };
  const attach = (bone, mesh, rest) => {
    const r = bone.userData.rest;
    mesh.position.set(rest[0] - r[0], rest[1] - r[1], rest[2] - r[2]);
    bone.add(mesh);
    return mesh;
  };
  return { makeBone, attach };
}

function createRaptorModel(variant = 0) {
  const mat = variant % 2 === 0 ? DINO_MAT.raptorA : DINO_MAT.raptorB;
  const dark = DINO_MAT.raptorDark;
  const root = new THREE.Group(); root.name = 'raptor-root';
  // UPGRADE module 2: Root → 髋 → 脊柱×2 → 颈 → 头 → 尾×4，髋 → 大腿 → 小腿 → 脚
  const { makeBone, attach } = makeBoneRig(root);

  const hipRest = [0, 0.95, -0.05];
  const hip = makeBone('hip', null, hipRest);
  const spine1 = makeBone('spine1', hip, [0, 1.06, 0.22]);
  const spine2 = makeBone('spine2', spine1, [0, 1.19, 0.46]);
  const neck = makeBone('neck', spine2, [0, 1.35, 0.64]);
  const head = makeBone('head', neck, [0, 1.55, 0.82]);
  const jaw = makeBone('jaw', head, [0, 1.43, 0.88]);
  const tail1 = makeBone('tail1', hip, [0, 1.0, -0.72]);
  // 尾骨关节落在每段尾锥的根部；尾段用连续收细的锥台并补关节球，摆动时不会露出断缝
  const tail2 = makeBone('tail2', tail1, [0, 0.99, -1.72]);
  const tail3 = makeBone('tail3', tail2, [0, 0.92, -2.70]);
  const tail4 = makeBone('tail4', tail3, [0, 0.82, -3.50]);

  // 躯干
  const torso = meshPart(new THREE.SphereGeometry(0.5, 14, 10), mat);
  torso.scale.set(0.72, 0.86, 1.74); attach(hip, torso, [0, 0.97, -0.05]);
  const chest = meshPart(new THREE.SphereGeometry(0.4, 12, 8), mat);
  chest.scale.set(0.8, 0.98, 0.95); attach(spine1, chest, [0, 1.06, 0.38]);
  // 腹部也使用带法线/粗糙度贴图的深色皮肤，避免平坦亮斑在暗处像第二张嘴
  const belly = meshPart(new THREE.SphereGeometry(0.38, 10, 8), dark);
  belly.scale.set(0.86, 0.62, 1.3); attach(hip, belly, [0, 0.84, 0.25]);
  // 颈部
  const neckMesh = meshPart(new THREE.CylinderGeometry(0.12, 0.2, 0.62, 9), mat, 0, 0, 0, 0.62);
  attach(neck, neckMesh, [0, 1.32, 0.62]);

  // 头部
  const skull = meshPart(new THREE.BoxGeometry(0.26, 0.26, 0.4), mat);
  attach(head, skull, [0, 1.57, 0.98]);
  const snout = meshPart(new THREE.BoxGeometry(0.19, 0.16, 0.37), mat);
  attach(head, snout, [0, 1.535, 1.32]);
  const nose = meshPart(new THREE.BoxGeometry(0.12, 0.08, 0.1), dark);
  attach(head, nose, [0, 1.605, 1.44]);
  for (const sx of [-1, 1]) {
    const brow = meshPart(new THREE.BoxGeometry(0.13, 0.055, 0.2), dark, 0, 0, 0, 0, 0, sx * -0.25);
    attach(head, brow, [sx * 0.125, 1.705, 1.11]);
    const ridge = meshPart(new THREE.SphereGeometry(0.026, 8, 6), dark);
    attach(head, ridge, [sx * 0.105, 1.65, 1.12]);
    const eye = meshPart(new THREE.SphereGeometry(0.032, 10, 8), DINO_MAT.eyeRaptor);
    eye.castShadow = false; attach(head, eye, [sx * 0.137, 1.625, 1.13]);
  }
  // 下颌
  const jawMesh = meshPart(new THREE.BoxGeometry(0.17, 0.07, 0.62), DINO_MAT.raptorDark);
  attach(jaw, jawMesh, [0, 1.39, 1.23]);
  const mouth = meshPart(new THREE.BoxGeometry(0.13, 0.025, 0.46), DINO_MAT.mouth);
  attach(jaw, mouth, [0, 1.435, 1.21]);
  // 牙齿
  for (let i = 0; i < 5; i++) {
    const z = 0.34 + i * 0.085;
    for (const sx of [-1, 1]) {
      const up = meshPart(new THREE.ConeGeometry(0.017, 0.075, 5), DINO_MAT.teeth, 0, 0, 0, Math.PI / 2 + 2.9, 0, 0);
      attach(head, up, [sx * 0.082, 1.46, 0.82 + z]);
      const low = meshPart(new THREE.ConeGeometry(0.016, 0.065, 5), DINO_MAT.teeth, 0, 0, 0, 0.2, 0, 0);
      attach(jaw, low, [sx * 0.07, 1.43, 0.88 + z + 0.02]);
    }
  }

  // 尾巴：4 节骨骼承载连续收细的锥台尾段 + 关节球
  const tailSeg = (bone, p0, p1, rBase, rTip, material) => {
    const dy = p1[1] - p0[1], dz = p1[2] - p0[2], len = Math.hypot(dy, dz);
    const m = meshPart(new THREE.CylinderGeometry(rTip, rBase, len, 9), material, 0, 0, 0, Math.atan2(dz, dy));
    attach(bone, m, [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2]);
    return m;
  };
  const tj0 = [0, 1.0, -0.72], tj1 = [0, 0.99, -1.72], tj2 = [0, 0.92, -2.70], tj3 = [0, 0.82, -3.50], tj4 = [0, 0.74, -4.05];
  tailSeg(tail1, tj0, tj1, 0.32, 0.21, mat);
  tailSeg(tail2, tj1, tj2, 0.21, 0.115, mat);
  tailSeg(tail3, tj2, tj3, 0.115, 0.06, dark);
  tailSeg(tail4, tj3, tj4, 0.06, 0.015, dark);
  attach(tail1, meshPart(new THREE.SphereGeometry(0.205, 10, 8), mat), tj1);
  attach(tail2, meshPart(new THREE.SphereGeometry(0.112, 9, 7), mat), tj2);
  attach(tail3, meshPart(new THREE.SphereGeometry(0.058, 8, 6), dark), tj3);

  // 后腿：髋 → 大腿 → 小腿 → 脚
  const makeLeg = (sx, name) => {
    const thigh = makeBone('thigh' + name, hip, [sx * 0.23, 0.82, 0.02]);
    const calf = makeBone('calf' + name, thigh, [sx * 0.23, 0.40, 0.14]);
    const foot = makeBone('foot' + name, calf, [sx * 0.23, 0.04, 0.29]);
    const thighMesh = meshPart(new THREE.BoxGeometry(0.18, 0.44, 0.32), dark, 0, 0, 0, 0.24);
    attach(thigh, thighMesh, [sx * 0.23, 0.62, 0.0]);
    const shin = meshPart(new THREE.BoxGeometry(0.105, 0.42, 0.3), dark, 0, 0, 0, -0.5);
    attach(calf, shin, [sx * 0.23, 0.30, 0.14]);
    const footMesh = meshPart(new THREE.BoxGeometry(0.15, 0.07, 0.46), dark);
    attach(foot, footMesh, [sx * 0.23, 0.04, 0.21]);
    for (let i = -1; i <= 1; i++) {
      const claw = meshPart(new THREE.ConeGeometry(0.026, 0.13, 5), DINO_MAT.claws, 0, 0, 0, Math.PI / 2, 0, 0);
      attach(foot, claw, [sx * 0.23 + i * 0.055, 0.03, 0.47]);
    }
    return { thigh, calf, foot };
  };
  const legL = makeLeg(-1, 'L'), legR = makeLeg(1, 'R');

  // 前肢
  const arms = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(sx * 0.25 - spine2.userData.rest[0], 1.08 - spine2.userData.rest[1], 0.55 - spine2.userData.rest[2]);
    arm.rotation.set(0.4, 0, sx * -0.15);
    arm.add(meshPart(new THREE.BoxGeometry(0.055, 0.055, 0.3), dark, 0, 0, 0.13));
    arm.add(meshPart(new THREE.BoxGeometry(0.045, 0.045, 0.24), dark, 0, -0.06, 0.32, 0.7));
    for (let i = -1; i <= 1; i++) arm.add(meshPart(new THREE.ConeGeometry(0.016, 0.11, 4), DINO_MAT.claws, i * 0.035, -0.13, 0.43, 1.4, 0, 0));
    spine2.add(arm); arms.push(arm);
  }
  // 背脊小棘
  for (let i = 0; i < 5; i++) {
    const sp = meshPart(new THREE.ConeGeometry(0.045, 0.17, 4), dark, 0, 0, 0, 0.2, 0, 0);
    const bone = i < 2 ? spine1 : (i < 4 ? spine2 : hip);
    attach(bone, sp, [0, 1.41 - i * 0.015, 0.2 - i * 0.26]);
  }

  const rest = { hipBaseY: hip.position.y, arms: arms.map(a => a.rotation.x) };
  const model = { type: 'raptor', root, body: hip, hip, spine1, spine2, neck, head, jaw, tail: tail1, tails: [tail1, tail2, tail3, tail4], legL, legR, arms: { L: arms[0], R: arms[1] }, rest };
  root.userData.dinoModel = model;
  return model;
}

function createTRexModel() {
  const mat = DINO_MAT.trex, dark = DINO_MAT.trexDark;
  const root = new THREE.Group(); root.name = 'trex-root';
  // UPGRADE module 2: 同迅猛龙骨架规则，更粗壮的脊柱、颈、尾与腿部链
  const { makeBone, attach } = makeBoneRig(root);

  const hip = makeBone('hip', null, [0, 3.58, -1.15]);
  const spine1 = makeBone('spine1', hip, [0, 3.78, 0.0]);
  const spine2 = makeBone('spine2', spine1, [0, 4.05, 1.0]);
  const neck = makeBone('neck', spine2, [0, 4.55, 1.88]);
  const head = makeBone('head', neck, [0, 5.35, 2.52]);
  const jaw = makeBone('jaw', head, [0, 4.99, 2.80]);
  const tail1 = makeBone('tail1', hip, [0, 3.62, -1.9]);
  // 尾骨关节落在每段尾锥的根部；连续锥台 + 关节球，避免摆动时露出断缝
  const tail2 = makeBone('tail2', tail1, [0, 3.55, -4.2]);
  const tail3 = makeBone('tail3', tail2, [0, 3.38, -6.3]);
  const tail4 = makeBone('tail4', tail3, [0, 3.18, -8.2]);

  const torso = meshPart(new THREE.SphereGeometry(1, 18, 12), mat);
  torso.scale.set(1.12, 1.28, 2.25); attach(spine1, torso, [0, 3.78, 0]);
  const chest = meshPart(new THREE.SphereGeometry(0.9, 16, 10), mat);
  chest.scale.set(1.0, 1.15, 1.2); attach(spine2, chest, [0, 3.95, 1.18]);
  const belly = meshPart(new THREE.SphereGeometry(0.85, 12, 8), dark);
  belly.scale.set(0.92, 0.62, 1.8); attach(hip, belly, [0, 3.15, 0.35]);
  const hipBall = meshPart(new THREE.SphereGeometry(0.9, 14, 10), mat);
  hipBall.scale.set(1.05, 1.15, 1.25); attach(hip, hipBall, [0, 3.62, -1.15]);
  const neckMesh = meshPart(new THREE.CylinderGeometry(0.52, 0.82, 1.65, 12), mat, 0, 0, 0, 0.68);
  attach(neck, neckMesh, [0, 4.55, 1.88]);

  const skull = meshPart(new THREE.BoxGeometry(0.98, 0.8, 1.38), mat);
  attach(head, skull, [0, 5.41, 2.82]);
  const top = meshPart(new THREE.SphereGeometry(0.6, 12, 8), mat);
  top.scale.set(0.85, 0.6, 1.25); attach(head, top, [0, 5.69, 2.74]);
  const snout = meshPart(new THREE.BoxGeometry(0.76, 0.48, 0.8), mat);
  attach(head, snout, [0, 5.29, 3.74]);
  const nose = meshPart(new THREE.BoxGeometry(0.5, 0.16, 0.3), dark);
  attach(head, nose, [0, 5.47, 4.10]);
  for (const sx of [-1, 1]) {
    const brow = meshPart(new THREE.BoxGeometry(0.34, 0.16, 0.42), dark, 0, 0, 0, 0, 0, sx * -0.2);
    attach(head, brow, [sx * 0.38, 5.73, 3.04]);
    const eye = meshPart(new THREE.SphereGeometry(0.095, 12, 8), DINO_MAT.eyeTRex);
    eye.castShadow = false; attach(head, eye, [sx * 0.44, 5.60, 3.06]);
    const nostril = meshPart(new THREE.SphereGeometry(0.065, 8, 6), DINO_MAT.claws);
    attach(head, nostril, [sx * 0.21, 5.45, 4.19]);
  }
  for (let i = 0; i < 5; i++) {
    const z = 0.98 + i * 0.145;
    for (const sx of [-1, 1]) {
      const tooth = meshPart(new THREE.ConeGeometry(0.052, 0.23 + (i % 2) * 0.06, 6), DINO_MAT.teeth, 0, 0, 0, Math.PI, 0, 0);
      attach(head, tooth, [sx * 0.32, 4.99, 2.52 + z]);
    }
  }
  const jawMesh = meshPart(new THREE.BoxGeometry(0.72, 0.24, 1.55), dark);
  attach(jaw, jawMesh, [0, 4.87, 3.52]);
  const mouth = meshPart(new THREE.BoxGeometry(0.6, 0.08, 1.28), DINO_MAT.mouth);
  attach(jaw, mouth, [0, 4.99, 3.54]);
  const chin = meshPart(new THREE.SphereGeometry(0.3, 10, 8), dark);
  chin.scale.set(1.0, 0.62, 1.1); attach(jaw, chin, [0, 4.77, 3.25]);
  for (let i = 0; i < 5; i++) {
    const z = 0.85 + i * 0.145;
    for (const sx of [-1, 1]) {
      const tooth = meshPart(new THREE.ConeGeometry(0.046, 0.18 + (i % 2) * 0.05, 6), DINO_MAT.teeth, 0, 0, 0, 0.15, 0, 0);
      attach(jaw, tooth, [sx * 0.29, 5.01, 2.80 + z]);
    }
  }

  // 尾巴：连续锥台尾段 + 关节球
  const tailSeg = (bone, p0, p1, rBase, rTip, material) => {
    const dy = p1[1] - p0[1], dz = p1[2] - p0[2], len = Math.hypot(dy, dz);
    const m = meshPart(new THREE.CylinderGeometry(rTip, rBase, len, 10), material, 0, 0, 0, Math.atan2(dz, dy));
    attach(bone, m, [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2]);
    return m;
  };
  const tj0 = [0, 3.62, -1.9], tj1 = [0, 3.55, -4.2], tj2 = [0, 3.38, -6.3], tj3 = [0, 3.18, -8.2], tj4 = [0, 3.0, -9.15];
  tailSeg(tail1, tj0, tj1, 0.88, 0.56, mat);
  tailSeg(tail2, tj1, tj2, 0.56, 0.30, mat);
  tailSeg(tail3, tj2, tj3, 0.30, 0.14, dark);
  tailSeg(tail4, tj3, tj4, 0.14, 0.03, dark);
  attach(tail1, meshPart(new THREE.SphereGeometry(0.55, 12, 9), mat), tj1);
  attach(tail2, meshPart(new THREE.SphereGeometry(0.295, 11, 8), mat), tj2);
  attach(tail3, meshPart(new THREE.SphereGeometry(0.137, 9, 7), dark), tj3);

  // 后肢
  const makeLeg = (sx, name) => {
    const thigh = makeBone('thigh' + name, hip, [sx * 0.74, 2.85, -0.52]);
    const calf = makeBone('calf' + name, thigh, [sx * 0.74, 1.70, -0.40]);
    const foot = makeBone('foot' + name, calf, [sx * 0.74, 0.17, 0.10]);
    const thighMesh = meshPart(new THREE.BoxGeometry(0.66, 1.25, 1.0), dark, 0, 0, 0, 0.18);
    attach(thigh, thighMesh, [sx * 0.74, 2.27, -0.50]);
    const muscle = meshPart(new THREE.SphereGeometry(0.46, 10, 8), mat);
    muscle.scale.set(0.85, 1.25, 1.15); attach(thigh, muscle, [sx * 0.74, 2.4, -0.62]);
    const shin = meshPart(new THREE.BoxGeometry(0.44, 1.65, 0.52), dark, 0, 0, 0, -0.16);
    attach(calf, shin, [sx * 0.74, 1.03, -0.22]);
    const footMesh = meshPart(new THREE.BoxGeometry(0.64, 0.31, 1.2), dark);
    attach(foot, footMesh, [sx * 0.74, 0.17, 0.10]);
    for (let i = -1; i <= 1; i++) {
      const toe = meshPart(new THREE.ConeGeometry(0.105, 0.42, 6), DINO_MAT.claws, 0, 0, 0, Math.PI / 2, 0, 0);
      attach(foot, toe, [sx * 0.74 + i * 0.21, 0.10, 0.78]);
    }
    return { thigh, calf, foot };
  };
  const legL = makeLeg(-1, 'L'), legR = makeLeg(1, 'R');

  // 小前肢（作为脊柱骨的子组）
  const arms = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(sx * 0.98 - spine2.userData.rest[0], 3.95 - spine2.userData.rest[1], 1.52 - spine2.userData.rest[2]);
    arm.rotation.set(0.5, 0, sx * -0.2);
    arm.add(meshPart(new THREE.BoxGeometry(0.19, 0.19, 0.65), dark, 0, 0, 0.3));
    arm.add(meshPart(new THREE.BoxGeometry(0.14, 0.15, 0.56), dark, 0, -0.16, 0.74, 0.8));
    for (let i = -1; i <= 1; i++) arm.add(meshPart(new THREE.ConeGeometry(0.045, 0.3, 5), DINO_MAT.claws, i * 0.085, -0.34, 0.97, 2.2, 0, 0));
    spine2.add(arm); arms.push(arm);
  }
  // 背部骨板：使用半透明湿润高光材质；再叠一层极低透明度的脊背薄膜
  for (let i = 0; i < 7; i++) {
    const sp = meshPart(new THREE.ConeGeometry(0.16, 0.55, 5), DINO_MAT.trexWet, 0, 0, 0, 0.25, 0, 0);
    const bone = i < 3 ? spine2 : (i < 6 ? spine1 : hip);
    attach(bone, sp, [0, 4.95 - i * 0.02, 1.1 - i * 0.48]);
  }
  const wetStrip = meshPart(new THREE.SphereGeometry(0.5, 12, 8), DINO_MAT.trexWet);
  wetStrip.scale.set(1.15, 0.10, 3.1); attach(spine1, wetStrip, [0, 5.02, 0.15]);
  const wetStrip2 = meshPart(new THREE.SphereGeometry(0.34, 10, 8), DINO_MAT.trexWet);
  wetStrip2.scale.set(1.0, 0.10, 2.7); attach(tail1, wetStrip2, [0, 4.0, -2.3]);

  const rest = { hipBaseY: hip.position.y, arms: arms.map(a => a.rotation.x) };
  const model = { type: 'trex', root, body: hip, hip, spine1, spine2, neck, head, jaw, tail: tail1, tails: [tail1, tail2, tail3, tail4], legL, legR, arms: { L: arms[0], R: arms[1] }, rest };
  root.userData.dinoModel = model;
  return model;
}

/* 获取恐龙眼睛的世界坐标（用于视觉感知与调试） */
const _v3temp = new THREE.Vector3();
function dinoEyeWorld(dino) {
  if (dino.eyeOffset) {
    _v3temp.set(dino.eyeOffset.x, dino.eyeOffset.y, dino.eyeOffset.z);
    dino.model.root.localToWorld(_v3temp);
    return { x: _v3temp.x, y: _v3temp.y, z: _v3temp.z };
  }
  _v3temp.set(0, dino.kind === 'trex' ? 5.65 : 1.62, dino.kind === 'trex' ? 3.2 : 1.0);
  dino.model.root.localToWorld(_v3temp);
  return { x: _v3temp.x, y: _v3temp.y, z: _v3temp.z };
}
