import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { dichotomyForStep } from '@/data/steps';
import { motionStore, SPEED_MIN, SPEED_MAX, SPEED_DEFAULT, BOOST_SPEED } from '@/lib/motion';

/* ------------------------------------------------------------------ */
/*  尺寸常量 —— 每一级台阶的踏步 / 踢面 / 梯段宽度                        */
/* ------------------------------------------------------------------ */
const STEP_H = 0.5; // 踢面高度 (rise)
const STEP_D = 1.18; // 踏步深度 (run) —— 水平踏步面较此前缩短约 12%
const STAIR_W = 5.4; // 梯段宽度（明显缩窄，两侧留出大量空白）
const TREAD_TH = 0.14; // 踏步板厚度
const RISER_TH = 0.09; // 踢面板厚度
const EYE_HEIGHT = 1.78; // 成年人站立视高（稍提高，可微微看到踏步水平面）

const AHEAD = 30; // 前方保留的台阶数
const BEHIND = 2; // 身后保留的台阶数
const POOL = AHEAD + BEHIND + 2;

const FOG_COLOR = 0xffffff; // 纯白空间 —— 远处台阶雾化没入白场
const FOG_NEAR = 9; // 近处清晰区很短，台阶稍远即开始虚化
const FOG_FAR = 28; // 远处台阶完全溶入白场（收紧，远处字更早虚化）

const WHITE = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.92,
  metalness: 0.0,
  // 面略微让位于描边线，防止线与面共面闪动（z-fighting）
  polygonOffset: true,
  polygonOffsetFactor: 2,
  polygonOffsetUnits: 6,
});

/* 台阶描边：画在踢面贴图内（见 makeTextTexture 的 bordered 参数），无 3D 线框 */

/* ------------------------------------------------------------------ */
/*  调参小工具 —— TuningPanel 写入，渲染循环实时读取（localStorage 持久化）   */
/* ------------------------------------------------------------------ */
export interface StairTuning {
  stairColor: string; // 楼梯材质 + 贴图底色
  ambient: number; // 环境光强度
  hemi: number; // 半球光强度
  sun: number; // 方向光（阳光）强度
  sunHeight: number; // 阳光高度（相对镜头）
  fogNear: number; // 雾起点
  fogFar: number; // 雾终点
  edges: boolean; // 台阶描边开关
}
export const TUNING_DEFAULTS: StairTuning = {
  stairColor: '#ffffff',
  ambient: 0.35,
  hemi: 0.75,
  sun: 1.8,
  sunHeight: 18,
  fogNear: FOG_NEAR,
  fogFar: FOG_FAR,
  edges: true,
};
const TUNING_LS_KEY = 'stair-tuning-v1';
/* 锁定参数：填入数值后光照永远固定为这些值，面板调节与旧存档都不再生效。
   留空 {} 则不锁定（面板可调）。例：
   const TUNING_LOCK: Partial<StairTuning> = { ambient: 0.35, hemi: 0.75, sun: 1.8 }; */
const TUNING_LOCK: Partial<StairTuning> = {
  stairColor: '#ffffff',
  edges: true,
  ambient: 0.0,
  hemi: 1.33,
  sun: 3.5,
  sunHeight: 5.5,
  fogNear: 9.0,
  fogFar: 28.0,
};
const TUNING_LOCKED = Object.keys(TUNING_LOCK).length > 0;
function loadTuning(): StairTuning {
  if (TUNING_LOCKED) return { ...TUNING_DEFAULTS, ...TUNING_LOCK };
  try {
    const raw = localStorage.getItem(TUNING_LS_KEY);
    if (raw) return { ...TUNING_DEFAULTS, ...(JSON.parse(raw) as StairTuning) };
  } catch {
    /* 忽略损坏的存档 */
  }
  return { ...TUNING_DEFAULTS };
}
export const tuningStore = {
  current: loadTuning(),
  listeners: new Set<() => void>(),
  set(patch: Partial<StairTuning>) {
    Object.assign(this.current, patch);
    if (TUNING_LOCKED) Object.assign(this.current, TUNING_LOCK); // 锁定项不可改
    try {
      localStorage.setItem(TUNING_LS_KEY, JSON.stringify(this.current));
    } catch {
      /* 存储不可用时静默 */
    }
    this.listeners.forEach((f) => f());
  },
  reset() {
    this.set({ ...TUNING_DEFAULTS });
  },
  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  },
};

/* ------------------------------------------------------------------ */
/*  文字纹理 —— 以 Canvas 绘制，贴合踢面，随 3D 空间产生真实透视变形       */
/* ------------------------------------------------------------------ */
const TEX_W = 2048;
const TEX_H = 200;

/* 颜色插值：hex → hex，用于悬停反色的平滑过渡 */
function mixHex(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const pc = pa.map((v, k) => Math.round(v + (pb[k] - v) * t));
  return `#${pc.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function makeTextTexture(
  stepIndex: number,
  bg = '#ffffff',
  bordered = false,
  invertT = 0, // 0–1：悬停反色进度（白底黑字 → 黑底白字）
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = TEX_W;
  c.height = TEX_H;
  const ctx = c.getContext('2d')!;

  // 底与踏步板颜色一致（随调参小工具联动）；悬停时平滑反色为黑底
  const bgMix = invertT > 0.001 ? mixHex(bg, '#45fb46', invertT) : bg;
  ctx.fillStyle = bgMix;
  ctx.fillRect(0, 0, TEX_W, TEX_H);

  // 文字墨色：悬停时由黑转白
  const ink = invertT > 0.001 ? mixHex('#111111', '#ffffff', invertT) : '#111111';

  /* 立面描边：直接画进贴图，紧贴纹理边缘（= 踢面边缘）。
     作为纹理的一部分渲染，不存在共面，永不闪动。
     线宽 2px：近处约 1 屏幕像素，不粗笨；透视下远处仍会变细
     （物理必然），配合雾化远处本就淡出，远近观感尽量统一 */
  if (bordered) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, TEX_W - 2, TEX_H - 2);
  }

  const { l, le, r, re } = dichotomyForStep(stepIndex);

  /* 二分词排版：纯英文大字（Arial 细黑、撑满踢面高度），
     整句靠左，左右词用 " / " 隔开 */
  const MX = 44; // 左右边距
  const BASE = 163; // 基线（大字视觉居中）
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = ink;
  ctx.font = '100 190px "Arial Light", Arial, "Helvetica Neue", Helvetica, sans-serif';

  ctx.textAlign = 'left';
  const enText = `${le} / ${re}`;
  ctx.fillText(enText, MX, BASE);

  /* 中文二分翻译：加粗，字号/基线与英文完全一致（到立面上下缘距离严格相同），
     放在英文右端到右缘之间横向居中；右缘留距与英文左缘同为 MX；空区不够自动缩字号 */
  const enRight = MX + ctx.measureText(enText).width;
  const zoneL = enRight + 40; // 与英文的间隔
  const zoneR = TEX_W - MX; // 右边距 = 英文左边距，严格一致
  const zoneW = zoneR - zoneL;
  if (zoneW > 60) {
    const zhText = `${l} / ${r}`;
    const zhFont = (s: number) =>
      `700 ${s}px "FZLanTingHeiS-B-GB", "方正兰亭粗黑简体", "FZLanTingHeiS-R-GB", "方正兰亭黑简体", "PingFang SC", "Microsoft YaHei", sans-serif`;
    // 统一字号：以「公 / 私」（PUBLIC / PRIVATE）组自然缩放的尺寸为全站固定基准，不再逐组缩放
    ctx.font = '100 190px "Arial Light", Arial, "Helvetica Neue", Helvetica, sans-serif';
    const refEnRight = MX + ctx.measureText('PUBLIC / PRIVATE').width;
    const refZoneW = (TEX_W - MX) - (refEnRight + 40);
    ctx.font = zhFont(190);
    const refW = ctx.measureText('公 / 私').width;
    const REF_SIZE = refW > refZoneW ? Math.max(28, Math.floor((190 * refZoneW) / refW)) : 190;
    ctx.font = zhFont(REF_SIZE);
    ctx.textAlign = 'right'; // 靠右，右缘与英文左缘同距 MX
    ctx.fillText(zhText, TEX_W - MX, BASE); // 同一基线 = 到立面边缘距离严格一致
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/* 自定义贴图开关：true = 用户自制楼梯折线字体贴图；false = 程序生成字体（Arial 版）。
   贴图版已整体存档于 text-staircase-v4-自制贴图版，需要时把此开关打开即可还原 */
const USE_CUSTOM_TEXTURES = false;

/* 自定义贴图：按二分索引（stepIndex % 9）使用用户自制楼梯折线字体贴图。
   顺序与 steps.ts 的 DICHOTOMIES 一致：
   0 分/合 1 上/下 2 动/静 3 连/隔 4 公/私 5 通行/禁行 6 平/偏 7 生/死 8 现实/梦境 */
const DICH_TEXTURES = Array.from({ length: 9 }, (_, i) => `/textures/step-${i}.jpg`);
/* 悬停绿底版（用户自制，step-h0~h8 与 DICHOTOMIES 同序） */
const DICH_HOVER_TEXTURES = Array.from({ length: 9 }, (_, i) => `/textures/step-h${i}.jpg`);
const customTexCache = new Map<string, THREE.Texture>();

function loadCustom(url: string): THREE.Texture {
  let t = customTexCache.get(url);
  if (!t) {
    t = new THREE.TextureLoader().load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    customTexCache.set(url, t);
  }
  return t;
}

function dichTexture(stepIndex: number): THREE.Texture | null {
  if (!USE_CUSTOM_TEXTURES) return null;
  const n = ((stepIndex % 9) + 9) % 9;
  return loadCustom(DICH_TEXTURES[n]);
}

function dichHoverTexture(stepIndex: number): THREE.Texture {
  const n = ((stepIndex % 9) + 9) % 9;
  return loadCustom(DICH_HOVER_TEXTURES[n]);
}

function textureForStep(stepIndex: number): THREE.Texture {
  const custom = dichTexture(stepIndex);
  if (custom) return custom;
  return makeTextTexture(
    stepIndex,
    tuningStore.current.stairColor,
    tuningStore.current.edges,
  );
}

/* ------------------------------------------------------------------ */
/*  单级台阶模块：踏步 + 踢面 + 踢面文字 + 悬停描边                        */
/* ------------------------------------------------------------------ */
interface Module {
  group: THREE.Group;
  tread: THREE.Mesh;
  textMat: THREE.MeshStandardMaterial;
  hoverMat: THREE.MeshStandardMaterial; // 悬停绿底贴图叠加层（opacity = invertT）
  outline: THREE.LineSegments;
  index: number;
  slot: number;
  invertT: number; // 悬停反色进度 0–1（白底黑字 → 黑底白字）
}

function stepBasePosition(i: number): { y: number; z: number } {
  // 第 i 级：踏面顶面位于 y = i*STEP_H，占据 z ∈ [-(i+1)D, -iD]
  return { y: i * STEP_H, z: -(i + 0.5) * STEP_D };
}

function createModule(slot: number): Module {
  const group = new THREE.Group();
  group.userData.slot = slot;

  // 踏步板
  const tread = new THREE.Mesh(
    new THREE.BoxGeometry(STAIR_W, TREAD_TH, STEP_D),
    WHITE,
  );
  tread.castShadow = true;
  tread.receiveShadow = true;
  tread.position.y = -TREAD_TH / 2; // 顶面即 y=0（模块原点放在踏面顶面）
  group.add(tread);

  // 踢面板（位于模块后缘，面向镜头 +Z）
  const riser = new THREE.Mesh(
    new THREE.BoxGeometry(STAIR_W, STEP_H, RISER_TH),
    WHITE,
  );
  riser.castShadow = true;
  riser.receiveShadow = true;
  riser.position.set(0, STEP_H / 2, -STEP_D / 2 - RISER_TH / 2);
  group.add(riser);

  // 文字平面 —— 贴在踢面上，带独立材质便于循环换字
  const textMat = new THREE.MeshStandardMaterial({
    map: textureForStep(0),
    roughness: 0.9,
    metalness: 0,
    emissive: 0x000000,
  });
  const textPlane = new THREE.Mesh(
    // 贴图平面与踢面同宽同高，完全覆盖整个立面
    new THREE.PlaneGeometry(STAIR_W, STEP_H),
    textMat,
  );
  textPlane.position.set(0, STEP_H * 0.5, -STEP_D / 2 + 0.002);
  group.add(textPlane);

  // 悬停绿底叠加层：与文字平面同形，稍靠前，平时全透明，
  // 悬停时 opacity 随 invertT 渐入（白底贴图 → 绿底贴图交叉淡化）
  const hoverMat = new THREE.MeshStandardMaterial({
    map: USE_CUSTOM_TEXTURES ? dichHoverTexture(0) : null,
    roughness: 0.9,
    metalness: 0,
    emissive: 0x000000,
    transparent: true,
    opacity: 0,
  });
  const hoverPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(STAIR_W, STEP_H),
    hoverMat,
  );
  hoverPlane.position.set(0, STEP_H * 0.5, -STEP_D / 2 + 0.004);
  hoverPlane.raycast = () => {}; // 不抢拾取
  group.add(hoverPlane);

  // 悬停选中框：完整包围整级台阶的细线矩形（1px 建筑制图线，默认隐藏）
  // 位于踢面正前方，左右到台阶边缘，上到台阶上边缘，下到踏步面
  const hw = STAIR_W / 2 + 0.03;
  const zf = -STEP_D / 2 + 0.008;
  const y0 = 0.006;
  const y1 = STEP_H + 0.02;
  const pts: number[] = [
    -hw, y0, zf, hw, y0, zf, // 下边：台阶下边缘（踏步面后沿线）
    -hw, y1, zf, hw, y1, zf, // 上边：台阶上边缘（踢面顶线）
    -hw, y0, zf, -hw, y1, zf, // 左边
    hw, y0, zf, hw, y1, zf, // 右边
  ];
  const outlineGeo = new THREE.BufferGeometry();
  outlineGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const outline = new THREE.LineSegments(
    outlineGeo,
    new THREE.LineBasicMaterial({ color: 0x111110 }),
  );
  outline.visible = false;
  outline.raycast = () => {};
  group.add(outline);

  return { group, tread, textMat, hoverMat, outline, index: Number.NaN, slot, invertT: 0 };
}

/* ------------------------------------------------------------------ */
/*  React 组件 —— 自动匀速前进 + 滚轮调速的第一人称无限楼梯                 */
/* ------------------------------------------------------------------ */
interface Props {
  onProgress?: (step: number, speed: number) => void;
  onFirstInput?: () => void;
  /* 点击台阶 → 打开信息框；点击空白处 → 关闭（index 为 null） */
  onStepClick?: (stepIndex: number | null) => void;
}

export default function StairScene({ onProgress, onFirstInput, onStepClick }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const progressCb = useRef(onProgress);
  progressCb.current = onProgress;
  const firstInputCb = useRef(onFirstInput);
  firstInputCb.current = onFirstInput;
  const stepClickCb = useRef(onStepClick);
  stepClickCb.current = onStepClick;

  useEffect(() => {
    const mount = mountRef.current!;
    // alpha 渲染：场景背景透明，让页面 CSS 网格透出来；雾仍是白色（远处台阶溶入白场）
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = null; // 透明，透出 CSS 网格
    scene.fog = new THREE.Fog(FOG_COLOR, FOG_NEAR, FOG_FAR);
    const fog = scene.fog;

    const camera = new THREE.PerspectiveCamera(
      48,
      mount.clientWidth / mount.clientHeight,
      // 近裁面 0.1→0.8：深度精度提升 8 倍，远处描边不再因精度抖动
      0.8,
      220,
    );

    /* 灯光：环境补光 + 柔和半球光 + 一盏跟随镜头的高位方向光（均可调） */
    const ambient = new THREE.AmbientLight(0xffffff, tuningStore.current.ambient);
    scene.add(ambient);
    const hemi = new THREE.HemisphereLight(0xffffff, 0xdfddd6, tuningStore.current.hemi);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, tuningStore.current.sun);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -18;
    sun.shadow.camera.right = 18;
    sun.shadow.camera.top = 22;
    sun.shadow.camera.bottom = -10;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 90;
    sun.shadow.bias = -0.0004;
    scene.add(sun);
    scene.add(sun.target);

    /* 模块池 */
    const modules: Module[] = [];
    const textureCache = new Map<number, THREE.Texture>();
    const getTexture = (i: number) => {
      let t = textureCache.get(i);
      if (!t) {
        t = textureForStep(i);
        textureCache.set(i, t);
      }
      return t;
    };

    const layoutModule = (m: Module, i: number) => {
      const { y, z } = stepBasePosition(i);
      m.group.position.set(0, y, z);
      m.index = i;
      m.invertT = 0; // 换台阶时还原反色
      m.textMat.map = getTexture(i);
      m.textMat.needsUpdate = true;
      if (USE_CUSTOM_TEXTURES) {
        m.hoverMat.map = dichHoverTexture(i);
        m.hoverMat.needsUpdate = true;
      }
      m.hoverMat.opacity = 0;
    };

    /* 悬停反色：自定义贴图（用户排版字）用绿底叠加层按 invertT 交叉淡化；
       程序贴图兜底按 invertT 重生成（不入共享缓存），归零后还原 */
    const applyInvert = (m: Module) => {
      const cached = getTexture(m.index);
      if (customTexCache.get(DICH_TEXTURES[((m.index % 9) + 9) % 9]) === cached) {
        m.hoverMat.opacity = m.invertT;
        return;
      }
      const old = m.textMat.map;
      if (m.invertT <= 0) {
        if (old !== cached) {
          m.textMat.map = cached;
          m.textMat.needsUpdate = true;
          old?.dispose();
        }
        return;
      }
      m.textMat.map = makeTextTexture(
        m.index,
        tuningStore.current.stairColor,
        tuningStore.current.edges,
        m.invertT,
      );
      m.textMat.needsUpdate = true;
      if (old && old !== cached) old.dispose();
    };

    for (let k = 0; k < POOL; k++) {
      const m = createModule(k);
      modules.push(m);
      scene.add(m.group);
    }

    // 恢复上次离开时的位置（从案例页/立体楼梯返回时原地续走）
    let current = motionStore.progress;
    let lastNotified = Number.NaN;
    let lastNotifyAt = 0;
    // 返回主页时复位转场加速标记
    motionStore.boost = false;

    // 每个模块固定负责一个槽位 slot ∈ [0, POOL)：
    // 台阶编号 i = floor(current) - BEHIND + slot。
    const recycle = () => {
      const base = Math.floor(current) - BEHIND;
      for (const m of modules) {
        const i = base + m.slot;
        if (i !== m.index) layoutModule(m, i);
      }
    };
    recycle();

    /* 调参订阅：楼梯颜色 / 光照 / 雾距 / 描边变化即时生效；
       改颜色或描边时重生成贴图（底色、描边同步）并强制重排所有模块 */
    const applyTuning = () => {
      const tn = tuningStore.current;
      WHITE.color.set(tn.stairColor);
      ambient.intensity = tn.ambient;
      hemi.intensity = tn.hemi;
      sun.intensity = tn.sun;
      textureCache.forEach((tx) => tx.dispose());
      textureCache.clear();
      for (const m of modules) m.index = Number.NaN;
      recycle();
    };
    const unsubTuning = tuningStore.subscribe(applyTuning);

    /* ---------- 交互：空闲自动巡航；滚轮/键盘/触摸直接驱动楼梯 ---------- */
    let inputFired = false;
    const fireFirstInput = () => {
      if (!inputFired) {
        inputFired = true;
        firstInputCb.current?.();
      }
    };

    // 手动驱动：用户输入转化为瞬时速度脉冲，渲染循环内指数衰减；
    // 超过 IDLE_DELAY 没有新输入后，目标速度回落到自动巡航速度
    let manualSpeed = 0; // 手动模式下的瞬时速度（台阶/秒）
    let lastInputAt = -Infinity; // 最近一次手动输入时间
    const IDLE_DELAY = 1200; // 停止交互多久后恢复自动滚动（ms）

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      // 上滚前进、下滚倒退，滚动量直接映射为运动脉冲（柔脉冲 + 长滑行）
      manualSpeed = THREE.MathUtils.clamp(
        manualSpeed - d * 0.014,
        SPEED_MIN,
        SPEED_MAX,
      );
      lastInputAt = performance.now();
      fireFirstInput();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'PageUp')
        manualSpeed = Math.min(SPEED_MAX, manualSpeed + 1.2);
      else if (e.key === 'ArrowDown' || e.key === 'PageDown')
        manualSpeed = Math.max(SPEED_MIN, manualSpeed - 1.2);
      else return;
      lastInputAt = performance.now();
      fireFirstInput();
      e.preventDefault();
    };
    let lastTouchY: number | null = null;
    const onTouchStart = (e: TouchEvent) => {
      lastTouchY = e.touches[0].clientY;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (lastTouchY === null) return;
      const y = e.touches[0].clientY;
      manualSpeed = THREE.MathUtils.clamp(
        manualSpeed + (lastTouchY - y) * 0.05,
        SPEED_MIN,
        SPEED_MAX,
      );
      lastTouchY = y;
      lastInputAt = performance.now();
      fireFirstInput();
    };
    mount.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    mount.addEventListener('touchstart', onTouchStart, { passive: true });
    mount.addEventListener('touchmove', onTouchMove, { passive: true });

    /* ---------- 拾取：悬停反馈 + 点击进入案例 ---------- */
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDirty = false;
    let hovered: Module | null = null;

    type PickResult = { kind: 'step'; m: Module } | null;

    const pickAt = (clientX: number, clientY: number): PickResult => {
      const rect = mount.getBoundingClientRect();
      pointer.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(
        modules.map((m) => m.group),
        true,
      );
      for (const h of hits) {
        let o: THREE.Object3D | null = h.object;
        while (o && o.userData.slot === undefined) o = o.parent;
        if (!o) continue;
        return { kind: 'step', m: modules[o.userData.slot as number] };
      }
      return null;
    };

    const setHovered = (m: Module | null) => {
      if (m === hovered) return;
      hovered = m;
      // 悬停反馈 = 踢面整体反色（由渲染循环推进 invertT），不再显示方框
      mount.style.cursor = hovered ? 'pointer' : '';
    };

    const onPointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointerDirty = true;
    };
    const onClick = (e: MouseEvent) => {
      // 点击台阶 → 通知外层弹出信息框；点击空白 → 关闭信息框
      const hit = pickAt(e.clientX, e.clientY);
      if (hit?.kind === 'step' && Number.isFinite(hit.m.index)) {
        stepClickCb.current?.(hit.m.index);
      } else {
        stepClickCb.current?.(null);
      }
    };
    mount.addEventListener('pointermove', onPointerMove);
    mount.addEventListener('click', onClick);

    /* 自适应 */
    const onResize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    /* 渲染循环 —— 基于时间增量的匀速运动（帧率无关） */
    const clock = new THREE.Clock();
    let raf = 0;
    let lastFrameAt = performance.now();

    const renderFrame = () => {
      lastFrameAt = performance.now();
      const dt = Math.min(clock.getDelta(), 0.1);
      const t = clock.getElapsedTime();

      // 手动输入脉冲快速衰减；停止交互一段时间后恢复自动巡航
      const idle = performance.now() - lastInputAt > IDLE_DELAY;
      if (motionStore.boost) {
        // 转场加速：点击「立体楼梯」后楼梯猛然向上冲
        manualSpeed = 0;
        motionStore.targetSpeed = BOOST_SPEED;
      } else if (motionStore.hold) {
        // 信息框打开：刹停滑行，归零后静止；关闭后自然回到巡航
        manualSpeed = 0;
        motionStore.targetSpeed = 0;
      } else if (idle) {
        manualSpeed = 0;
        motionStore.targetSpeed = SPEED_DEFAULT;
      } else {
        // 慢衰减 = 松手后长滑行，惯性更"润"
        manualSpeed *= Math.exp(-dt * 1.8);
        if (Math.abs(manualSpeed) < 0.015) manualSpeed = 0;
        motionStore.targetSpeed = manualSpeed;
      }

      // 速度惯性缓动（手动跟手而不过冲，回巡航柔和；刹停有滑行；上冲时果断加速）
      const easeRate = motionStore.boost
        ? 5
        : motionStore.hold
          ? 3.4
          : idle
            ? 2.2
            : 9;
      motionStore.speed +=
        (motionStore.targetSpeed - motionStore.speed) *
        (1 - Math.exp(-dt * easeRate));

      // 上冲转场：雾气收拢，远处台阶没入柔光 —— 像冲进楼梯间的纸白空间
      const fogEase = 1 - Math.exp(-dt * 3);
      const fogTargetNear = motionStore.boost ? 6 : tuningStore.current.fogNear;
      const fogTargetFar = motionStore.boost ? 24 : tuningStore.current.fogFar;
      fog.near += (fogTargetNear - fog.near) * fogEase;
      fog.far += (fogTargetFar - fog.far) * fogEase;

      // —— 沿楼梯匀速推进 ——
      current += motionStore.speed * dt;
      motionStore.progress = current;
      recycle();

      // 镜头沿楼梯坡面移动 + 极轻的呼吸浮动（梦境感）
      const camZ = -current * STEP_D;
      const camY =
        current * STEP_H + EYE_HEIGHT + Math.sin(t * 0.9) * 0.018;
      const camX = Math.sin(t * 0.32) * 0.05;
      camera.position.set(camX, camY, camZ);
      // 微微俯视：视线略向下，能看到少量台阶水平面，但文字仍是视觉焦点
      camera.lookAt(camX * 0.4, camY - 0.35, camZ - 24);

      // 方向光与阴影相机跟随镜头（高度可调）
      sun.position.set(camX + 5, camY + tuningStore.current.sunHeight, camZ + 6);
      sun.target.position.set(0, camY, camZ - 14);

      // 悬停拾取（有指针移动才重算）
      if (pointerDirty) {
        pointerDirty = false;
        const hit = pickAt(pointer.x, pointer.y);
        setHovered(hit?.kind === 'step' ? hit.m : null);
      }

      // 向 HUD 汇报当前台阶编号与速度（整级变化或每 200ms）
      const step = Math.floor(current + 0.35);
      const now = performance.now();
      if (step !== lastNotified || now - lastNotifyAt > 200) {
        lastNotified = step;
        lastNotifyAt = now;
        progressCb.current?.(step, motionStore.speed);
      }

      // 悬停反色渐入 / 渐出：目标 1 = 当前悬停模块，其余归零
      for (const m of modules) {
        const target = m === hovered ? 1 : 0;
        if (m.invertT !== target) {
          m.invertT = THREE.MathUtils.clamp(
            m.invertT + (target > m.invertT ? dt * 3.0 : -dt * 4.2),
            0,
            1,
          );
          applyInvert(m);
        }
      }

      renderer.render(scene, camera);
    };
    const animate = () => {
      raf = requestAnimationFrame(animate);
      renderFrame();
    };
    animate();

    // 面板隐藏 / rAF 被节流时的兜底心跳，保证画面持续可用
    const heartbeat = window.setInterval(() => {
      if (performance.now() - lastFrameAt > 600) renderFrame();
    }, 400);

    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(heartbeat);
      unsubTuning();
      mount.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
      mount.removeEventListener('touchstart', onTouchStart);
      mount.removeEventListener('touchmove', onTouchMove);
      mount.removeEventListener('pointermove', onPointerMove);
      mount.removeEventListener('click', onClick);
      window.removeEventListener('resize', onResize);
      setHovered(null);
      renderer.dispose();
      modules.forEach((m) => {
        m.group.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.geometry.dispose();
          }
        });
        m.textMat.dispose();
        m.hoverMat.dispose();
        m.outline.geometry.dispose();
        (m.outline.material as THREE.Material).dispose();
        // 悬停反色临时贴图（不在共享缓存里）也要释放
        const mp = m.textMat.map;
        let cachedTex = false;
        textureCache.forEach((t) => {
          if (t === mp) cachedTex = true;
        });
        if (mp && !cachedTex) mp.dispose();
      });
      textureCache.forEach((tx) => tx.dispose());
      WHITE.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={mountRef} className="stair-mount" />;
}
