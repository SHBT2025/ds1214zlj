/* =====================================================================
   15 程序化音频引擎（Web Audio API；无任何外部音频文件）
   脚步 / 枪声 / 恐龙咆哮与脚步 / 门 / 无线电杂音 / 发电机 / 雷声 / 直升机
   ===================================================================== */
class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.white = null;
    this.brown = null;
    this.radioNodes = null;
    this.radioGain = null;
    this.genGain = null;
    this.genTarget = 0;
    this.tensionGain = null;
    this.tensionTarget = 0;
    this.heartLast = -99;
    this.ambientOn = false;
    this.dinoLoops = { raptors: new Map(), trex: null };
    this.debugCounts = { roarTrex: 0, roarRaptor: 0, stepTrex: 0, stepRaptor: 0, reload: 0, hrtfPanners: 0 };
    this._audioFwd = new THREE.Vector3();
    this._audioUp = new THREE.Vector3();
  }

  init() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = 0.92;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 22; comp.ratio.value = 5;
      comp.attack.value = 0.004; comp.release.value = 0.22;
      this.master.connect(comp);
      comp.connect(ctx.destination);

      this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = 1; this.sfxBus.connect(this.master);
      this.ambBus = ctx.createGain(); this.ambBus.gain.value = 0.9; this.ambBus.connect(this.master);

      this.white = this._makeNoise(2.4, false);
      this.brown = this._makeNoise(3.0, true);
      this.ready = true;
      this._startAmbient();
      this._prepareGenerator();
      this.updateListenerFromCamera(camera);
    } catch (err) {
      console.warn('[audio] unavailable', err);
      this.ready = false;
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  _makeNoise(seconds, brown) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
      else d[i] = w;
    }
    return buf;
  }

  _startAmbient() {
    const ctx = this.ctx;
    this.ambientOn = true;
    // 风声：棕噪声 + 缓慢 LFO
    const wind = ctx.createBufferSource(); wind.buffer = this.white; wind.loop = true;
    const wlp = ctx.createBiquadFilter(); wlp.type = 'bandpass'; wlp.frequency.value = 260; wlp.Q.value = 0.45;
    const wg = ctx.createGain(); wg.gain.value = 0.075;
    wind.connect(wlp).connect(wg).connect(this.ambBus); wind.start();
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.055;
    const lfoG = ctx.createGain(); lfoG.gain.value = 0.03;
    lfo.connect(lfoG).connect(wg.gain); lfo.start();
    // 细雨沙沙声
    const rain = ctx.createBufferSource(); rain.buffer = this.white; rain.loop = true;
    const rhp = ctx.createBiquadFilter(); rhp.type = 'highpass'; rhp.frequency.value = 2400;
    const rg = ctx.createGain(); rg.gain.value = 0.014;
    rain.connect(rhp).connect(rg).connect(this.ambBus); rain.start();
    // 低频环境嗡鸣
    const drone = ctx.createOscillator(); drone.type = 'sine'; drone.frequency.value = 41;
    const drone2 = ctx.createOscillator(); drone2.type = 'sine'; drone2.frequency.value = 61.5;
    const dg = ctx.createGain(); dg.gain.value = 0.035;
    drone.connect(dg); drone2.connect(dg); dg.connect(this.ambBus); drone.start(); drone2.start();
    // 紧张感低频（威胁越高越响）
    const tn = ctx.createGain(); tn.gain.value = 0;
    const to = ctx.createOscillator(); to.type = 'sawtooth'; to.frequency.value = 52;
    const tf = ctx.createBiquadFilter(); tf.type = 'lowpass'; tf.frequency.value = 130; tf.Q.value = 1.2;
    to.connect(tf).connect(tn).connect(this.ambBus); to.start();
    this.tensionGain = tn;
  }

  _prepareGenerator() {
    const ctx = this.ctx;
    const bus = ctx.createGain(); bus.gain.value = 0;
    bus.connect(this.master);
    this.genGain = bus;
    // 发电机低吼
    const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 49;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 210; lp.Q.value = 1.5;
    const g1 = ctx.createGain(); g1.gain.value = 0.38;
    o1.connect(lp).connect(g1).connect(bus); o1.start();
    // 机械脉冲
    const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = 98;
    const g2 = ctx.createGain(); g2.gain.value = 0.045;
    const am = ctx.createOscillator(); am.frequency.value = 6.2;
    const amG = ctx.createGain(); amG.gain.value = 0.035;
    am.connect(amG).connect(g2.gain); am.start();
    const lpg = ctx.createBiquadFilter(); lpg.type = 'lowpass'; lpg.frequency.value = 500;
    o2.connect(lpg).connect(g2).connect(bus); o2.start();
  }

  setTension(v) {
    this.tensionTarget = clamp(v, 0, 1);
  }

  update(dt, generatorTarget = 0) {
    if (!this.ready) return;
    const now = this.ctx.currentTime;
    if (this.tensionGain) this.tensionGain.gain.setTargetAtTime(this.tensionTarget * 0.085, now, 0.5);
    if (this.genGain) this.genGain.gain.setTargetAtTime(clamp(this.genTarget, 0, 1), now, 0.7);
    this.genTarget = generatorTarget;
  }

  // UPGRADE module 5: HRTF PannerNode（方向 + 距离）；手动增益可控制距离衰减曲线，panner 只负责方位
  _makePanner() {
    const ctx = this.ctx;
    if (!ctx.createPanner) return null;
    const p = ctx.createPanner();
    this.debugCounts.hrtfPanners++;
    p.panningModel = 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = 1000000; p.maxDistance = 2000000; p.rolloffFactor = 0;
    p.coneInnerAngle = 360; p.coneOuterAngle = 360; p.coneOuterGain = 1;
    return p;
  }

  _setPannerPos(p, x, y, z) {
    if (!p) return;
    const now = this.ctx.currentTime;
    if (p.positionX) {
      p.positionX.setValueAtTime(x, now); p.positionY.setValueAtTime(y, now); p.positionZ.setValueAtTime(z, now);
    } else p.setPosition(x, y, z);
  }

  updateListenerFromCamera(cam) {
    if (!this.ready || !cam) return;
    const l = this.ctx.listener, now = this.ctx.currentTime;
    const fwd = this._audioFwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
    const up = this._audioUp.set(0, 1, 0).applyQuaternion(cam.quaternion);
    if (l.positionX) {
      l.positionX.setValueAtTime(cam.position.x, now); l.positionY.setValueAtTime(cam.position.y, now); l.positionZ.setValueAtTime(cam.position.z, now);
      l.forwardX.setValueAtTime(fwd.x, now); l.forwardY.setValueAtTime(fwd.y, now); l.forwardZ.setValueAtTime(fwd.z, now);
      l.upX.setValueAtTime(up.x, now); l.upY.setValueAtTime(up.y, now); l.upZ.setValueAtTime(up.z, now);
    } else {
      l.setPosition(cam.position.x, cam.position.y, cam.position.z);
      l.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z);
    }
  }

  /* 根据世界坐标生成空间化的输出节点（手动距离衰减 + HRTF 方位） */
  _spatial(pos, maxDist = 55, gain = 1) {
    if (!this.ready) return null;
    const ctx = this.ctx;
    const dx = pos.x - camera.position.x;
    const dy = (pos.y || 0) - camera.position.y;
    const dz = pos.z - camera.position.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > maxDist) return null;
    const att = Math.pow(1 - dist / maxDist, 1.5) * gain;
    if (att < 0.002) return null;
    const g = ctx.createGain(); g.gain.value = att;
    const panner = this._makePanner();
    if (panner) {
      this._setPannerPos(panner, pos.x, pos.y || 0, pos.z);
      g.connect(panner); panner.connect(this.sfxBus);
      return { input: g, dist, att, panner };
    }
    let tail = g;
    if (ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner();
      const rightX = Math.cos(P.yaw), rightZ = -Math.sin(P.yaw);
      pan.pan.value = clamp(((dx * rightX + dz * rightZ) / (dist || 1)) * 0.82, -0.82, 0.82);
      g.connect(pan); tail = pan;
    }
    tail.connect(this.sfxBus);
    return { input: g, dist, att };
  }

  _env(param, t, attack, hold, decay, peak) {
    param.cancelScheduledValues(t);
    param.setValueAtTime(0.0001, t);
    param.linearRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
    param.setValueAtTime(Math.max(peak, 0.0002), t + attack + hold);
    param.exponentialRampToValueAtTime(0.0001, t + attack + hold + decay);
  }

  /* ---------------- 恐龙持续循环：呼吸 / 喘气（按距离与状态驱动） ---------------- */
  _makeRaptorLoop() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.white; src.loop = true; src.playbackRate.value = 0.85;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 650;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1150; bp.Q.value = 1.15;
    const g = ctx.createGain(); g.gain.value = 0.0001;
    const panner = this._makePanner();
    src.connect(hp).connect(bp).connect(g);
    if (panner) { g.connect(panner); panner.connect(this.sfxBus); } else g.connect(this.sfxBus);
    src.start();
    return { src, hp, bp, g, panner, phase: RND() * TAU };
  }

  _makeTrexLoop() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.brown; src.loop = true; src.playbackRate.value = 0.78;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.72;
    const g = ctx.createGain(); g.gain.value = 0.0001;
    const panner = this._makePanner();
    src.connect(bp).connect(g);
    if (panner) { g.connect(panner); panner.connect(this.sfxBus); } else g.connect(this.sfxBus);
    src.start();
    return { src, bp, g, panner, phase: RND() * TAU };
  }

  updateCreatureLoops(raptors, trex) {
    if (!this.ready) return;
    const now = this.ctx.currentTime, cp = camera.position;
    if (raptors) {
      for (const r of raptors) {
        let l = this.dinoLoops.raptors.get(r.id);
        if (!l) { l = this._makeRaptorLoop(); this.dinoLoops.raptors.set(r.id, l); }
        const dist = Math.hypot(r.x - cp.x, (r.y + 1.0) - cp.y, r.z - cp.z);
        const att = Math.pow(clamp(1 - dist / 46, 0, 1), 1.4);
        let base = 0;
        if (r.alive) {
          base = r.state === 'CHASE' ? 0.19 : r.state === 'SEARCH' ? 0.115 : r.state === 'INVESTIGATE' ? 0.07 : 0.014;
        }
        const pantRate = (r.state === 'CHASE' || r.state === 'SEARCH') ? 2.45 : r.state === 'INVESTIGATE' ? 1.2 : 0.5;
        const mod = 0.65 + 0.35 * Math.sin(now * TAU * pantRate + l.phase);
        l.g.gain.setTargetAtTime(base * att * mod, now, 0.12);
        l.bp.frequency.setTargetAtTime((r.state === 'CHASE' || r.state === 'SEARCH') ? 1420 : 1120, now, 0.3);
        this._setPannerPos(l.panner, r.x, r.y + 1.0, r.z);
      }
    }
    if (trex) {
      let l = this.dinoLoops.trex;
      if (!l) { l = this._makeTrexLoop(); this.dinoLoops.trex = l; }
      const dist = Math.hypot(trex.x - cp.x, 4.0 - cp.y, trex.z - cp.z);
      const att = Math.pow(clamp(1 - dist / 85, 0, 1), 1.5);
      let base = 0;
      if (trex.alive) base = trex.state === 'CHASE' ? 0.26 : trex.state === 'SIEGE' ? 0.16 : trex.state === 'INVESTIGATE' ? 0.12 : 0.045;
      const insideMuffle = (typeof isExterior === 'function' && !isExterior(P.x, P.z)) ? 0.55 : 1;
      const mod = 0.58 + 0.42 * Math.sin(now * TAU * 0.25 + l.phase);
      l.g.gain.setTargetAtTime(base * att * mod * insideMuffle, now, 0.38);
      l.bp.frequency.setTargetAtTime(trex.state === 'CHASE' ? 640 : 480, now, 0.6);
      this._setPannerPos(l.panner, trex.x, 4.0, trex.z);
    }
  }

  // ---------------- 玩家脚步 ----------------
  playFootstep(surface = 'tile', gait = 'walk', variant = 0) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const cfg = { crouch: { g: 0.075, dur: 0.07 }, walk: { g: 0.16, dur: 0.085 }, run: { g: 0.28, dur: 0.1 } }[gait] || { g: 0.16, dur: 0.085 };
    const surf = {
      tile:     { f: 760, q: 0.9, thud: 0.06, hp: 180 },
      concrete: { f: 520, q: 0.8, thud: 0.08, hp: 120 },
      grass:    { f: 320, q: 0.5, thud: 0.02, hp: 60 },
      metal:    { f: 1250, q: 1.8, thud: 0.04, hp: 300 }
    }[surface] || { f: 640, q: 0.9, thud: 0.05, hp: 140 };
    const freq = surf.f * (0.9 + 0.18 * variant);
    const src = ctx.createBufferSource(); src.buffer = this.white; src.playbackRate.value = 1;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = surf.q;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = surf.hp;
    const g = ctx.createGain();
    this._env(g.gain, t, 0.008, 0.012, cfg.dur, cfg.g);
    src.connect(hp).connect(bp).connect(g).connect(this.sfxBus);
    src.start(t); src.stop(t + cfg.dur + 0.1);
    if (surf.thud > 0.02) {
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.09);
      const tg = ctx.createGain(); this._env(tg.gain, t, 0.005, 0.01, cfg.dur * 0.8, cfg.g * surf.thud * 3.2);
      o.connect(tg).connect(this.sfxBus); o.start(t); o.stop(t + 0.2);
    }
    if (surface === 'metal') {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 1500 + variant * 90;
      const og = ctx.createGain(); this._env(og.gain, t, 0.002, 0.01, 0.14, cfg.g * 0.18);
      o.connect(og).connect(this.sfxBus); o.start(t); o.stop(t + 0.2);
    }
  }

  // ---------------- 枪声：尖锐爆裂 + 低频冲击 + 回声 ----------------
  playGunshot(delay = 0) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime + delay;
    // 爆裂噪声
    const n = ctx.createBufferSource(); n.buffer = this.white; n.playbackRate.value = 1.25;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 280;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6800;
    const g = ctx.createGain(); this._env(g.gain, t, 0.001, 0.012, 0.42, 0.75);
    n.connect(hp).connect(lp).connect(g).connect(this.sfxBus); n.start(t); n.stop(t + 0.6);
    // 低频冲击
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.32);
    const og = ctx.createGain(); this._env(og.gain, t, 0.002, 0.02, 0.4, 0.62);
    o.connect(og).connect(this.sfxBus); o.start(t); o.stop(t + 0.7);
    // 机括声
    const c = ctx.createOscillator(); c.type = 'square'; c.frequency.value = 2200;
    const cg = ctx.createGain(); this._env(cg.gain, t, 0.001, 0.002, 0.025, 0.07);
    c.connect(cg).connect(this.sfxBus); c.start(t); c.stop(t + 0.05);
    // 环境回声
    for (const [d, vol, f] of [[0.2, 0.12, 1300], [0.46, 0.06, 800], [0.85, 0.03, 500]]) {
      const e = ctx.createBufferSource(); e.buffer = this.white;
      const ef = ctx.createBiquadFilter(); ef.type = 'bandpass'; ef.frequency.value = f; ef.Q.value = 0.8;
      const eg = ctx.createGain(); this._env(eg.gain, t + d, 0.02, 0.02, 0.5, vol);
      e.connect(ef).connect(eg).connect(this.sfxBus); e.start(t + d); e.stop(t + d + 0.65);
    }
  }

  playDryFire() {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 1700;
    const g = ctx.createGain(); this._env(g.gain, t, 0.001, 0.004, 0.035, 0.06);
    o.connect(g).connect(this.sfxBus); o.start(t); o.stop(t + 0.08);
  }

  playReload(duration = 1.42) {
    if (!this.ready) return;
    this.debugCounts.reload++;
    const ctx = this.ctx, t = ctx.currentTime;
    const clicks = [[0.08, 1150, 0.055, 0.07], [duration * 0.62, 800, 0.07, 0.11], [duration * 0.89, 1750, 0.06, 0.16]];
    for (const [dt, freq, peak, dur] of clicks) {
      const n = ctx.createBufferSource(); n.buffer = this.white;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 2.0;
      const ng = ctx.createGain(); this._env(ng.gain, t + dt, 0.002, 0.006, dur, peak);
      n.connect(bp).connect(ng).connect(this.sfxBus); n.start(t + dt); n.stop(t + dt + dur + 0.06);
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(freq * 0.5, t + dt); o.frequency.exponentialRampToValueAtTime(freq * 0.35, t + dt + dur);
      const og = ctx.createGain(); this._env(og.gain, t + dt, 0.002, 0.004, dur * 0.7, peak * 0.55);
      o.connect(og).connect(this.sfxBus); o.start(t + dt); o.stop(t + dt + dur + 0.05);
    }
  }

  // ---------------- 恐龙咆哮（差异化频谱合成） ----------------
  playRoar(kind, pos, delay = 0) {
    if (!this.ready) return;
    if (kind === 'trex') this.debugCounts.roarTrex++; else this.debugCounts.roarRaptor++;
    const ctx = this.ctx;
    const maxDist = kind === 'trex' ? 86 : 60;
    const sp = this._spatial(pos, maxDist, kind === 'trex' ? 1.05 : 0.82);
    if (!sp) return;
    const t = ctx.currentTime + Math.max(0, delay);
    const out = sp.input;
    if (kind === 'trex') {
      // UPGRADE module 5: 霸王龙 = 60–90Hz 锯齿基频 + 低通失真 + 500–1200Hz 带通噪声 + 次声
      const dur = 2.1;
      const shapeCurve = (drive) => {
        const c = new Float32Array(512);
        for (let i = 0; i < 512; i++) { const x = i / 256 - 1; c[i] = Math.tanh(x * drive); }
        return c;
      };
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(84, t); o.frequency.linearRampToValueAtTime(68, t + 0.55);
      o.frequency.linearRampToValueAtTime(76, t + 1.15); o.frequency.linearRampToValueAtTime(58, t + dur);
      const shaper = ctx.createWaveShaper(); shaper.curve = shapeCurve(2.35); shaper.oversample = '2x';
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(460, t); lp.frequency.linearRampToValueAtTime(270, t + dur); lp.Q.value = 1.6;
      const g = ctx.createGain(); this._env(g.gain, t, 0.1, 1.25, 0.9, 0.62);
      o.connect(shaper).connect(lp).connect(g).connect(out); o.start(t); o.stop(t + dur + 0.4);
      // 次声层与低八度泛音，保持低频绝对主导
      const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.setValueAtTime(39, t); sub.frequency.linearRampToValueAtTime(31, t + dur);
      const sg = ctx.createGain(); this._env(sg.gain, t, 0.22, 1.3, 0.85, 0.3);
      sub.connect(sg).connect(out); sub.start(t); sub.stop(t + dur + 0.5);
      const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.setValueAtTime(166, t); o2.frequency.linearRampToValueAtTime(138, t + dur);
      const o2lp = ctx.createBiquadFilter(); o2lp.type = 'lowpass'; o2lp.frequency.value = 300; o2lp.Q.value = 1.2;
      const g2 = ctx.createGain(); this._env(g2.gain, t, 0.12, 1.2, 0.85, 0.1);
      o2.connect(o2lp).connect(g2).connect(out); o2.start(t); o2.stop(t + dur + 0.3);
      // 气流 / 撕裂噪声带通 500–1200Hz
      const n = ctx.createBufferSource(); n.buffer = this.white; n.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(780, t); bp.frequency.linearRampToValueAtTime(560, t + dur); bp.Q.value = 0.78;
      const ng = ctx.createGain(); this._env(ng.gain, t, 0.12, 1.2, 0.95, 0.17);
      n.connect(bp).connect(ng).connect(out); n.start(t); n.stop(t + dur + 0.45);
      const n2 = ctx.createBufferSource(); n2.buffer = this.white; n2.loop = true;
      const bp2 = ctx.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.setValueAtTime(1180, t); bp2.frequency.linearRampToValueAtTime(820, t + dur); bp2.Q.value = 1.25;
      const ng2 = ctx.createGain(); this._env(ng2.gain, t, 0.14, 1.0, 0.8, 0.055);
      n2.connect(bp2).connect(ng2).connect(out); n2.start(t); n2.stop(t + dur + 0.4);
      // 喉部粗糙颤音：16→7Hz，幅度很小
      const lfo = ctx.createOscillator(); lfo.frequency.setValueAtTime(16, t); lfo.frequency.linearRampToValueAtTime(7, t + 2.0);
      const lg = ctx.createGain(); lg.gain.value = 8;
      lfo.connect(lg).connect(o.frequency); lfo.start(t); lfo.stop(t + dur);
    } else {
      // UPGRADE module 5: 迅猛龙 = 200–400Hz 三路失谐锯齿 + 8–12Hz 颤音 + 1900Hz 带通噪声；短促 0.3–0.6s
      const dur = 0.34 + RND() * 0.16;
      const base = 238 + RND() * 58;
      const mix = ctx.createGain(); mix.gain.value = 0.34;
      const shaper = ctx.createWaveShaper();
      const curve = new Float32Array(512);
      for (let i = 0; i < 512; i++) { const x = i / 256 - 1; curve[i] = Math.tanh(x * 3.3); }
      shaper.curve = curve; shaper.oversample = '2x';
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.15;
      bp.frequency.setValueAtTime(base * 4.1, t); bp.frequency.exponentialRampToValueAtTime(base * 2.7, t + dur);
      const g = ctx.createGain(); this._env(g.gain, t, 0.02, 0.16, 0.24, 0.5);
      mix.connect(shaper).connect(bp).connect(g).connect(out);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 8.4 + RND() * 3.2; // 8–12Hz 快速颤音
      const lg = ctx.createGain(); lg.gain.value = 14; lfo.connect(lg); lfo.start(t); lfo.stop(t + dur + 0.1);
      for (const det of [0, -9, 11]) {
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(base + det, t);
        o.frequency.exponentialRampToValueAtTime((base + det) * 0.7, t + dur);
        lg.connect(o.frequency);
        o.connect(mix); o.start(t); o.stop(t + dur + 0.2);
      }
      // 高频气流噪声
      const n = ctx.createBufferSource(); n.buffer = this.white; n.loop = true;
      const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.setValueAtTime(1950, t); nf.frequency.exponentialRampToValueAtTime(1180, t + dur); nf.Q.value = 1.3;
      const ng = ctx.createGain(); this._env(ng.gain, t, 0.01, 0.12, 0.22, 0.12);
      n.connect(nf).connect(ng).connect(out); n.start(t); n.stop(t + dur + 0.3);
    }
  }

  playGrowl(pos) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const sp = this._spatial(pos, 26, 0.55);
    if (!sp) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(94, t); o.frequency.linearRampToValueAtTime(72, t + 0.5);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 2;
    const g = ctx.createGain(); this._env(g.gain, t, 0.08, 0.18, 0.45, 0.32);
    o.connect(lp).connect(g).connect(sp.input); o.start(t); o.stop(t + 0.85);
  }

  playDinoStep(kind, pos, gainMul = 1) {
    if (!this.ready) return;
    if (kind === 'trex') this.debugCounts.stepTrex++; else this.debugCounts.stepRaptor++;
    const ctx = this.ctx;
    const sp = this._spatial(pos, kind === 'trex' ? 36 : 16, (kind === 'trex' ? 1.0 : 0.36) * gainMul);
    if (!sp) return;
    const t = ctx.currentTime;
    if (kind === 'trex') {
      // UPGRADE module 5: 40–60Hz 短正弦冲击（~0.08s）+ 噪声瞬态；近处加 lowpass 地面震动
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(54, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.085);
      const g = ctx.createGain(); this._env(g.gain, t, 0.003, 0.02, 0.06, 0.92);
      o.connect(g).connect(sp.input); o.start(t); o.stop(t + 0.18);
      const n = ctx.createBufferSource(); n.buffer = this.white;
      const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 860; nf.Q.value = 0.8;
      const ng = ctx.createGain(); this._env(ng.gain, t, 0.002, 0.006, 0.04, 0.24);
      n.connect(nf).connect(ng).connect(sp.input); n.start(t); n.stop(t + 0.09);
      const near = clamp(1 - sp.dist / 24, 0, 1);
      if (near > 0.02) {
        const r = ctx.createBufferSource(); r.buffer = this.brown;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 130; lp.Q.value = 0.8;
        const rg = ctx.createGain(); this._env(rg.gain, t, 0.018, 0.05, 0.24, 0.15 * near);
        r.connect(lp).connect(rg).connect(sp.input); r.start(t); r.stop(t + 0.36);
      }
    } else {
      // UPGRADE module 5: 迅猛龙 = 更快更脆的 1–2kHz 带通噪声脉冲
      const n = ctx.createBufferSource(); n.buffer = this.white;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1480 + RND() * 420; bp.Q.value = 1.7;
      const g = ctx.createGain(); this._env(g.gain, t, 0.002, 0.004, 0.04, 0.62);
      n.connect(bp).connect(g).connect(sp.input); n.start(t); n.stop(t + 0.075);
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 2050 + RND() * 200;
      const og = ctx.createGain(); this._env(og.gain, t, 0.002, 0.003, 0.028, 0.06);
      o.connect(og).connect(sp.input); o.start(t); o.stop(t + 0.06);
    }
  }

  // ---------------- 门 / 门禁 ----------------
  playDoor(pos, opening = true) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const sp = this._spatial(pos, 24, 0.72);
    if (!sp) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    const base = opening ? 88 : 132;
    o.frequency.setValueAtTime(base, t); o.frequency.linearRampToValueAtTime(base * 1.5, t + 0.22); o.frequency.linearRampToValueAtTime(base * 1.12, t + 0.5);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = opening ? 460 : 380; bp.Q.value = 3.2;
    const g = ctx.createGain(); this._env(g.gain, t, 0.05, 0.2, 0.38, 0.24);
    o.connect(bp).connect(g).connect(sp.input); o.start(t); o.stop(t + 0.7);
    const n = ctx.createBufferSource(); n.buffer = this.white;
    const ng = ctx.createGain(); this._env(ng.gain, t + 0.02, 0.005, 0.01, 0.06, 0.14);
    const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 1700; nf.Q.value = 1;
    n.connect(nf).connect(ng).connect(sp.input); n.start(t + 0.02); n.stop(t + 0.18);
  }

  playDeny() {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = i ? 560 : 760;
      const g = ctx.createGain(); this._env(g.gain, t + i * 0.14, 0.005, 0.05, 0.07, 0.055);
      o.connect(g).connect(this.sfxBus); o.start(t + i * 0.14); o.stop(t + i * 0.14 + 0.16);
    }
  }

  playUnlock() {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    [520, 780, 1040].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const g = ctx.createGain(); this._env(g.gain, t + i * 0.09, 0.004, 0.04, 0.14, 0.06);
      o.connect(g).connect(this.sfxBus); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.22);
    });
  }

  // ---------------- 拾取 / 命中反馈 ----------------
  playPickup() {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    [660, 990].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
      const g = ctx.createGain(); this._env(g.gain, t + i * 0.07, 0.004, 0.03, 0.12, 0.08);
      o.connect(g).connect(this.sfxBus); o.start(t + i * 0.07); o.stop(t + i * 0.07 + 0.2);
    });
  }

  playFleshHit() {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const n = ctx.createBufferSource(); n.buffer = this.white;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 620;
    const g = ctx.createGain(); this._env(g.gain, t, 0.002, 0.02, 0.12, 0.28);
    n.connect(lp).connect(g).connect(this.sfxBus); n.start(t); n.stop(t + 0.18);
  }

  playRicochet() {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(2300, t); o.frequency.exponentialRampToValueAtTime(700, t + 0.28);
    const g = ctx.createGain(); this._env(g.gain, t, 0.002, 0.01, 0.3, 0.15);
    o.connect(g).connect(this.sfxBus); o.start(t); o.stop(t + 0.4);
    const n = ctx.createBufferSource(); n.buffer = this.white;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2000;
    const ng = ctx.createGain(); this._env(ng.gain, t, 0.001, 0.005, 0.04, 0.12);
    n.connect(hp).connect(ng).connect(this.sfxBus); n.start(t); n.stop(t + 0.07);
  }

  playRaptorDeath(pos) {
    if (!this.ready) return;
    const ctx = this.ctx, sp = this._spatial(pos, 42, 0.7);
    if (!sp) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(95, t + 0.7);
    const g = ctx.createGain(); this._env(g.gain, t, 0.03, 0.15, 0.65, 0.32);
    o.connect(g).connect(sp.input); o.start(t); o.stop(t + 0.95);
    const n = ctx.createBufferSource(); n.buffer = this.white;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 1.2;
    const ng = ctx.createGain(); this._env(ng.gain, t, 0.02, 0.1, 0.5, 0.2);
    n.connect(bp).connect(ng).connect(sp.input); n.start(t); n.stop(t + 0.8);
  }

  // ---------------- 无线电杂音 ----------------
  startRadioStatic() {
    if (!this.ready || this.radioGain) return;
    const ctx = this.ctx;
    const bus = ctx.createGain(); bus.gain.value = 0.0001; bus.connect(this.master);
    this.radioGain = bus;
    const n = ctx.createBufferSource(); n.buffer = this.white; n.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2300; bp.Q.value = 0.65;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 500;
    const g1 = ctx.createGain(); g1.gain.value = 0.16;
    n.connect(hp).connect(bp).connect(g1).connect(bus); n.start();
    const flutter = ctx.createOscillator(); flutter.type = 'square'; flutter.frequency.value = 13;
    const fg = ctx.createGain(); fg.gain.value = 0.055;
    flutter.connect(fg).connect(g1.gain); flutter.start();
    const whine = ctx.createOscillator(); whine.type = 'square'; whine.frequency.value = 920;
    const wg = ctx.createGain(); wg.gain.value = 0.014;
    const wlp = ctx.createBiquadFilter(); wlp.type = 'lowpass'; wlp.frequency.value = 1200;
    whine.connect(wlp).connect(wg).connect(bus); whine.start();
    bus.gain.setTargetAtTime(0.42, ctx.currentTime, 0.03);
    this.radioNodes = { n, flutter, whine };
  }

  stopRadioStatic(success = true) {
    if (!this.ready || !this.radioGain) return;
    const ctx = this.ctx, t = ctx.currentTime;
    this.radioGain.gain.cancelScheduledValues(t);
    this.radioGain.gain.setTargetAtTime(0.0001, t, 0.08);
    const nodes = this.radioNodes;
    setTimeout(() => {
      try { nodes.n.stop(); nodes.flutter.stop(); nodes.whine.stop(); } catch (e) {}
      try { this.radioGain.disconnect(); } catch (e) {}
      this.radioGain = null; this.radioNodes = null;
    }, 550);
    if (success) {
      [520, 660, 880].forEach((f, i) => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        const g = ctx.createGain(); this._env(g.gain, t + 0.25 + i * 0.12, 0.01, 0.08, 0.2, 0.075);
        o.connect(g).connect(this.sfxBus); o.start(t + 0.25 + i * 0.12); o.stop(t + 0.6 + i * 0.12);
      });
    }
  }

  // ---------------- 发电机 ----------------
  playGeneratorCrank(duration = 2.6) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    // 断续的启动声：越来越密
    const kicks = 9;
    for (let i = 0; i < kicks; i++) {
      const p = i / (kicks - 1);
      const t = t0 + 0.15 + p * (duration - 0.45);
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(42 + i * 2.5, t); o.frequency.linearRampToValueAtTime(68 + i * 3, t + 0.14);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 340;
      const g = ctx.createGain(); this._env(g.gain, t, 0.015, 0.04, 0.2, 0.18 + p * 0.22);
      o.connect(lp).connect(g).connect(this.sfxBus); o.start(t); o.stop(t + 0.35);
      const n = ctx.createBufferSource(); n.buffer = this.white;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400 + i * 80; bp.Q.value = 1.2;
      const ng = ctx.createGain(); this._env(ng.gain, t, 0.004, 0.008, 0.06, 0.08 + p * 0.08);
      n.connect(bp).connect(ng).connect(this.sfxBus); n.start(t); n.stop(t + 0.12);
    }
    // 最后一声轰然启动
    const t = t0 + duration - 0.35;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(38, t); o.frequency.linearRampToValueAtTime(52, t + 0.5);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 280;
    const g = ctx.createGain(); this._env(g.gain, t, 0.05, 0.4, 0.8, 0.4);
    o.connect(lp).connect(g).connect(this.sfxBus); o.start(t); o.stop(t + 1.5);
    const n = ctx.createBufferSource(); n.buffer = this.white;
    const nlp = ctx.createBiquadFilter(); nlp.type = 'lowpass'; nlp.frequency.value = 520;
    const ng = ctx.createGain(); this._env(ng.gain, t, 0.02, 0.1, 0.5, 0.22);
    n.connect(nlp).connect(ng).connect(this.sfxBus); n.start(t); n.stop(t + 0.9);
  }

  // ---------------- 雷声 / 直升机 ----------------
  playThunder() {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime + 0.25;
    const n = ctx.createBufferSource(); n.buffer = this.brown; n.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(360, t); lp.frequency.exponentialRampToValueAtTime(70, t + 3.2);
    const g = ctx.createGain(); this._env(g.gain, t, 0.15, 0.3, 3.0, 0.55);
    n.connect(lp).connect(g).connect(this.sfxBus); n.start(t); n.stop(t + 4.2);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 31;
    const og = ctx.createGain(); this._env(og.gain, t, 0.3, 0.5, 2.6, 0.28);
    o.connect(og).connect(this.sfxBus); o.start(t); o.stop(t + 3.6);
  }

  playHelicopter(duration = 9) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const n = ctx.createBufferSource(); n.buffer = this.white; n.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 620; lp.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.4, t + 2.2); g.gain.setValueAtTime(0.4, t + duration - 2.2); g.gain.linearRampToValueAtTime(0.0001, t + duration);
    const chop = ctx.createOscillator(); chop.type = 'sine'; chop.frequency.value = 11.5;
    const cg = ctx.createGain(); cg.gain.value = 0.22;
    const amp = ctx.createGain(); amp.gain.value = 0.72;
    chop.connect(cg).connect(amp.gain);
    n.connect(lp).connect(amp).connect(g).connect(this.sfxBus); n.start(t); n.stop(t + duration + 0.2);
    chop.start(t); chop.stop(t + duration);
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 64;
    const og = ctx.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.linearRampToValueAtTime(0.12, t + 2.5); og.gain.linearRampToValueAtTime(0.0001, t + duration);
    const of = ctx.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 180;
    o.connect(of).connect(og).connect(this.sfxBus); o.start(t); o.stop(t + duration + 0.2);
  }

  playHeartbeat(strength = 1) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(58, t + i * 0.19); o.frequency.exponentialRampToValueAtTime(34, t + i * 0.19 + 0.13);
      const g = ctx.createGain(); this._env(g.gain, t + i * 0.19, 0.02, 0.03, 0.16, (i ? 0.3 : 0.42) * strength);
      o.connect(g).connect(this.sfxBus); o.start(t + i * 0.19); o.stop(t + i * 0.19 + 0.28);
    }
  }
}

const Sound = new AudioEngine();
