// UPGRADE module 1: r185 + official post-processing addons (resolved through the import map in the HTML shell)
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

/* =====================================================================
   侏罗纪：静默撤离 — 单文件程序化恐怖潜行游戏
   ---------------------------------------------------------------------
   目录：
   00 核心工具/状态        05 界面与 HUD           10 程序化纹理/材质
   15 音频合成引擎         20 世界构建（主楼/室外） 30 导航网格/A*
   40 恐龙模型             45 恐龙 AI              50 玩家控制
   60 交互/任务/主循环
   ===================================================================== */

const TAU = Math.PI * 2;
const QUERY = new URLSearchParams(location.search);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const invLerp = (a, b, v) => clamp((v - a) / (b - a), 0, 1);
const damp = (cur, target, lambda, dt) => lerp(cur, target, 1 - Math.exp(-lambda * dt));
const smooth = (a, b, x) => { const t = invLerp(a, b, x); return t * t * (3 - 2 * t); };
const dampAngle = (cur, target, lambda, dt) => {
  let d = ((target - cur + Math.PI) % TAU + TAU) % TAU - Math.PI;
  return cur + d * (1 - Math.exp(-lambda * dt));
};
const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const dist3v = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/* 可复现随机数：用于场景布置和纹理噪声 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const RND = mulberry32(19930611);
const rr = (a, b, rnd = RND) => a + (b - a) * rnd();

/* 楼层高度。主楼一楼与室外庭院同高（F1=0）。 */
const LEVELS = {
  B1:     { base: -4.0, label: '主楼地下室' },
  F1:     { base:  0.0, label: '主楼一楼' },
  F2:     { base:  4.0, label: '主楼二楼' },
  ROOF:   { base:  8.0, label: '屋顶' },
  SHED_B: { base: -3.2, label: '配电小楼地下室' }
};
const LEVEL_IDS = ['B1', 'F1', 'F2', 'ROOF', 'SHED_B'];

/* 分阶段构建：由 tools/build.mjs 在生成各阶段 HTML 时替换 __STAGE__（1..4）。
   1 场景原型 · 2 多房间与视觉巡逻 · 3 完整感知与任务 · 4 完整版（含霸王龙） */
const STAGE = Number('__STAGE__');

/* 任务文案。任务状态机在 60 文件，但文案与状态被 HUD 与 AI 共享。 */
const OBJECTIVES = {
  stage1: '自由探索：熟悉第一人称移动、蹲伏与手电，看看这座大厅',
  stage2: '潜行练习：避开迅猛龙的视线，探索主楼各层',
  power: '到外部小建筑的地下室，启动备用电源',
  radio: '返回主楼，在控制室或计算机房找到无线电并发送求援信号',
  roof:  '从二楼楼梯间上到屋顶，抵达直升机停机坪'
};

/* 全局游戏状态 */
const G = {
  ready: false,
  started: false,
  paused: false,
  dead: false,
  won: false,
  testMode: false,
  compatMode: false,
  lockSeq: 0,
  simTime: 0,
  playTime: 0,
  objective: 'power',
  power: false,
  powerRamp: 0,
  radioDone: false,
  evacReady: false,
  ammo: 4,
  mag: 4,
  shotsFired: 0,
  ammoPickupTaken: false,
  deaths: 0,
  flashlight: true,
  action: null,             // 正在进行的持续互动（发电机 / 无线电）
  lastNoise: { radius: 0, label: '', kind: '', time: -99 },
  soundHudUntil: -99,
  threat: 0,                // 0..1 用于红色威胁晕影
  lightningT: 22,
  lightningFlash: 0,
  shake: 0,
  hintCooldown: 0,
  checkpoint: { x: 0, z: 9.2, level: 'F1', yaw: Math.PI, pitch: -0.02, ammo: 4, mag: 4, label: '大厅' },
  startedAt: 0,
  postfx: QUERY.get('postfx') !== 'off',
  debugCollision: QUERY.get('debug') === 'collision'
};

/* 玩家状态。坐标以脚底为基准；eye 为眼睛相对脚底高度。 */
const P = {
  x: 0, z: 9.2, level: 'F1', floorY: 0,
  yaw: Math.PI, pitch: -0.02,
  eye: 1.65, crouch: false, onStair: null,
  stairT: 0, hidden: null, beforeHide: null,
  bob: 0, bobAmp: 0, stepDist: 0, stepPhase: 0,
  moveSpeed: 0, recoil: 0, gunKick: 0,
  viewRoll: 0
};

/* 输入 */
const keys = new Set();
const input = {
  mouseDown: false,
  locked: false,
  rightDown: false,
  mdx: 0, mdy: 0
};

const dom = {
  app: document.getElementById('app'),
  canvas: document.getElementById('game-canvas'),
  hud: document.getElementById('hud'),
  grain: document.getElementById('grain'),
  objective: document.getElementById('objective'),
  objectiveText: document.getElementById('objective-text'),
  ammo: document.getElementById('ammo'),
  ammoCount: document.getElementById('ammo-count'),
  ammoReserve: document.getElementById('ammo-reserve'),
  soundHud: document.getElementById('sound-hud'),
  soundName: document.getElementById('sound-name'),
  soundRange: document.getElementById('sound-range'),
  soundFill: document.getElementById('sound-fill'),
  crosshair: document.getElementById('crosshair'),
  prompt: document.getElementById('prompt'),
  promptText: document.getElementById('prompt-text'),
  progress: document.getElementById('progress'),
  progressLabel: document.getElementById('progress-label'),
  progressPct: document.getElementById('progress-pct'),
  progressFill: document.getElementById('progress-fill'),
  toast: document.getElementById('toast'),
  hideOverlay: document.getElementById('hide-overlay'),
  threat: document.getElementById('threat'),
  damage: document.getElementById('damage'),
  lightning: document.getElementById('lightning-flash'),
  overlayStart: document.getElementById('overlay-start'),
  overlayPause: document.getElementById('overlay-pause'),
  overlayDead: document.getElementById('overlay-dead'),
  overlayWin: document.getElementById('overlay-win'),
  deadTitle: document.getElementById('dead-title'),
  deadSub: document.getElementById('dead-sub'),
  loading: document.getElementById('loading'),
  winTime: document.getElementById('win-time'),
  winShots: document.getElementById('win-shots'),
  winDeaths: document.getElementById('win-deaths'),
  winAmmo: document.getElementById('win-ammo')
};

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
