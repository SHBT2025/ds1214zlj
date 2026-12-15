/* =====================================================================
   60 互动 / 任务状态机 / 检查点 / 主循环 / 启动流程
   ===================================================================== */
let AI_ENABLED = true;
let lastFrameTime = performance.now();

function setCheckpoint(x, z, level, yaw, pitch, label) {
  G.checkpoint = { x, z, level, yaw, pitch, ammo: G.ammo, mag: G.mag, label };
}

function setPlayerPose(pose) {
  P.x = pose.x; P.z = pose.z;
  P.level = pose.level;
  P.floorY = LEVELS[pose.level].base;
  P.yaw = pose.yaw; P.pitch = pose.pitch;
  P.eye = 1.65; P.crouch = false; P.onStair = null; P.stairT = 0;
  P.hidden = null; P.beforeHide = null; P.moveSpeed = 0; P.recoil = 0; P.gunKick = 0; P.viewRoll = 0;
  playerState.hideBlend = 0; playerState.strideDist = 0; playerState.muzzleFlashT = 0;
  playerState.reload.active = false; playerState.reload.t = 0;
  resetViewModelPose();
  refreshHiddenState();
  camera.position.set(P.x, P.floorY + P.eye, P.z);
  camera.rotation.set(P.pitch, P.yaw, 0);
}

/* ---------------- 互动提示 ---------------- */
function interactionLabel(it) {
  // 电力 / 无线电 / 弹药 / 发电机线索属于阶段 3 才开放的任务系统
  if (STAGE < 3 && (it.type === 'power' || it.type === 'radio' || it.type === 'ammo' || it.type === 'clue')) return null;
  switch (it.type) {
    case 'hide':
      return { type: 'hide', label: it.spot.type === 'locker' ? '躲进储物柜' : '躲到' + it.spot.label, cls: 'hide-spot' };
    case 'power':
      if (G.power) return null;
      return { type: 'power', label: '合上隔离开关 · 启动备用电源', cls: '' };
    case 'radio':
      if (G.radioDone) return null;
      if (!G.power) return { type: 'radio', label: '检查无线电 · 没有电力', cls: 'locked' };
      return { type: 'radio', label: '使用无线电发送求援信号', cls: '' };
    case 'ammo':
      if (G.ammoPickupTaken) return null;
      return { type: 'ammo', label: '拾取手枪弹匣 +4', cls: '' };
    case 'clue':
      if (G.power) return null;
      return { type: 'clue', label: '检查发电机组', cls: '' };
    default: return null;
  }
}

function findInteraction() {
  if (G.action) return null;
  if (P.hidden) return { type: 'leave', label: '离开藏身处', cls: 'hide-spot' };
  if (P.onStair) return null;
  const cp = Math.cos(P.pitch);
  const fx = -Math.sin(P.yaw) * cp, fy = Math.sin(P.pitch), fz = -Math.cos(P.yaw) * cp;
  const eyeY = P.floorY + P.eye;
  let best = null, bestScore = Infinity;

  for (const d of doors) {
    if (d.level !== P.level) continue;
    const dx = d.center.x - P.x, dy = d.yBase + 1.15 - eyeY, dz = d.center.z - P.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > 2.6) continue;
    const dot = dist > 0.001 ? (dx * fx + dy * fy + dz * fz) / dist : 1;
    if (dot < 0.08 && dist > 1.1) continue;
    let label, cls = '';
    if (STAGE < 2) { label = '当前阶段仅开放大厅 · 后续阶段解锁更多区域'; cls = 'locked'; }
    else if (d.locked) { label = '门禁无电 · 需要启动备用电源'; cls = 'locked'; }
    else label = d.open ? '关门' : '开门';
    const score = dist + (1 - dot) * 1.3 - 0.08;
    if (score < bestScore) { bestScore = score; best = { type: 'door', ref: d, label, cls, score }; }
  }
  for (const it of interactables) {
    if (it.level !== P.level) continue;
    const dx = it.x - P.x, dy = (it.y !== undefined ? it.y : LEVELS[it.level].base + 1.1) - eyeY, dz = it.z - P.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > it.radius) continue;
    const dot = dist > 0.001 ? (dx * fx + dy * fy + dz * fz) / dist : 1;
    if (dot < 0.04 && dist > 1.25) continue;
    const info = interactionLabel(it);
    if (!info) continue;
    let score = dist + (1 - dot) * 1.4;
    if (it.type === 'radio' || it.type === 'power') score -= 0.25;
    if (it.type === 'hide' && P.onStair) continue;
    if (score < bestScore) {
      bestScore = score;
      best = { type: info.type || it.type, ref: it, label: info.label, cls: info.cls || '', score };
    }
  }
  return best;
}

function updateInteractPrompt() {
  const active = G.started && !G.paused && !G.dead && !G.won;
  if (!active || G.action || P.hidden) {
    if (active && P.hidden) {
      G.currentInteraction = { type: 'leave', label: '离开藏身处', cls: 'hide-spot' };
      showPrompt('离开藏身处', 'hide-spot');
    } else {
      G.currentInteraction = null;
      hidePrompt();
    }
    return;
  }
  const cand = findInteraction();
  G.currentInteraction = cand;
  if (cand) showPrompt(cand.label, cand.cls);
  else hidePrompt();
}

/* ---------------- 门 ---------------- */
function toggleDoor(door) {
  if (STAGE < 2) {
    Sound.playDeny();
    showToast('当前阶段仅开放大厅 · 多房间将在阶段 2 开放', 'warn', 2200);
    return;
  }
  if (door.locked) {
    Sound.playDeny();
    showToast('门禁没有电 — 需要启动备用电源', 'warn', 2200);
    return;
  }
  door.open = !door.open;
  const pos = { x: door.center.x, y: door.yBase + 1.1, z: door.center.z };
  Sound.playDoor(pos, door.open);
  emitNoise(pos, 8.5, 'door', { level: door.level, label: door.open ? '开门声' : '关门声' });
}

/* ---------------- 常规互动 ---------------- */
function doInteract() {
  if (!G.started || G.paused || G.dead || G.won) return;
  if (G.action) { cancelAction(); return; }
  if (P.hidden) { exitHide(); return; }
  const cand = findInteraction();
  if (!cand) return;
  switch (cand.type) {
    case 'door':
      toggleDoor(cand.ref);
      break;
    case 'hide':
      enterHide(cand.ref.spot);
      break;
    case 'power':
      if (!G.power) startAction('power');
      break;
    case 'radio':
      if (!G.power) {
        Sound.playDeny();
        showToast('无线电没有电力 — 先去配电小楼地下室启动备用电源', 'warn', 2600);
      } else if (!G.radioDone) {
        startAction('radio');
      }
      break;
    case 'ammo':
      if (!G.ammoPickupTaken) {
        G.ammoPickupTaken = true;
        G.ammo += 4;
        updateAmmoHud();
        Sound.playPickup();
        showToast('拾取手枪弹匣 +4', '', 1900);
      }
      break;
    case 'clue':
      showToast('主发电机没有反应。隔离开关在庭院外配电小楼的地下室里。', '', 3600);
      break;
  }
}

/* ---------------- 持续动作（发电机 / 无线电） ---------------- */
function startAction(type) {
  if (G.action) return;
  cancelReload();
  G.action = {
    type, t: 0,
    duration: type === 'power' ? 2.9 : 2.6,
    label: type === 'power' ? '正在合上隔离开关，启动备用电源' : '正在发送求援信号'
  };
  P.moveSpeed = 0; playerState.strideDist = 0;
  hidePrompt();
  if (type === 'power') {
    Sound.playGeneratorCrank(G.action.duration);
  } else {
    Sound.startRadioStatic();
    emitNoise({ x: P.x, y: P.floorY + 1.3, z: P.z }, 13, 'radio', { level: P.level });
  }
  showProgress(G.action.label, 0);
}

function cancelAction() {
  if (!G.action) return;
  if (G.action.type === 'radio') Sound.stopRadioStatic(false);
  G.action = null;
  hideProgress();
  showToast('已中止', '', 1400);
}

function updateAction(dt) {
  if (!G.action) { hideProgress(); return; }
  const a = G.action;
  a.t += dt;
  const pct = clamp(a.t / a.duration, 0, 1);
  showProgress(a.label, pct);
  if (pct >= 1) completeAction();
}

function completeAction() {
  const a = G.action;
  if (!a) return;
  G.action = null;
  hideProgress();
  if (a.type === 'power') {
    G.power = true;
    G.powerRamp = 0.0001;
    if (generatorModel) generatorModel.led.material.color.setHex(0x6ef0a8);
    if (powerBreakerModel) {
      powerBreakerModel.on = true;
      powerBreakerModel.led.material.color.setHex(0x6ef0a8);
      powerBreakerModel.lever.rotation.z = 0.55;
    }
    const unlocked = unlockPowerDoors();
    if (unlocked) Sound.playUnlock();
    setObjective('radio');
    setCheckpoint(P.x, P.z, P.level, P.yaw, P.pitch, '配电小楼地下室');
    emitNoise({ x: P.x, y: P.floorY + 1.1, z: P.z }, 55, 'generator', { level: P.level, label: '发电机轰鸣' });
    showToast('备用电源已启动 · 主楼部分照明恢复，屋顶门禁已通电', 'good', 3600);
  } else if (a.type === 'radio') {
    G.radioDone = true;
    G.evacReady = true;
    Sound.stopRadioStatic(true);
    setObjective('roof');
    setCheckpoint(P.x, P.z, P.level, P.yaw, P.pitch, P.level === 'F2' ? '计算机房' : '控制室');
    showToast('求援信号已发送 · 前往屋顶直升机停机坪', 'good', 3600);
  }
}

/* ---------------- 死亡与重生 ---------------- */
function killPlayer(cause = 'raptor') {
  if (G.dead || G.won || G.godMode || !G.started) return;
  cancelReload();
  G.dead = true;
  G.deadTimer = 2.75;
  G.deaths++;
  G.threat = 1;
  G.shake = 1;
  keys.clear();
  if (G.action) {
    if (G.action.type === 'radio') Sound.stopRadioStatic(false);
    G.action = null;
  }
  hideProgress(); hidePrompt();
  P.moveSpeed = 0; playerState.hideBlend = 0;
  const title = cause === 'trex' ? '你被霸王龙咬碎了' : '你被迅猛龙撕碎了';
  const sub = cause === 'trex'
    ? '大地在脚下震动。你甚至没来得及回头。'
    : '黑暗里传来一声短促的嘶吼，然后一切归于寂静。';
  Sound.playRoar(cause === 'trex' ? 'trex' : 'raptor', { x: P.x, y: P.floorY + 1.4, z: P.z }, 0.02);
  showDead(title, sub);
  flashDamage(1);
}

function respawnAtCheckpoint() {
  const cp = G.checkpoint;
  G.dead = false; G.deadTimer = 0;
  hideDead();
  keys.clear();
  if (G.action) {
    if (G.action.type === 'radio') Sound.stopRadioStatic(false);
    G.action = null;
  }
  hideProgress();
  G.ammo = cp.ammo;
  G.mag = cp.mag !== undefined ? clamp(cp.mag, 0, G.ammo) : Math.min(G.ammo, GUN.magSize);
  updateAmmoHud();
  G.threat = 0; G.shake = 0;
  setPlayerPose({ x: cp.x, z: cp.z, level: cp.level, yaw: cp.yaw, pitch: cp.pitch });
  resetDinosForRespawn();
  Sound.stopRadioStatic(false);
  Sound.setTension(0);
  if (G.testMode) {
    G.paused = false;
    dom.overlayPause.classList.add('hidden');
  } else if (document.pointerLockElement === dom.canvas) {
    G.paused = false;
    dom.overlayPause.classList.add('hidden');
  } else {
    G.paused = true;
    dom.overlayPause.classList.remove('hidden');
  }
  showToast('已返回检查点 · ' + cp.label, '', 2300);
}

/* ---------------- 通关 ---------------- */
function winGame() {
  if (G.won) return;
  G.won = true; G.paused = false;
  G.action = null;
  hideProgress(); hidePrompt();
  keys.clear();
  Sound.stopRadioStatic(false);
  Sound.setTension(0);
  Sound.playHelicopter(10);
  dom.hud.classList.add('hidden');
  showWin();
  if (document.pointerLockElement) document.exitPointerLock();
}

/* ---------------- 任务推进 ---------------- */
function updateMission(dt) {
  if (STAGE < 3) return; // 任务状态机从阶段 3 开始启用
  if (G.power) G.powerRamp = Math.min(1, G.powerRamp + dt / 2.2);
  // 通电后返回主楼 → 更新大厅检查点
  if (G.objective === 'radio' && G.power && !G.radioDone && !G.returnCheckpointDone &&
      P.level === 'F1' && isInsideMain(P.x, P.z)) {
    G.returnCheckpointDone = true;
    setCheckpoint(0, 9.2, 'F1', Math.PI, -0.02, '主楼大厅');
    showToast('检查点已更新 · 主楼大厅', '', 2100);
  }
  // 到达屋顶停机坪：需要先发送求援信号
  if (G.radioDone && G.power && !G.won && P.level === 'ROOF' && !P.onStair) {
    const d = Math.hypot(P.x - (-3.5), P.z - 0.5);
    if (d < 2.35) winGame();
  }
}

/* ---------------- 威胁 / 心跳 / 闪电 ---------------- */
function updateThreat(dt) {
  let target = 0;
  if (AI.anyChasing) target = 1;
  else {
    let sus = 0;
    for (const r of AI.raptors) {
      if (!r.alive) continue;
      let s = (r.detect || 0) * 0.7;
      if (r.state === 'INVESTIGATE') s = Math.max(s, 0.38 + (r.detect || 0) * 0.3);
      if (r.state === 'SEARCH') s = Math.max(s, 0.52 + (r.detect || 0) * 0.25);
      sus = Math.max(sus, s);
    }
    const t = AI.trex;
    if (t) {
      if (t.state === 'SIEGE') sus = Math.max(sus, 0.65);
      else if (t.state === 'INVESTIGATE') sus = Math.max(sus, 0.45);
      else if (t.detect > 0.25) sus = Math.max(sus, t.detect * 0.6);
    }
    target = clamp(sus, 0, 0.88);
  }
  G.threat = damp(G.threat, target, 1.7, dt);
  Sound.setTension(G.threat);
  if (G.threat > 0.35 && Sound.ready && G.simTime - Sound.heartLast > lerp(1.2, 0.56, clamp(G.threat, 0, 1))) {
    Sound.heartLast = G.simTime;
    Sound.playHeartbeat(clamp(0.4 + G.threat * 0.6, 0, 1));
  }
  // 闪电与雷声（纯氛围）
  G.lightningT -= dt;
  if (G.lightningT <= 0) {
    G.lightningT = 24 + RND() * 26;
    G.lightningFlash = 1;
    Sound.playThunder();
  }
}

/* ---------------- 视觉更新（灯光、树、停机坪信标、闪电） ---------------- */
function updateVisuals(dt) {
  const pf = G.power ? smooth(0, 1, G.powerRamp) : 0;
  G.shake = Math.max(0, G.shake - dt * 2.3);
  G.lightningFlash = Math.max(0, G.lightningFlash - dt * 4.0);
  dom.lightning.style.opacity = String(clamp(G.lightningFlash * 0.55, 0, 0.55));
  hemiLight.intensity = BASE_HEMI * (1 + G.lightningFlash * 1.25);
  moonLight.intensity = BASE_MOON * (1 + G.lightningFlash * 3.6);
  scene.fog.density = 0.0165 + Math.sin(G.visualTime * 0.07) * 0.0012;
  updateFixtures(dt, G.visualTime, pf);
  updateMonitorFlicker(G.visualTime, pf);
  updateTreeSway(G.visualTime);
  updateVolumetricBeams(G.visualTime, pf);

  // 停机坪信标 / 地面灯：发送求援后才点亮
  if (G.radioDone) {
    const pulse = 0.65 + 0.35 * Math.sin(G.visualTime * 3.1);
    helipadBeacon.intensity = 14 + 13 * pulse;
    if (helipadMarkers[0]) helipadMarkers[0].color.setHex((Math.sin(G.visualTime * 2.7) > -0.3) ? 0x79e7aa : 0x22523d);
    if (helipadMarkers[1]) helipadMarkers[1].color.setHex(0x79e7aa);
  } else {
    helipadBeacon.intensity = 0;
    if (helipadMarkers[0]) helipadMarkers[0].color.setHex(0x665628);
    if (helipadMarkers[1]) helipadMarkers[1].color.setHex(0x2c271b);
  }
  // 配电小楼应急灯的呼吸闪烁（未通电时更明显）
  const shedPulse = 0.86 + 0.14 * Math.sin(G.visualTime * 2.2);
  for (const f of fixtures) {
    if (f.light && (f.id === 'shedLamp' || f.id === 'porchLamp')) f.light.intensity *= shedPulse;
  }
  updateCollisionDebug();
}

/* ---------------- 每帧游戏逻辑 ---------------- */
function updateGame(dt) {
  G.simTime += dt;
  G.playTime += dt;
  updateAction(dt);
  updateDoors(dt);
  updatePlayer(dt);
  if (G.dead) return;
  if (AI_ENABLED) updateAI(dt);
  if (G.dead) return;
  updateMission(dt);
  if (G.won) return;
  updateThreat(dt);
  // 发电机低吼：靠近主楼地下室电源室时更清晰
  let genTarget = 0;
  if (G.power) {
    const gd = Math.hypot(P.x + 12.3, (P.floorY + 1.0) + 2.9, P.z + 8.4);
    genTarget = clamp(1 - gd / 50, 0, 1) * clamp(0.35 + 0.65 * G.powerRamp, 0, 1);
  }
  Sound.update(dt, genTarget);
  Sound.updateCreatureLoops(AI.raptors, AI.trex);
}

/* ---------------- 主循环 ---------------- */
function animate(now) {
  requestAnimationFrame(animate);
  const raw = (now - lastFrameTime) / 1000;
  lastFrameTime = now;
  const dt = clamp(isFinite(raw) ? raw : 0, 0, 0.05);
  if (!G.ready) return;
  if (G.started && !G.paused && !G.dead && !G.won) {
    G.visualTime += dt;
    updateGame(dt);
  } else {
    G.visualTime += dt;
    if (G.dead) {
      G.deadTimer -= dt;
      if (G.deadTimer <= 0) respawnAtCheckpoint();
    }
  }
  updateVisuals(dt);
  updateHud();
  renderFrame();
}

/* ---------------- 开始 / 暂停 / 指针锁定 ---------------- */
function requestGamePointerLock() {
  if (G.testMode || G.compatMode) {
    G.paused = false;
    dom.overlayPause.classList.add('hidden');
    return;
  }
  G.lockSeq = (G.lockSeq || 0) + 1;
  const seq = G.lockSeq;
  try {
    const ret = dom.canvas.requestPointerLock();
    if (ret && typeof ret.catch === 'function') ret.catch(() => { if (G.lockSeq === seq) onPointerLockFail(); });
  } catch (err) {
    if (G.lockSeq === seq) onPointerLockFail();
  }
  // 某些浏览器/嵌入环境既不授权也不报错：稍等片刻仍没有锁定就切换兼容模式
  setTimeout(() => {
    if (G.lockSeq === seq && G.started && !G.compatMode && !G.won && !G.dead && document.pointerLockElement !== dom.canvas) {
      onPointerLockFail();
    }
  }, 650);
}
function onPointerLockFail() {
  if (!G.started || G.won || G.dead) return;
  G.lockSeq = (G.lockSeq || 0) + 1;
  if (!G.compatMode) {
    // 浏览器拒绝指针锁定时自动切换到兼容模式：鼠标可点按钮，按住右键拖动环视
    G.compatMode = true;
    G.paused = false;
    keys.clear();
    dom.overlayPause.classList.add('hidden');
    dom.app.classList.add('compat');
    showToast('鼠标指针锁定不可用 · 已切换兼容模式：按住右键拖动环视', '', 5200);
  } else {
    // 兼容模式下的迟到错误事件：忽略即可
    G.paused = false;
    dom.overlayPause.classList.add('hidden');
  }
}
function onPointerLockChange() {
  const locked = document.pointerLockElement === dom.canvas;
  input.locked = locked;
  if (!G.started || G.won) return;
  if (locked) {
    G.lockSeq = (G.lockSeq || 0) + 1;
    G.paused = false;
    dom.overlayPause.classList.add('hidden');
    Sound.resume();
  } else if (!G.dead && !G.compatMode) {
    G.paused = true;
    dom.overlayPause.classList.remove('hidden');
    keys.clear();
  }
}

function startGame() {
  if (G.started) return;
  G.started = true;
  G.startedAt = performance.now();
  G.paused = false;
  keys.clear();
  Sound.init();
  Sound.resume();
  dom.overlayStart.classList.add('hidden');
  dom.loading.classList.add('hidden');
  dom.hud.classList.remove('hidden');
  dom.overlayPause.classList.add('hidden');
  if (G.testMode || G.compatMode) {
    G.paused = false;
  } else {
    G.paused = true;
    requestGamePointerLock();
  }
}

function bindUI() {
  document.getElementById('btn-start').addEventListener('click', (e) => {
    e.stopPropagation();
    startGame();
  });
  dom.overlayPause.addEventListener('click', () => {
    if (G.started && !G.won && !G.dead) requestGamePointerLock();
  });
  document.getElementById('btn-restart').addEventListener('click', () => location.reload());
  document.addEventListener('pointerlockchange', onPointerLockChange);
  document.addEventListener('pointerlockerror', onPointerLockFail);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) keys.clear();
  });
}

/* ---------------- 初始状态 ---------------- */
function resetPlayerToStart() {
  const startYaw = STAGE === 1 ? 0 : Math.PI;
  G.ammo = 4; G.mag = 4; G.shotsFired = 0; G.deaths = 0; G.ammoPickupTaken = false;
  setCheckpoint(0, 9.2, 'F1', startYaw, -0.02, '大厅');
  setPlayerPose({ x: 0, z: 9.2, level: 'F1', yaw: startYaw, pitch: -0.02 });
  G.objective = STAGE === 1 ? 'stage1' : STAGE === 2 ? 'stage2' : 'power';
  setObjective(G.objective, false);
  // 阶段 2 还没有供电任务，因此屋顶楼梯间的门禁默认解开，保证整栋楼都可以探索
  if (STAGE === 2) {
    for (const d of doors) if (d.locked === 'power') { d.locked = null; if (d.ledMat) d.ledMat.color.setHex(0x64e6a4); }
  }
  G.power = false; G.powerRamp = 0; G.radioDone = false; G.evacReady = false;
  G.returnCheckpointDone = false; G.action = null; G.threat = 0; G.shake = 0;
  G.dead = false; G.won = false; G.paused = false; G.deadTimer = 0;
  G.playTime = 0; G.simTime = 0; G.visualTime = 0; G.lightningT = 24 + RND() * 8; G.lightningFlash = 0;
  updateAmmoHud();
  hideProgress(); hidePrompt(); hideDead();
  refreshHiddenState();
}

/* ---------------- 分阶段界面文案 ---------------- */
function applyStageUI() {
  const brief = document.querySelector('.brief');
  const rule = document.querySelector('.rule-line');
  const btnSpan = document.querySelector('#btn-start span');
  const gunRow = document.getElementById('ctrl-gun');
  const reloadRow = document.getElementById('ctrl-reload');
  const footnote = document.querySelector('.footnote');
  if (gunRow) gunRow.style.display = STAGE < 3 ? 'none' : '';
  if (reloadRow) reloadRow.style.display = STAGE < 3 ? 'none' : '';
  if (STAGE === 1) {
    document.title = '侏罗纪：静默撤离 · 阶段 1';
    brief.innerHTML = '昏暗的大厅里只有应急灯与手电的光。先在游客中心大厅里走动，熟悉移动、环视、蹲伏与手电。<br>更多房间、恐龙与任务将在后续阶段加入。';
    rule.textContent = '阶段 1 · 场景原型：主楼外观、程序化大厅与第一人称控制器。';
    btnSpan.textContent = '进入大厅';
    footnote.textContent = '单文件原型 · 阶段 1 / 4 · 全程序化生成';
  } else if (STAGE === 2) {
    document.title = '侏罗纪：静默撤离 · 阶段 2';
    brief.innerHTML = '主楼的地下室、一楼、二楼与走廊已经开放。迅猛龙在楼内巡逻，它们会看见你。<br>蹲下、关闭手电、躲进柜子或桌下，或者用门阻断它们的视线。';
    rule.textContent = '阶段 2 · 多房间与视觉巡逻：本阶段迅猛龙只依靠视觉锥发现玩家，还没有枪声与听觉系统。';
    btnSpan.textContent = '开始潜行';
    footnote.textContent = '单文件原型 · 阶段 2 / 4 · 全程序化生成';
  } else if (STAGE === 3) {
    document.title = '侏罗纪：静默撤离 · 阶段 3';
    brief.innerHTML = '备用电源、无线电与屋顶撤离流程已经就绪；迅猛龙会听、会看，也会被枪声引来。<br>找到电力，发送求援信号，然后活着抵达屋顶停机坪。';
    rule.textContent = '阶段 3 · 完整感知与任务：声音会引来它们，关上的门可以暂时阻断视线。';
    btnSpan.textContent = '进入园区';
    footnote.textContent = '单文件原型 · 阶段 3 / 4 · 全程序化生成';
  }
  if (STAGE < 4) dom.app.classList.add('stage-build');
}

/* ---------------- 测试接口（仅在 ?test=1 时暴露） ---------------- */
function setupTestApi() {
  window.__JP = {
    start: startGame,
    getState() {
      return {
        started: G.started, paused: G.paused, dead: G.dead, won: G.won, objective: G.objective, postfx: G.postfx,
        power: G.power, radioDone: G.radioDone, evacReady: G.evacReady, ammo: G.ammo, mag: G.mag, reserve: Math.max(0, G.ammo - G.mag),
        reload: playerState.reload.active ? { t: +playerState.reload.t.toFixed(2), duration: playerState.reload.duration } : null,
        shots: G.shotsFired, deaths: G.deaths, playTime: G.playTime, flashlight: G.flashlight, god: !!G.godMode, aiEnabled: AI_ENABLED,
        action: G.action ? { type: G.action.type, t: G.action.t, duration: G.action.duration } : null,
        player: { x: P.x, y: P.floorY, z: P.z, level: P.level, yaw: P.yaw, pitch: P.pitch, crouch: P.crouch, hidden: P.hidden ? P.hidden.id : null, onStair: P.onStair ? P.onStair.id : null, moveSpeed: P.moveSpeed, eye: P.eye },
        prompt: G.currentInteraction ? { type: G.currentInteraction.type, label: G.currentInteraction.label } : null,
        checkpoint: Object.assign({}, G.checkpoint),
        dinos: AI.raptors.map(r => ({ id: r.id, alive: r.alive, state: r.state, x: +r.x.toFixed(2), y: +r.y.toFixed(2), z: +r.z.toFixed(2), level: r.level, detect: +r.detect.toFixed(2), heading: +r.heading.toFixed(2), pathLen: r.path ? r.path.length : 0, pathIdx: r.pathIdx, doorWait: +r.doorWait.toFixed(2) })),
        trex: AI.trex ? { state: AI.trex.state, x: +AI.trex.x.toFixed(2), z: +AI.trex.z.toFixed(2), heading: +AI.trex.heading.toFixed(2), detect: +AI.trex.detect.toFixed(2), portal: AI.trex.portal ? AI.trex.portal.id : null, lostT: +AI.trex.lostT.toFixed(2), lostPortalT: +AI.trex.lostPortalT.toFixed(2), pathLen: AI.trex.path ? AI.trex.path.length : 0 } : null,
        doors: doors.map(d => ({ id: d.id, open: d.open, amount: +d.amount.toFixed(2), locked: d.locked })),
        stats: window.__JP.stats || null,
        threat: G.threat
      };
    },
    teleport(x, z, level = 'F1', yaw = 0, pitch = 0) {
      if (G.dead) { G.dead = false; G.deadTimer = 0; hideDead(); }
      if (G.action) { G.action = null; hideProgress(); }
      setPlayerPose({ x, z, level, yaw, pitch });
      hidePrompt();
    },
    look(yaw, pitch) { P.yaw = yaw; if (pitch !== undefined) P.pitch = clamp(pitch, -1.45, 1.45); },
    interact() { doInteract(); },
    fire() { return fireWeapon(); },
    setAi(v) { AI_ENABLED = !!v; },
    setPostfx(v) { G.postfx = !!v; },
    setDebugCollision(v) { setCollisionDebug(v); return !!G.debugCollision; },
    collisionInfo() {
      return {
        enabled: !!G.debugCollision, built: !!COLLISION_DEBUG.root,
        staticBoxes: COLLISION_DEBUG.staticBoxes, doorBoxes: COLLISION_DEBUG.doorBoxes,
        total: COLLISION_DEBUG.staticBoxes + COLLISION_DEBUG.doorBoxes, audit: collisionAudit()
      };
    },
    auditCollision() { return collisionAudit(); },
    audioInfo() {
      const loopInfo = (l) => l ? { gain: +l.g.gain.value.toFixed(4), freq: +l.bp.frequency.value.toFixed(0) } : null;
      return {
        ready: Sound.ready,
        contextState: Sound.ctx ? Sound.ctx.state : null,
        hrtf: !!(Sound.ctx && Sound.ctx.createPanner),
        counts: Object.assign({}, Sound.debugCounts),
        raptorLoops: Array.from(Sound.dinoLoops.raptors.entries()).map(([id, l]) => Object.assign({ id }, loopInfo(l))),
        trexLoop: loopInfo(Sound.dinoLoops.trex)
      };
    },
    gunInfo() {
      if (!viewGun) return null;
      let parts = 0; const materials = {};
      viewGun.traverse((o) => {
        if (!o.isMesh) return;
        parts++;
        const m = o.material;
        materials[m.type] = (materials[m.type] || 0) + 1;
      });
      const metalMat = viewGun.children.find(c => c.isMesh && c.material && c.material.type === 'MeshStandardMaterial')?.material;
      return {
        parts, materials, metalness: metalMat ? metalMat.metalness : null, roughness: metalMat ? metalMat.roughness : null,
        slideZ: viewSlide ? +viewSlide.position.z.toFixed(4) : null,
        magY: viewMagazine ? +viewMagazine.position.y.toFixed(4) : null,
        gunX: +viewGun.position.x.toFixed(4), gunY: +viewGun.position.y.toFixed(4), gunZ: +viewGun.position.z.toFixed(4),
        rotX: +viewGun.rotation.x.toFixed(4), rotY: +viewGun.rotation.y.toFixed(4), rotZ: +viewGun.rotation.z.toFixed(4),
        reload: playerState.reload.active, reloadT: +playerState.reload.t.toFixed(2)
      };
    },
    addAmmo(n = 4) { G.ammo += n; updateAmmoHud(); return { ammo: G.ammo, mag: G.mag, reserve: Math.max(0, G.ammo - G.mag) }; },
    setPostFXParams(o = {}) {
      if (o.ssao && composerSSAO) {
        if (o.ssao.enabled !== undefined) composerSSAO.enabled = !!o.ssao.enabled;
        if (o.ssao.kernelRadius !== undefined) composerSSAO.kernelRadius = o.ssao.kernelRadius;
        if (o.ssao.minDistance !== undefined) composerSSAO.minDistance = o.ssao.minDistance;
        if (o.ssao.maxDistance !== undefined) composerSSAO.maxDistance = o.ssao.maxDistance;
        if (o.ssao.output !== undefined) composerSSAO.output = o.ssao.output;
      }
      if (o.bloom && composerBloom) {
        if (o.bloom.enabled !== undefined) composerBloom.enabled = !!o.bloom.enabled;
        if (o.bloom.strength !== undefined) composerBloom.strength = o.bloom.strength;
        if (o.bloom.radius !== undefined) composerBloom.radius = o.bloom.radius;
        if (o.bloom.threshold !== undefined) composerBloom.threshold = o.bloom.threshold;
      }
      if (o.smaa !== undefined && composerSMAA) composerSMAA.enabled = !!o.smaa;
    },
    setGod(v) { G.godMode = !!v; },
    noise(radius = 58, type = 'gunshot') { emitNoise({ x: P.x, y: P.floorY + 1.5, z: P.z }, radius, type, { level: P.level }); },
    kill(cause = 'raptor') { killPlayer(cause); },
    fastForwardAction() { if (G.action) G.action.t = G.action.duration - 0.02; },
    setPower(p = true) {
      if (p) { G.power = true; G.powerRamp = 1; unlockPowerDoors(); setObjective('radio', false); }
    },
    setRadio() {
      G.radioDone = true; G.evacReady = true; G.power = true; G.powerRamp = 1; setObjective('roof', false);
    },
    step(seconds, dt = 0.05) {
      let left = Math.max(0, seconds), guard = 0;
      while (left > 1e-6 && guard++ < 20000) {
        const d = Math.min(dt, left); left -= d;
        if (G.dead) {
          G.deadTimer -= d;
          if (G.deadTimer <= 0) respawnAtCheckpoint();
        } else if (G.started && !G.paused && !G.won) {
          G.visualTime += d;
          updateGame(d);
        } else break;
        if (G.won) break;
      }
      updateVisuals(0);
      return { simTime: +G.simTime.toFixed(2), dead: G.dead, won: G.won };
    },
    info() {
      return {
        calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures,
        programs: renderer.info.programs ? renderer.info.programs.length : -1,
        sceneChildren: scene.children.length,
        autoReset: renderer.info.autoReset, shadowEnabled: renderer.shadowMap.enabled
      };
    },
    renderDiagnostics() {
      let meshes = 0, visibleMeshes = 0, shadowCasters = 0, lines = 0, bones = 0;
      scene.traverse((o) => {
        if (o.isMesh) { meshes++; if (o.visible) visibleMeshes++; if (o.castShadow) shadowCasters++; }
        if (o.isLineSegments) lines++;
        if (o.isBone) bones++;
      });
      return { info: this.info(), meshes, visibleMeshes, shadowCasters, lines, bones, autoReset: renderer.info.autoReset };
    },
    postInfo() {
      return {
        enabled: G.postfx,
        passes: composer ? composer.passes.map(p => p.constructor.name + ':' + (p.enabled ? 1 : 0)) : [],
        environment: !!scene.environment,
        environmentIntensity: scene.environmentIntensity,
        exposure: renderer.toneMappingExposure,
        antialias: renderer.getContext().getContextAttributes().antialias,
        shadowType: renderer.shadowMap.type,
        shadowTypeName: renderer.shadowMap.type === THREE.PCFSoftShadowMap ? 'PCFSoftShadowMap' :
          renderer.shadowMap.type === THREE.PCFShadowMap ? 'PCFShadowMap' :
          renderer.shadowMap.type === THREE.VSMShadowMap ? 'VSMShadowMap' : 'BasicShadowMap',
        beams: BEAMS.length,
        beamOpacities: BEAMS.map(b => +b.mat.uniforms.uOpacity.value.toFixed(3))
      };
    },
    rigInfo() {
      const info = (dino) => {
        let bones = 0, meshes = 0, normalMaps = 0, roughnessMaps = 0;
        const boneNames = [];
        dino.root.traverse((o) => {
          if (o.isBone) { bones++; boneNames.push(o.name); }
          if (o.isMesh) {
            meshes++;
            if (o.material && o.material.normalMap) normalMaps++;
            if (o.material && o.material.roughnessMap) roughnessMaps++;
          }
        });
        return { id: dino.id, kind: dino.kind, bones, meshes, normalMaps, roughnessMaps, footsteps: dino.footsteps || 0, boneNames };
      };
      return { raptors: AI.raptors.map(info), trex: AI.trex ? info(AI.trex) : null };
    },
    placeTrex(x, z, heading = 0, wait = 9999) {
      const t = AI.trex;
      if (!t) return;
      t.x = x; t.z = z; t.heading = heading; t.desiredHeading = heading;
      t.path = null; t.pathDone = false; t.state = 'PATROL'; t.wait = wait; t.detect = 0;
      animateDino(t, 0.016, 0, 0);
      return { x: t.x, z: t.z };
    },
    placeRaptor(id, x, z, level = 'F1', heading = 0, wait = 9999) {
      const r = AI.raptors.find(q => q.id === id);
      if (!r) return null;
      r.x = x; r.z = z; r.y = LEVELS[level].base; r.level = level;
      r.heading = heading; r.desiredHeading = heading;
      r.path = null; r.pathDone = false; r.detect = 0; r.state = 'PATROL'; r.alive = true; r.hp = 2; r.wait = wait;
      animateDino(r, 0.016, 0, 0);
      return { x: r.x, y: r.y, z: r.z, level: r.level };
    },
    navCheck() {
      const issues = [];
      const rp = (r) => {
        const start = graphNearest(NAV.raptor, r.spawn.x, r.spawn.y, r.spawn.z, r.spawn.level, 0.25);
        for (const t of r.route) {
          const goal = graphNearest(NAV.raptor, t.x, LEVELS[t.level].base, t.z, t.level, 0.25);
          const path = findPath(NAV.raptor, start, goal);
          if (!path) issues.push(`${r.id} unreachable target ${t.level} (${t.x},${t.z})`);
        }
      };
      for (const r of AI.raptors) rp(r);
      // 跨层连通性检查：B1 → F1 → F2 → ROOF
      const chain = [
        ['B1', 0.8, 4.0], ['F1', 0.8, 8.5], ['F2', 0.0, 12.1], ['ROOF', -3.5, 0.5]
      ];
      for (let i = 1; i < chain.length; i++) {
        const a = chain[i - 1], b = chain[i];
        const ai = graphNearest(NAV.raptor, a[1], LEVELS[a[0]].base, a[2], a[0], 0.25);
        const bi = graphNearest(NAV.raptor, b[1], LEVELS[b[0]].base, b[2], b[0], 0.25);
        if (!findPath(NAV.raptor, ai, bi)) issues.push(`cross-floor unreachable ${a[0]} -> ${b[0]}`);
      }
      if (AI.trex) {
        const ts = graphNearest(NAV.ext, AI.trex.spawn.x, 0, AI.trex.spawn.z, null, 1);
        for (const t of AI.trex.route) {
          const goal = graphNearest(NAV.ext, t.x, 0, t.z, null, 1);
          if (!findPath(NAV.ext, ts, goal)) issues.push(`trex unreachable route (${t.x},${t.z})`);
        }
      }
      for (const p of AI.portals) {
        const goal = graphNearest(NAV.ext, p.x, 0, p.z, null, 1);
        if (goal < 0) issues.push(`no ext node for portal ${p.id}`);
      }
      const rGraph = NAV.raptor, eGraph = NAV.ext;
      return { issues, raptorNodes: rGraph.nodes.length, raptorEdges: rGraph.adj.reduce((a, l) => a + l.length, 0) / 2, extNodes: eGraph.nodes.length, extEdges: eGraph.adj.reduce((a, l) => a + l.length, 0) / 2 };
    },
    navDebug() {
      function comps(graph) {
        const seen = new Uint8Array(graph.nodes.length), out = [];
        for (let i = 0; i < graph.nodes.length; i++) {
          if (seen[i]) continue;
          const q = [i], members = []; seen[i] = 1;
          while (q.length) {
            const cur = q.pop(); members.push(cur);
            for (const e of graph.adj[cur]) if (!seen[e.to]) { seen[e.to] = 1; q.push(e.to); }
          }
          const levels = {}; let stairs = 0;
          for (const m of members) { const n = graph.nodes[m]; levels[n.level] = (levels[n.level] || 0) + 1; }
          const n0 = graph.nodes[members[0]];
          out.push({ size: members.length, levels, sample: { x: +n0.x.toFixed(1), y: +n0.y.toFixed(1), z: +n0.z.toFixed(1), kind: n0.kind } });
        }
        out.sort((a, b) => b.size - a.size);
        return out;
      }
      const nearestInfo = (graph, x, y, z, level = null) => {
        const idx = graphNearest(graph, x, y, z, level, 0.25);
        const n = graph.nodes[idx];
        return { idx, x: +n.x.toFixed(2), y: +n.y.toFixed(2), z: +n.z.toFixed(2), level: n.level, kind: n.kind, degree: graph.adj[idx].length };
      };
      return {
        raptor: comps(NAV.raptor), ext: comps(NAV.ext),
        chain: [
          nearestInfo(NAV.raptor, 0.8, -4, 4.0, 'B1'), nearestInfo(NAV.raptor, 0.8, 0, 8.5, 'F1'),
          nearestInfo(NAV.raptor, 0, 4, 12.1, 'F2'), nearestInfo(NAV.raptor, -3.5, 8, 0.5, 'ROOF')
        ],
        r4start: nearestInfo(NAV.raptor, 3.8, 4, 12.35, 'F2'),
        trexStart: AI.trex ? nearestInfo(NAV.ext, -25, 0, -7.2, null) : null
      };
    },
    navNodesNear(level, x, z, r = 5, graphName = 'raptor') {
      const graph = NAV[graphName];
      const out = [];
      for (let i = 0; i < graph.nodes.length; i++) {
        const n = graph.nodes[i];
        if (graphName === 'raptor' && n.level !== level) continue;
        const d = Math.hypot(n.x - x, n.z - z);
        if (d <= r) out.push({ i, x: +n.x.toFixed(2), y: +n.y.toFixed(2), z: +n.z.toFixed(2), level: n.level, kind: n.kind, degree: graph.adj[i].length, disabled: !!n.disabled, adj: graph.adj[i].slice(0, 8).map(e => ({ to: e.to, kind: e.kind })) });
      }
      return out;
    }
  };
}

/* ---------------- 初始化 ---------------- */
function initGame() {
  try {
    G.testMode = new URLSearchParams(location.search).has('test');
    setupGrain();
    const worldStats = buildWorld();
    const navStats = buildNavigation();
    buildShootWorldList();
    spawnAllDinos();
    initCollisionDebug();
    buildPlayerViewmodel();
    initPlayerInput();
    bindUI();
    applyStageUI();
    resetPlayerToStart();
    G.ready = true;
    updateVisuals(0);
    updateHud();
    dom.loading.classList.add('hidden');
    G.worldStats = worldStats;
    G.navStats = navStats;
    window.__JP_READY = true;
    window.__JP_STATS = { world: worldStats, nav: navStats };
    if (G.testMode) {
      setupTestApi();
      window.__JP.stats = { world: worldStats, nav: navStats, raptorNodes: NAV.raptor.nodes.length, raptorEdges: navStats.raptor.edges, extNodes: NAV.ext.nodes.length, extEdges: navStats.ext.edges };
    }
    console.info('[JURASSIC] world', worldStats, 'nav', navStats);
  } catch (err) {
    console.error('[JURASSIC] init failed', err);
    dom.loading.classList.remove('hidden');
    dom.loading.classList.add('error');
    dom.loading.textContent = '生成园区失败：' + (err && err.message ? err.message : err) + '。请刷新页面重试。';
  }
}

initGame();
requestAnimationFrame((t) => { lastFrameTime = t; requestAnimationFrame(animate); });
