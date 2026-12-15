/* =====================================================================
   05 界面与 HUD（严格极简：目标 / 弹药 / 声音暴露 + 互动提示）
   ===================================================================== */
let toastTimer = 0;
let promptCurrent = '';
let promptClass = '';

function setupGrain() {
  const c = document.createElement('canvas');
  c.width = c.height = 180;
  const x = c.getContext('2d');
  const img = x.createImageData(180, 180);
  const rnd = mulberry32(7717);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 70 + Math.floor(rnd() * 185);
    img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v;
    img.data[i + 3] = Math.floor(rnd() * 90);
  }
  x.putImageData(img, 0, 0);
  dom.grain.style.backgroundImage = `url(${c.toDataURL('image/png')})`;
  dom.grain.style.backgroundSize = '180px 180px';
}

function setObjective(key, animate = true) {
  G.objective = key;
  dom.objectiveText.textContent = OBJECTIVES[key] || key;
  if (animate) {
    dom.objective.classList.remove('flash');
    // 触发重排后再加类，重播闪烁动画
    void dom.objective.offsetWidth;
    dom.objective.classList.add('flash');
  }
}

function updateAmmoHud() {
  if (STAGE < 3) { dom.ammo.style.display = 'none'; return; }
  dom.ammo.style.display = '';
  dom.ammoCount.textContent = String(G.mag).padStart(2, '0');
  if (dom.ammoReserve) dom.ammoReserve.textContent = '备用 ' + String(Math.max(0, G.ammo - G.mag)).padStart(2, '0');
  dom.ammo.classList.toggle('empty', G.mag <= 0);
}

function showToast(text, kind = '', ms = 2600) {
  dom.toast.textContent = text;
  dom.toast.className = 'show ' + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { dom.toast.className = kind; }, ms);
}

function showPrompt(text, cls = '') {
  if (!text) { hidePrompt(); return; }
  if (promptCurrent !== text) {
    dom.promptText.textContent = text;
    promptCurrent = text;
  }
  if (promptClass !== cls) {
    dom.prompt.className = 'show ' + cls;
    promptClass = cls;
  } else if (!dom.prompt.classList.contains('show')) {
    dom.prompt.className = 'show ' + cls;
  }
}
function hidePrompt() {
  if (promptCurrent !== '') {
    dom.prompt.className = '';
    promptCurrent = ''; promptClass = '';
  }
}

function showProgress(label, pct) {
  dom.progress.classList.add('show');
  dom.progressLabel.textContent = label;
  dom.progressPct.textContent = Math.round(pct * 100) + '%';
  dom.progressFill.style.width = (pct * 100).toFixed(1) + '%';
}
function hideProgress() { dom.progress.classList.remove('show'); }

function flashHitMarker() {
  dom.crosshair.classList.add('hit');
  clearTimeout(flashHitMarker._t);
  flashHitMarker._t = setTimeout(() => dom.crosshair.classList.remove('hit'), 150);
}

function flashDamage(strength = 1) {
  dom.damage.style.transition = 'none';
  dom.damage.style.opacity = String(clamp(strength, 0, 1));
  requestAnimationFrame(() => {
    dom.damage.style.transition = 'opacity .75s ease-out';
    dom.damage.style.opacity = '0';
  });
}

function setFlashlightHud() { /* 手电状态只通过准星与画面反馈，不占用 HUD */ }

/* 声音暴露指示器：只在可被恐龙听见的噪声事件后短暂显示 */
function showSoundHud(radius, label, kind = 'noise') {
  G.lastNoise = { radius, label, kind, time: G.simTime };
  const showFor = kind === 'gunshot' ? 2.6 : clamp(0.8 + radius / 30, 0.9, 1.9);
  G.soundHudUntil = G.simTime + showFor;
  dom.soundName.textContent = label;
  dom.soundRange.textContent = Math.round(radius) + 'm';
  dom.soundFill.style.width = clamp(radius / 60, 0.08, 1) * 100 + '%';
  dom.soundHud.classList.toggle('gun', kind === 'gunshot');
  dom.soundHud.classList.add('show');
}

function updateHud() {
  const showing = G.simTime < G.soundHudUntil;
  dom.soundHud.classList.toggle('show', showing && G.started && !G.won);
  dom.threat.style.opacity = clamp(G.threat * 0.8, 0, 0.8).toFixed(3);
  dom.objective.style.opacity = G.started ? '1' : '0';
  dom.ammo.style.opacity = G.started ? '1' : '0';
}

function refreshHiddenState() {
  dom.app.classList.toggle('hiding', !!P.hidden);
}

function showDead(title, sub) {
  dom.deadTitle.textContent = title;
  dom.deadSub.textContent = sub;
  dom.overlayDead.classList.remove('hidden');
  dom.overlayDead.classList.remove('show');
  void dom.overlayDead.offsetWidth;
  dom.overlayDead.classList.add('show');
  hideProgress();
  hidePrompt();
}
function hideDead() {
  dom.overlayDead.classList.add('hidden');
  dom.overlayDead.classList.remove('show');
}

function showWin() {
  dom.winTime.textContent = fmtTime(G.playTime);
  dom.winShots.textContent = String(G.shotsFired);
  dom.winDeaths.textContent = String(G.deaths);
  dom.winAmmo.textContent = String(G.ammo);
  dom.overlayWin.classList.remove('hidden');
  dom.hud.classList.add('hidden');
  hideProgress(); hidePrompt();
}
