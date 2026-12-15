/* =====================================================================
   50 第一人称控制器：移动 / 蹲跑 / 楼梯 / 碰撞 / 鼠标视角 / 手电 / 手枪
   ===================================================================== */
// UPGRADE module 4: 玩家用胶囊近似，半径 0.3m、站立高 1.7m；蹲下时降低碰撞高度
const MOVE = { walk: 2.85, run: 5.1, crouch: 1.48, radius: 0.3, height: 1.7, crouchHeight: 1.15 };
const GUN = { magSize: 8, reloadTime: 1.42 };
const STAIR_HALF_MARGIN = 0.28;
const BOUNDS = { x0: -27.4, x1: 27.4, z0: -23.2, z1: 57.6 };
const playerState = {
  hideBlend: 0,
  strideDist: 0,
  stepIndex: 0,
  bobPhase: 0,
  muzzleFlashT: 0,
  currentInteract: null,
  reload: { active: false, t: 0, duration: GUN.reloadTime }
};

let viewGun = null, muzzleFlash = null, viewSlide = null, viewMagazine = null;
let shootRaycaster = new THREE.Raycaster();
shootRaycaster.far = 90;
let shootWorldMeshes = [];

/* ---------------- 第一人称武器模型（Box + Cylinder + Extrude，多零件） ---------------- */
// UPGRADE module 3: 场景手电离镜头太近，直接光照会把 PBR 枪身打爆；只缩放直接光，保留 IBL 金属反射
function tameViewModelLight(mat) {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_begin>',
      '#include <lights_fragment_begin>\n\treflectedLight.directDiffuse *= 0.16;\n\treflectedLight.directSpecular *= 0.13;'
    );
  };
  mat.customProgramCacheKey = () => 'jp-viewmodel-direct-tamed';
  return mat;
}

function buildPlayerViewmodel() {
  if (STAGE < 3) return; // 前两个阶段还没有手枪
  const gun = new THREE.Group();
  gun.name = 'viewmodel-pistol';
  // UPGRADE module 3: PBR 金属 + 深色粗糙握把；套筒与弹匣是独立可动部件
  const metal = tameViewModelLight(new THREE.MeshStandardMaterial({ color: 0x465055, metalness: 0.9, roughness: 0.25, envMapIntensity: 1.0 }));
  const steel = tameViewModelLight(new THREE.MeshStandardMaterial({ color: 0x20272b, metalness: 0.9, roughness: 0.32, envMapIntensity: 0.82 }));
  const magMetal = tameViewModelLight(new THREE.MeshStandardMaterial({ color: 0x202427, metalness: 0.85, roughness: 0.42, envMapIntensity: 0.42 }));
  const polymer = tameViewModelLight(new THREE.MeshStandardMaterial({ color: 0x171411, metalness: 0.05, roughness: 0.88, envMapIntensity: 0.55 }));
  const gripMat = tameViewModelLight(new THREE.MeshStandardMaterial({ color: 0x1c130e, metalness: 0.03, roughness: 0.93, envMapIntensity: 0.75 }));
  const addMesh = (parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    m.castShadow = false; m.receiveShadow = false;
    parent.add(m); return m;
  };
  const box = (parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => addMesh(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);

  // 套筒（独立组，开火时后坐）
  const slide = new THREE.Group(); slide.name = 'slide'; gun.add(slide);
  box(slide, 0.072, 0.085, 0.31, metal, 0, 0.02, 0);
  box(slide, 0.006, 0.036, 0.12, steel, 0.038, 0.028, -0.01);   // 抛壳窗
  for (let i = 0; i < 4; i++) box(slide, 0.074, 0.006, 0.014, steel, 0, 0.02, 0.088 + i * 0.024); // 防滑纹
  box(slide, 0.018, 0.03, 0.04, steel, 0, 0.078, 0.12);         // 照门
  box(slide, 0.012, 0.026, 0.032, steel, 0, 0.068, -0.33);      // 准星
  // 枪管 / 枪口（Cylinder）
  addMesh(gun, new THREE.CylinderGeometry(0.0175, 0.0175, 0.2, 14), metal, 0, 0.006, -0.26, Math.PI / 2, 0, 0);
  addMesh(gun, new THREE.CylinderGeometry(0.024, 0.024, 0.038, 16), steel, 0, 0.006, -0.37, Math.PI / 2, 0, 0);
  // 下机匣与导轨
  box(gun, 0.062, 0.05, 0.24, steel, 0, -0.03, -0.02);
  box(gun, 0.04, 0.018, 0.12, steel, 0, -0.062, -0.12);
  addMesh(gun, new THREE.CylinderGeometry(0.012, 0.012, 0.13, 10), steel, 0, 0.058, -0.12, 0, 0, Math.PI / 2); // 顶部套筒轴
  addMesh(gun, new THREE.CylinderGeometry(0.009, 0.009, 0.075, 8), steel, 0.031, -0.018, 0.08, 0, 0, Math.PI / 2); // 分解销
  // 握把（ExtrudeGeometry，带倒角的倾斜造型）
  const gripShape = new THREE.Shape();
  gripShape.moveTo(-0.055, 0.02);
  gripShape.lineTo(0.025, 0.02);
  gripShape.quadraticCurveTo(0.045, -0.06, 0.075, -0.18);
  gripShape.lineTo(0.0, -0.18);
  gripShape.quadraticCurveTo(-0.02, -0.08, -0.055, 0.02);
  const grip = addMesh(gun, new THREE.ExtrudeGeometry(gripShape, { depth: 0.058, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.005, bevelThickness: 0.005, curveSegments: 8, steps: 1 }), gripMat, 0.029, -0.035, 0.055, 0, -Math.PI / 2, 0);
  grip.geometry.computeVertexNormals();
  // 扳机护圈 / 扳机 / 击锤
  addMesh(gun, new THREE.TorusGeometry(0.052, 0.0075, 6, 16, Math.PI * 1.34), steel, 0, -0.073, 0.005, 0, Math.PI / 2, 0);
  box(gun, 0.012, 0.036, 0.014, steel, 0, -0.055, 0.008, 0.18, 0, 0);
  box(gun, 0.016, 0.032, 0.034, steel, 0, 0.075, 0.13, -0.25, 0, 0);
  box(gun, 0.012, 0.018, 0.028, steel, 0, -0.05, 0.11); // 弹匣释放钮
  // 弹匣（独立小盒子 + 底板）
  const mag = new THREE.Group(); mag.name = 'magazine'; gun.add(mag);
  box(mag, 0.038, 0.17, 0.042, magMetal, 0, -0.15, 0.075);
  box(mag, 0.052, 0.02, 0.058, magMetal, 0, -0.242, 0.075);
  gun.scale.setScalar(0.64);
  gun.position.set(0.25, -0.255, -0.62);
  gun.rotation.z = -0.035;
  gun.rotation.x = 0.02;
  camera.add(gun);
  viewGun = gun;
  viewSlide = slide;
  viewMagazine = mag;

  // 枪口闪光：面向相机的短寿命 Sprite（配合 10 文件里的短寿命 PointLight）
  const fm = new THREE.SpriteMaterial({
    map: flashTexture, color: 0xffe2b0, blending: THREE.AdditiveBlending,
    depthTest: false, depthWrite: false, transparent: true, toneMapped: false
  });
  muzzleFlash = new THREE.Sprite(fm);
  muzzleFlash.scale.set(0.36, 0.36, 1);
  muzzleFlash.position.set(0.25, -0.25, -0.9);
  muzzleFlash.visible = false;
  muzzleFlash.renderOrder = 960;
  camera.add(muzzleFlash);
}

/* 记录可用于阻挡子弹的静态世界网格（恐龙是独立动态目标） */
function buildShootWorldList() {
  shootWorldMeshes = [];
  const cameraMeshes = new Set();
  camera.traverse(o => { if (o.isMesh) cameraMeshes.add(o); });
  scene.traverse(o => {
    if (!o.isMesh) return;
    if (cameraMeshes.has(o)) return;
    if (o.userData.noBullet) return;
    shootWorldMeshes.push(o);
  });
}

/* ---------------- 输入 ---------------- */
function toggleCrouch() {
  if (P.hidden) return;
  P.crouch = !P.crouch;
}
function toggleFlashlight() {
  G.flashlight = !G.flashlight;
}

function startReload() {
  if (STAGE < 3 || !G.started || G.paused || G.dead || G.won || P.hidden || G.action) return false;
  if (playerState.reload.active) return false;
  if (G.mag >= GUN.magSize) { showToast('弹匣已满', '', 1100); return false; }
  if (G.ammo <= G.mag) { showToast('没有备用弹药', 'warn', 1500); return false; }
  playerState.reload.active = true;
  playerState.reload.t = 0;
  if (Sound.playReload) Sound.playReload(playerState.reload.duration);
  return true;
}

function cancelReload() {
  if (playerState.reload && playerState.reload.active) {
    playerState.reload.active = false;
    playerState.reload.t = 0;
  }
}

function updateReload(dt) {
  const r = playerState.reload;
  if (!r.active) return;
  r.t += dt;
  if (r.t >= r.duration) {
    const need = Math.min(GUN.magSize - G.mag, G.ammo - G.mag);
    if (need > 0) G.mag += need;
    r.active = false; r.t = 0;
    updateAmmoHud();
  }
}

function initPlayerInput() {
  window.addEventListener('keydown', (e) => {
    const active = G.started && !G.paused && !G.dead && !G.won;
    if (e.code === 'Escape' && G.compatMode && G.started && !G.won && !G.dead) {
      e.preventDefault();
      if (G.paused) { G.paused = false; dom.overlayPause.classList.add('hidden'); }
      else { G.paused = true; dom.overlayPause.classList.remove('hidden'); keys.clear(); }
      return;
    }
    if (e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'KeyC') {
      e.preventDefault();
      if (!e.repeat && active) toggleCrouch();
      return;
    }
    if (e.code === 'KeyE') {
      if (!e.repeat && active) doInteract();
      return;
    }
    if (e.code === 'KeyF') {
      if (!e.repeat && active) toggleFlashlight();
      return;
    }
    if (e.code === 'KeyR') {
      if (!e.repeat && active) startReload();
      return;
    }
    if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();
    if (active) keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); });
  window.addEventListener('blur', () => { keys.clear(); });

  document.addEventListener('mousemove', (e) => {
    if (!G.started || G.paused || G.dead || G.won) return;
    const locked = document.pointerLockElement === dom.canvas;
    // 正常情况下使用指针锁定；指针锁定不可用时（如嵌入式页面/无头浏览器）用右键拖动兼容
    if (!G.testMode && !locked && !(G.compatMode && input.rightDown)) return;
    const sens = 0.0021;
    P.yaw -= e.movementX * sens;
    P.pitch -= e.movementY * sens;
    if (P.hidden) {
      const spot = P.hidden;
      let d = ((P.yaw - spot.viewYaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
      d = clamp(d, -spot.maxYaw, spot.maxYaw);
      P.yaw = spot.viewYaw + d;
      P.pitch = clamp(P.pitch, -spot.maxPitch, spot.maxPitch);
    } else {
      P.pitch = clamp(P.pitch, -1.45, 1.45);
    }
  });

  document.addEventListener('mousedown', (e) => {
    if (e.button === 2) { input.rightDown = true; if (G.compatMode) e.preventDefault(); return; }
    if (e.button !== 0) return;
    if (!G.started || G.paused || G.dead || G.won) return;
    if (!G.testMode && document.pointerLockElement !== dom.canvas && !G.compatMode) return;
    fireWeapon();
  });
  document.addEventListener('mouseup', (e) => { if (e.button === 2) input.rightDown = false; });
  window.addEventListener('blur', () => { input.rightDown = false; });
  document.addEventListener('contextmenu', (e) => e.preventDefault());
}

/* ---------------- 躲藏 ---------------- */
function enterHide(spot) {
  if (P.hidden || P.onStair) return;
  cancelReload();
  P.beforeHide = { x: P.x, z: P.z, level: P.level, yaw: P.yaw, pitch: P.pitch };
  P.hidden = spot;
  P.yaw = spot.viewYaw;
  P.pitch = -0.04;
  P.crouch = true;
  P.moveSpeed = 0;
  refreshHiddenState();
}
function exitHide() {
  if (!P.hidden) return;
  const b = P.beforeHide;
  P.hidden = null;
  if (b) {
    P.x = b.x; P.z = b.z; P.level = b.level;
    P.yaw = b.yaw; P.pitch = b.pitch;
  }
  P.beforeHide = null;
  P.crouch = false;
  P.moveSpeed = 0;
  refreshHiddenState();
}

/* ---------------- 脚步 ---------------- */
function footSurface() {
  if (P.onStair) return (P.onStair.id === 'f1f2' || P.onStair.id === 'shedStairs') ? 'concrete' : 'metal';
  if (P.level === 'B1' || P.level === 'SHED_B' || P.level === 'ROOF') return 'concrete';
  if (P.level === 'F2') return 'tile';
  if (P.level === 'F1') {
    if (isInsideShed(P.x, P.z)) return 'concrete';
    if (isExterior(P.x, P.z)) {
      const onPad = (P.x > -4.4 && P.x < 4.4 && P.z < 19.6 && P.z > 13.7);
      if (onPad || distToPath(P.x, P.z) < 2.15) return 'concrete';
      return 'grass';
    }
    return 'tile';
  }
  return 'concrete';
}

function emitPlayerStep(gait, moved) {
  const surface = footSurface();
  const major = (playerState.stepIndex++ % 2) === 0;
  Sound.playFootstep(surface, gait, major ? 0 : 1);
  const pos = { x: P.x, y: P.floorY + 0.08, z: P.z };
  if (gait === 'run') emitNoise(pos, 12.5, 'run');
  else if (gait === 'walk') emitNoise(pos, 5.5, 'walk');
  else emitNoise(pos, 2.2, 'crouch');
}

/* ---------------- 手枪 ---------------- */
function findDinoFromObject(obj) {
  let o = obj;
  while (o) {
    if (o.userData && o.userData.dinoRef) return o.userData.dinoRef;
    o = o.parent;
  }
  return null;
}

function fireWeapon() {
  if (STAGE < 3) return false;
  if (!G.started || G.paused || G.dead || G.won || P.hidden || G.action) return false;
  if (playerState.reload.active) return false;
  if (G.mag <= 0) {
    Sound.playDryFire();
    showToast(G.ammo > 0 ? '弹匣已空 · 按 R 换弹' : '弹药耗尽', 'warn', 1500);
    return false;
  }
  G.ammo--;
  G.mag--;
  G.shotsFired++;
  updateAmmoHud();
  P.gunKick = 1;
  P.recoil = 0.027;
  playerState.muzzleFlashT = 0.075;
  if (muzzleFlash) {
    muzzleFlash.visible = true;
    const s = 0.3 + RND() * 0.14;
    muzzleFlash.scale.set(s, s, 1);
    muzzleFlash.material.rotation = RND() * TAU;
  }
  muzzleLightT = 0.075;
  G.shake = Math.max(G.shake, 0.22);
  Sound.playGunshot();

  // 枪声是最大的声源：向所有恐龙广播（广播逻辑在 AI 中处理距离与室内衰减）
  emitNoise({ x: P.x, y: P.floorY + 1.55, z: P.z }, 58, 'gunshot', { level: P.level });

  // 射线检测：先判断恐龙，再与世界网格比较距离，避免隔墙打中
  // 在测试/低帧率环境下也保证相机和恐龙的矩阵是最新的
  camera.updateMatrixWorld(true);
  scene.updateMatrixWorld(true);
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const origin = new THREE.Vector3();
  camera.getWorldPosition(origin);
  shootRaycaster.set(origin, dir);
  shootRaycaster.far = 90;
  const dinoHits = shootRaycaster.intersectObjects(AI.raycastRoots, true);
  let dinoHit = null;
  for (const h of dinoHits) {
    const d = findDinoFromObject(h.object);
    if (d && d.alive) { dinoHit = { hit: h, dino: d }; break; }
  }
  const worldHits = shootRaycaster.intersectObjects(shootWorldMeshes, false);
  const worldDist = worldHits.length ? worldHits[0].distance : Infinity;
  if (dinoHit && dinoHit.hit.distance < worldDist - 0.03) {
    const res = damageDino(dinoHit.dino, 1.0);
    flashHitMarker();
    if (res.immune) {
      showToast('子弹被霸王龙的厚皮弹开了', 'warn', 1900);
    } else if (res.killed) {
      showToast(res.name + ' 倒下了', '', 1900);
    }
    return true;
  }
  // 打在墙上时只有一声轻微碎屑（不额外广播）
  return true;
}

/* ---------------- 碰撞与楼梯 ---------------- */
function tryEnterStairs(prevX, prevZ, nx, nz) {
  for (const s of stairs) {
    if (P.level !== s.topLevel && P.level !== s.bottomLevel) continue;
    const cur = stairSample(s, nx, nz);
    const prev = stairSample(s, prevX, prevZ);
    const latLimit = s.width / 2 - STAIR_HALF_MARGIN;
    if (Math.abs(cur.lateral) > latLimit) continue;
    if (P.level === s.topLevel && prev.t < 0.02 && cur.t >= 0 && cur.t <= 1.02) {
      P.onStair = s; P.stairT = cur.t;
      P.x = nx; P.z = nz;
      P.floorY = lerp(s.yTop, s.yBottom, clamp(cur.t, 0, 1));
      return true;
    }
    if (P.level === s.bottomLevel && prev.t > 0.98 && cur.t <= 1.0 && cur.t >= -0.02) {
      P.onStair = s; P.stairT = cur.t;
      P.x = nx; P.z = nz;
      P.floorY = lerp(s.yTop, s.yBottom, clamp(cur.t, 0, 1));
      return true;
    }
  }
  return false;
}

function moveOnStairs(s, dx, dz) {
  const cur = stairSample(s, P.x, P.z);
  const latLimit = s.width / 2 - STAIR_HALF_MARGIN;
  const nx = P.x + dx, nz = P.z + dz;
  const smp = stairSample(s, nx, nz);
  const t = smp.t;
  const lat = clamp(smp.lateral, -latLimit, latLimit);
  // 由 (t, lateral) 重建世界坐标
  const cx = s.top.x + (s.bottom.x - s.top.x) * t + s.perpX * lat;
  const cz = s.top.z + (s.bottom.z - s.top.z) * t + s.perpZ * lat;
  P.x = cx; P.z = cz; P.stairT = clamp(t, 0, 1);
  P.floorY = lerp(s.yTop, s.yBottom, clamp(t, 0, 1));
  if (t <= 0) {
    P.level = s.topLevel; P.floorY = LEVELS[s.topLevel].base; P.onStair = null;
    P.x = s.top.x + s.dirX * s.len * t + s.perpX * lat;
    P.z = s.top.z + s.dirZ * s.len * t + s.perpZ * lat;
  } else if (t >= 1) {
    P.level = s.bottomLevel; P.floorY = LEVELS[s.bottomLevel].base; P.onStair = null;
    P.x = s.top.x + s.dirX * s.len * t + s.perpX * lat;
    P.z = s.top.z + s.dirZ * s.len * t + s.perpZ * lat;
  }
}

/* ---------------- 主更新 ---------------- */
function updatePlayer(dt) {
  const active = G.started && !G.paused && !G.dead && !G.won;
  const canAct = active && !P.hidden && !G.action;
  const prevX = P.x, prevZ = P.z;
  const prevY = P.floorY;
  if (active) updateReload(dt);

  // 通风管道很矮：走进管口附近会自动蹲下（离开后可按 Ctrl/C 起身）
  if (!P.onStair && P.level === 'B1' && P.x > -17.45 && P.x < -15.75 && P.z > -2.85 && P.z < -1.15) {
    P.crouch = true;
  }

  // —— 输入方向 ——
  let ix = 0, iz = 0;
  if (canAct) {
    if (keys.has('KeyW') || keys.has('ArrowUp')) iz += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) iz -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
  }
  const moving = (ix !== 0 || iz !== 0);
  const len = Math.hypot(ix, iz);
  const sprint = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && !P.crouch && moving && !G.action && !P.hidden;
  const gait = P.crouch ? 'crouch' : (sprint ? 'run' : 'walk');
  const speed = P.crouch ? MOVE.crouch : (sprint ? MOVE.run : MOVE.walk);

  let dx = 0, dz = 0;
  if (moving && len > 0) {
    ix /= len; iz /= len;
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
    const rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
    const wx = fx * iz + rx * ix;
    const wz = fz * iz + rz * ix;
    const wl = Math.hypot(wx, wz) || 1;
    dx = (wx / wl) * speed * dt;
    dz = (wz / wl) * speed * dt;
  }

  // —— 移动与碰撞 ——
  if (dx !== 0 || dz !== 0) {
    if (P.onStair) {
      moveOnStairs(P.onStair, dx, dz);
    } else {
      let nx = P.x + dx, nz = P.z + dz;
      // 圆 vs AABB 推出（两次迭代，处理墙角）
      const capsuleHeight = P.crouch ? MOVE.crouchHeight : MOVE.height;
      for (let i = 0; i < 2; i++) {
        const res = resolveCircle(nx, nz, MOVE.radius, P.level, false, false, P.floorY, capsuleHeight);
        nx = res.x; nz = res.z;
      }
      // 世界边界（仅地面层有意义）
      nx = clamp(nx, BOUNDS.x0, BOUNDS.x1);
      nz = clamp(nz, BOUNDS.z0, BOUNDS.z1);
      if (!tryEnterStairs(prevX, prevZ, nx, nz)) {
        P.x = nx; P.z = nz;
      }
    }
  }

  // —— 步态与脚步 ——
  const movedH = Math.hypot(P.x - prevX, P.z - prevZ);
  const movedV = Math.abs(P.floorY - prevY);
  const travelled = movedH + movedV * 0.5;
  if (active && !P.hidden && !G.action && travelled > 0.0005) {
    P.moveSpeed = damp(P.moveSpeed, speed, 12, dt);
    const stride = gait === 'run' ? 0.82 : gait === 'walk' ? 0.62 : 0.46;
    playerState.strideDist += movedH > 0.0002 ? movedH : travelled * 0.6;
    if (playerState.strideDist >= stride) {
      playerState.strideDist = 0;
      emitPlayerStep(gait, movedH);
    }
    playerState.bobPhase += dt * (gait === 'run' ? 13.5 : gait === 'walk' ? 9.0 : 6.5);
  } else {
    P.moveSpeed = damp(P.moveSpeed, 0, 14, dt);
    if (!active || P.hidden || G.action) playerState.strideDist = Math.min(playerState.strideDist, 0.6);
  }

  // —— 蹲伏眼高 ——
  const eyeTarget = P.crouch ? 1.0 : 1.65;
  P.eye = damp(P.eye, eyeTarget, 11, dt);

  // —— 视角与镜头 ——
  P.recoil = damp(P.recoil, 0, 11, dt);
  P.gunKick = damp(P.gunKick, 0, 12, dt);
  updateCamera(dt, gait, moving, sprint);

  // —— 手电与枪口闪光衰减 ——
  const flashTarget = G.flashlight ? 60 : 0;
  flashlight.intensity = damp(flashlight.intensity, flashTarget, 24, dt);
  if (muzzleLightT > 0) {
    muzzleLightT = Math.max(0, muzzleLightT - dt);
    muzzleLight.intensity = 65 * (muzzleLightT / 0.075);
    playerState.muzzleFlashT = Math.max(0, playerState.muzzleFlashT - dt);
    if (playerState.muzzleFlashT <= 0 && muzzleFlash) muzzleFlash.visible = false;
  } else if (muzzleLight.intensity !== 0) {
    muzzleLight.intensity = 0;
    if (muzzleFlash) muzzleFlash.visible = false;
  }

  // —— 互动提示 ——
  updateInteractPrompt();
}

function updateCamera(dt, gait, moving, sprint) {
  // 躲藏时的镜头混合
  playerState.hideBlend = damp(playerState.hideBlend, P.hidden ? 1 : 0, 10, dt);
  const smooth = clamp(playerState.hideBlend, 0, 1);
  const standY = P.floorY + P.eye;
  const hideY = P.hidden ? P.hidden.camY : (P.beforeHide ? standY : standY);
  const cxp = P.x, czp = P.z;
  let camX = cxp, camZ = czp, camY = standY;
  if (P.hidden) {
    camX = lerp(cxp, P.hidden.camX, smooth);
    camZ = lerp(czp, P.hidden.camZ, smooth);
    camY = lerp(standY, P.hidden.camY, smooth);
  } else if (playerState.hideBlend > 0.001 && P.beforeHide) {
    camX = cxp; camZ = czp; camY = lerp(standY, standY, smooth);
  }
  // 行走时的轻微头部起伏
  const bobAmp = P.onStair ? 0.028 : (gait === 'run' ? 0.045 : gait === 'walk' ? 0.028 : 0.014);
  const bobY = (moving && !P.hidden ? Math.abs(Math.sin(playerState.bobPhase)) * bobAmp : 0);
  const bobX = (moving && !P.hidden ? Math.cos(playerState.bobPhase) * bobAmp * 0.35 : 0);
  // 抵消躲藏过渡期间的头盔跳动
  const bobFade = 1 - smooth;
  camera.position.set(camX + bobX * bobFade, camY + bobY * bobFade, camZ);
  // 镜头倾斜与后坐力
  const strafe = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
  P.viewRoll = damp(P.viewRoll, moving && !P.hidden ? strafe * 0.012 : 0, 7, dt);
  let shakeX = 0, shakeY = 0, shakeR = 0;
  if (G.shake > 0.001) {
    const sh = Math.min(G.shake, 1.2);
    shakeX = Math.sin(G.simTime * 57.3 + 0.4) * sh * 0.022;
    shakeY = Math.sin(G.simTime * 43.1 + 1.7) * sh * 0.018;
    shakeR = Math.sin(G.simTime * 61.7 + 0.8) * sh * 0.013;
  }
  camera.rotation.y = P.yaw + shakeX;
  camera.rotation.x = clamp(P.pitch + P.recoil + shakeY, -1.5, 1.5);
  camera.rotation.z = P.viewRoll + shakeR;
  if (Sound.ready) Sound.updateListenerFromCamera(camera);

  // 第一人称手枪：呼吸 / 步行摆动 / 后坐 / 换弹时间轴
  if (viewGun) updateViewModel(dt, moving, sprint, gait);
  // UPGRADE module 4: ?debug=collision 使用第三人称审计机位，直接观察玩家胶囊与 AABB 的贴合情况
  if (G.debugCollision) {
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
    camera.position.set(P.x - fx * 3.2, P.floorY + (P.crouch ? 1.75 : 2.65), P.z - fz * 3.2);
    camera.lookAt(P.x + fx * 0.6, P.floorY + (P.crouch ? 0.6 : 0.95), P.z + fz * 0.6);
    if (Sound.ready) Sound.updateListenerFromCamera(camera);
  }
}

// UPGRADE module 3: 全部由 sin 与阻尼驱动，不用 AnimationMixer；换弹时间轴约 1.4s
function updateViewModel(dt, moving, sprint, gait) {
  if (!viewGun) return;
  if (G.debugCollision) { viewGun.visible = false; if (muzzleFlash) muzzleFlash.visible = false; return; }
  viewGun.visible = true;
  const t = G.simTime;
  const kick = clamp(P.gunKick, 0, 1.3);
  const speedN = clamp(P.moveSpeed / MOVE.run, 0, 1);
  const r = playerState.reload;
  let reloadLower = 0, magOut = 0;
  if (r.active) {
    const tt = r.t, dur = r.duration;
    reloadLower = smooth(0, 0.2, tt) * (1 - smooth(dur - 0.3, dur - 0.02, tt));
    magOut = smooth(0.24, 0.55, tt) * (1 - smooth(0.64, 0.98, tt));
  }
  const stanceLower = P.hidden ? 1 : (G.action ? 0.72 : 0);
  const lower = Math.max(stanceLower, reloadLower * 1.08);
  // 待机呼吸
  const idleX = Math.sin(t * 0.83) * 0.0018;
  const idleY = Math.sin(t * 1.55) * 0.0034;
  const idleZ = Math.sin(t * 1.1 + 0.4) * 0.0018;
  const idleRotX = Math.sin(t * 1.05 + 0.7) * 0.0045;
  const idleRotZ = Math.sin(t * 0.8) * 0.0075;
  // 行走 / 奔跑时枪身左右晃动（跑步幅度明显加大）
  const swayX = moving ? Math.cos(playerState.bobPhase) * (0.006 + 0.017 * speedN) : 0;
  const swayY = moving ? Math.abs(Math.sin(playerState.bobPhase)) * (0.004 + 0.012 * speedN) : 0;
  const swayRotZ = moving ? Math.cos(playerState.bobPhase) * (0.012 + 0.03 * speedN) : 0;
  // 开火：向后上方位移 + 上抬旋转；kick 由阻尼在约 0.15s 内回正
  const kickZ = kick * 0.075;
  const kickY = kick * 0.034;
  const kickRotX = kick * 0.09;
  const targetX = 0.25 + idleX + swayX + reloadLower * 0.018;
  const targetY = -0.255 + idleY - swayY * 0.5 - P.crouch * 0.01 + kickY - lower * 0.30;
  const targetZ = -0.62 + idleZ + kickZ + reloadLower * 0.025;
  const targetRotX = 0.02 + idleRotX + kickRotX - lower * 0.45;
  const targetRotZ = -0.035 + idleRotZ + swayRotZ + lower * 0.35;
  viewGun.position.x = damp(viewGun.position.x, targetX, 12, dt);
  viewGun.position.y = damp(viewGun.position.y, targetY, 12, dt);
  viewGun.position.z = damp(viewGun.position.z, targetZ, 16, dt);
  viewGun.rotation.x = damp(viewGun.rotation.x, targetRotX, 14, dt);
  viewGun.rotation.y = damp(viewGun.rotation.y, reloadLower * 0.08, 12, dt);
  viewGun.rotation.z = damp(viewGun.rotation.z, targetRotZ, 12, dt);
  // 套筒后坐、弹匣下移再上移（独立零件）
  if (viewSlide) viewSlide.position.z = damp(viewSlide.position.z, kick * 0.035, 30, dt);
  if (viewMagazine) {
    viewMagazine.position.y = damp(viewMagazine.position.y, -magOut * 0.19, 22, dt);
    viewMagazine.rotation.x = damp(viewMagazine.rotation.x, magOut * 0.16, 14, dt);
  }
}

function resetViewModelPose() {
  cancelReload();
  if (viewSlide) viewSlide.position.z = 0;
  if (viewMagazine) { viewMagazine.position.y = 0; viewMagazine.rotation.x = 0; }
  if (viewGun) {
    viewGun.position.set(0.25, -0.255, -0.62);
    viewGun.rotation.set(0.02, 0, -0.035);
  }
  if (muzzleFlash) muzzleFlash.visible = false;
}
