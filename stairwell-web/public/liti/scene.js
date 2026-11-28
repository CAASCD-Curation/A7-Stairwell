/* ============================================================
   极简楼梯间 · Minimal Stairwell —— v19 拿下照片版
   - 基于 v18：v2 柔光模型 + 连续扶手 + 实体门窗 + 照片布局编辑器
   - 点击墙上照片：照片像被从墙上拿下来一样，从墙面原位飞起、
     摆正、落进右侧简介面板的图片槽位；关闭时飞回墙上原处
   - 面板内容、排版、动线、编辑器等其余一切不变
============================================================ */

/* ---------- 建筑常量 ---------- */
const LEVELS   = 4;        // 层数
const FLOOR_H  = 3.4;      // 层高
const SHAFT_X  = 2.6;      // 井道半宽（x）
const SHAFT_Z  = 1.5;      // 井道半深（z）
const FLIGHT_Z = 0.95;     // 梯段中心 z（梯井留空 z∈[-0.4,0.4]）
const FLIGHT_W = 1.1;      // 梯段宽
const RUN_X    = 1.6;      // 梯段半长（x ∈ [-1.6,1.6]）
const STEPS    = 10;       // 每跑踏步数
const RISE     = FLOOR_H / 2 / STEPS;         // 0.17
const TREAD    = (RUN_X * 2) / STEPS;         // 0.32
const TOP_Y    = LEVELS * FLOOR_H;            // 13.6
const WALL_TOP = TOP_Y + 1.8;                 // 女儿墙高度
const SKY_Y    = WALL_TOP + 0.05;             // 天窗

const PAPER = 0xffffff;    // 底面色（纯白，与 UI 同色）
const INK   = 0x111111;    // 描边色（深黑铅笔/墨线）
const VOID  = 0xf4ede4;    // 楼梯间外部（v17：v2 的暖纸色，没入柔光）

/* ---------- 滚动状态（虚拟滚动 → 平滑进度） ---------- */
const vs = { p: 0, target: 0, touchY: null };
const clamp01 = v => Math.max(0, Math.min(1, v));

/* 交接版：从文字楼梯上冲进入时，带上初始上行动量，
   让镜头已经在沿楼梯上行，衔接两个场景的 motion */
try {
  if (new URLSearchParams(location.search).has("from")) {
    vs.target = 0.035;   // 平滑滑入一小段后停下，交还给用户滚动
  }
} catch (e) {}

window.addEventListener("wheel", e => {
  if (window.__lock) return;
  let d = e.deltaY;
  if (e.deltaMode === 1) d *= 33;
  vs.target = clamp01(vs.target + d * 0.00042);   // v14：移动速度放慢
}, { passive: true });

window.addEventListener("touchstart", e => {
  vs.touchY = e.targetTouches[0].pageY;
  vs.touchX = e.targetTouches[0].pageX;
}, { passive: true });
window.addEventListener("touchmove",  e => {
  if (vs.touchY === null || window.__lock) return;
  const t0 = e.targetTouches[0];
  /* 竖向滑动 = 行走（带惯性），横向滑动 = 环顾 */
  vs.target = clamp01(vs.target + (vs.touchY - t0.pageY) * 0.0014);
  look.yawT += (t0.pageX - vs.touchX) * 0.004;
  vs.touchY = t0.pageY;
  vs.touchX = t0.pageX;
}, { passive: true });
window.addEventListener("touchend", () => { vs.touchY = null; }, { passive: true });

/* 测试/外部控制钩子 */
window.__setP = v => { vs.target = vs.p = clamp01(v); };

/* ---------- Three.js 基础（白膜：软阴影 + 无色调映射） ---------- */
const canvas = document.getElementById("stage");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(VOID, 1);
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;   // v17：v2 柔光方案
renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true;                    // v17：恢复光影
renderer.shadowMap.type = THREE.PCFSoftShadowMap;     // 柔和软阴影

const scene = new THREE.Scene();
scene.background = new THREE.Color(VOID);       // 楼梯间之外没入白色
scene.fog = new THREE.Fog(VOID, 9, 27);         // 远处淡入白色，形成空气纵深

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.05, 120);

/* ---------- v17 灯光：v2 方案——暖色半球光 + 天窗方向光（软阴影） + 天井补光 ---------- */
scene.add(new THREE.HemisphereLight(0xfffaf0, 0xcfc7ba, 0.62));

const sun = new THREE.DirectionalLight(0xfff1dc, 1.8);
sun.position.set(14, 20, 7);
sun.target.position.set(0, TOP_Y / 2, 0);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -10; sun.shadow.camera.right = 10;
sun.shadow.camera.top = 14;   sun.shadow.camera.bottom = -6;
sun.shadow.camera.near = 2;   sun.shadow.camera.far = 50;
sun.shadow.bias = -0.0004;
scene.add(sun); scene.add(sun.target);

const skyGlow = new THREE.PointLight(0xfff6e6, 0.55, 22, 1.6);
skyGlow.position.set(0, WALL_TOP - 0.4, 0);
scene.add(skyGlow);

/* ---------- 纸面纹理（canvas  procedural：细点 + 纤维） ---------- */
function paperTexture(base, repX, repY) {
  const S = 512;
  const cv = document.createElement("canvas"); cv.width = cv.height = S;
  const g = cv.getContext("2d");
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 2400; i++) {
    g.fillStyle = Math.random() < 0.5 ? "rgba(90,90,90,0.05)" : "rgba(255,255,255,0.07)";
    g.fillRect(Math.random() * S, Math.random() * S, 1.3, 1.3);
  }
  g.lineWidth = 0.7;
  g.strokeStyle = "rgba(90,90,90,0.05)";
  for (let i = 0; i < 120; i++) {
    const x = Math.random() * S, y = Math.random() * S;
    const len = 6 + Math.random() * 18, a = Math.random() * Math.PI;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(
      x + Math.cos(a) * len / 2, y + Math.sin(a) * len / 2 + (Math.random() - 0.5) * 3,
      x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

/* ============================================================
   铅笔素描 toon 风格层（reusable style layer）
   只改渲染：2–4 档平涂 + 方向排线阴影 + 最深处交叉排线，
   笔道断续、抖动、间距不一，模拟黑铅笔手绘在奶油纸上的质感。
   用法：pencilize(material) 套到任意 MeshBasicMaterial 上。
============================================================ */
const PENCIL_LIGHT = new THREE.Vector3(0.35, 0.9, 0.3).normalize();   // 天光方向
const PENCIL_FRAG_FN = /* glsl */`
  uniform vec3 pencilLight;
  varying vec3 vPPos;
  varying vec3 vPNrm;
  /* 细排线：均匀间距、细笔道，铺满投影区 */
  float hatchStroke( vec2 p, float ang, float spacing, float width, float wob ) {
    float c = cos( ang ), s = sin( ang );
    float d = p.x * c + p.y * s;
    float f = abs( fract( d / spacing ) - 0.5 ) * spacing;
    return 1.0 - smoothstep( width * 0.35, width, f );
  }
`;
const PENCIL_FRAG_APPLY = /* glsl */`
  {
    vec3 pnN = normalize( vPNrm );
    float pnD = dot( pnN, pencilLight );
    float pnLit = smoothstep( 0.02, 0.06, pnD );                   // 光影二分
    vec2 pnHP = vec2( vPPos.x * 0.72 + vPPos.z * 0.68, vPPos.y ) * 9.0;
    float pnHatch = hatchStroke( pnHP, 0.7854, 0.30, 0.052, 0.0 ); // 45° 细排线
    vec3 pnPaper = diffuseColor.rgb * mix( 0.80, 1.0, pnLit );     // 二分平涂
    float pnInk = ( 1.0 - pnLit ) * pnHatch * 0.62;                // 投影区排线填充
    diffuseColor.rgb = mix( pnPaper, vec3( 0.067 ), clamp( pnInk, 0.0, 1.0 ) );
  }
`;
function pencilize(mat) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.pencilLight = { value: PENCIL_LIGHT };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>",
        "#include <common>\nvarying vec3 vPPos;\nvarying vec3 vPNrm;")
      .replace("#include <project_vertex>",
        "#include <project_vertex>\n" +
        "vPPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;\n" +
        "vPNrm = normalize( mat3( modelMatrix ) * normal );");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\n" + PENCIL_FRAG_FN)
      .replace("#include <aomap_fragment>",
        PENCIL_FRAG_APPLY + "\n#include <aomap_fragment>");
  };
  mat.customProgramCacheKey = () => "pencil-sketch-v1";
  return mat;
}

/* ---------- v17 材质：v2 柔和方案（Standard + 柔光） ----------
   照片墙保留中性灰以突出照片，但在柔光下有明暗；调色面板可直接改这些材质 */
const wallMat      = new THREE.MeshStandardMaterial({ color: 0xefeadf, roughness: 0.96, metalness: 0 });
const photoWallMat = new THREE.MeshStandardMaterial({ color: 0xbdbab4, roughness: 0.96, metalness: 0 });  /* 照片墙：中性灰 */
const slabMat      = new THREE.MeshStandardMaterial({ color: 0xcfc9be, roughness: 0.9,  metalness: 0 });
const railMat      = new THREE.MeshStandardMaterial({ color: 0x2a2723, roughness: 0.5,  metalness: 0.55 });
const doorMat      = new THREE.MeshStandardMaterial({ color: 0xdcd4c5, roughness: 0.85, metalness: 0 });
const glowMat      = new THREE.MeshBasicMaterial({ color: 0xfff9ec });    /* 天窗/窗洞：暖白采光口 */
const frameMat     = new THREE.MeshStandardMaterial({ color: 0x8a8378, roughness: 0.8, metalness: 0.1 });
const inkMat       = new THREE.MeshBasicMaterial({ color: INK });   /* 保留定义；线条系统已停用 */

/* ---------- 颜色控制器：直接调 v17 的真实材质（F2 或右上角面板） ---------- */
const FACE_DEFS = [
  ["wall",      "墙面",         "#efeadf"],
  ["photoWall", "照片墙",       "#bdbab4"],
  ["stair",     "楼梯 · 踏面",  "#cfc9be"],
  ["rail",      "扶手栏杆",     "#2a2723"],
  ["door",      "门板",         "#dcd4c5"],
];
const FACE_DEFAULT = {};
const faceMats = { wall: wallMat, photoWall: photoWallMat, stair: slabMat, rail: railMat, door: doorMat };
for (const [k, , hex] of FACE_DEFS) FACE_DEFAULT[k] = hex;

/* ---------- 颜色控制器：右上角浮动面板，实时改色 + localStorage 记忆 ---------- */
(function buildFacePanel() {
  const saved = (() => { try { return JSON.parse(localStorage.getItem("v17-face-colors") || "{}"); } catch (e) { return {}; } })();
  const panel = document.createElement("div");
  panel.id = "facePanel";
  panel.style.cssText = "position:fixed;top:16px;right:16px;z-index:9999;background:rgba(255,255,255,.92);" +
    "border:1px solid #111;padding:12px 14px;font:11px/1.6 'Space Grotesk','Noto Sans SC',monospace;" +
    "letter-spacing:.08em;color:#111;user-select:none;box-shadow:4px 4px 0 rgba(0,0,0,.12);min-width:190px";
  const title = document.createElement("div");
  title.textContent = "FACE COLORS · 面色控制";
  title.style.cssText = "font-weight:700;margin-bottom:8px;cursor:move;border-bottom:1px solid #111;padding-bottom:6px";
  panel.appendChild(title);
  const inputs = {};
  for (const [k, label] of FACE_DEFS) {
    const row = document.createElement("label");
    row.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:10px;margin:5px 0;cursor:pointer";
    const txt = document.createElement("span"); txt.textContent = label;
    const inp = document.createElement("input");
    inp.type = "color"; inp.value = saved[k] || FACE_DEFAULT[k];
    inp.style.cssText = "width:34px;height:20px;border:1px solid #111;padding:0;background:none;cursor:pointer";
    inp.oninput = () => { faceMats[k].color.set(inp.value); save(); };
    inputs[k] = inp;
    row.appendChild(txt); row.appendChild(inp);
    panel.appendChild(row);
  }
  const bar = document.createElement("div");
  bar.style.cssText = "display:flex;gap:8px;margin-top:8px;border-top:1px solid #111;padding-top:8px";
  const mkBtn = (t, fn) => { const b = document.createElement("button"); b.textContent = t;
    b.style.cssText = "flex:1;border:1px solid #111;background:#fff;font:inherit;letter-spacing:.08em;padding:3px 0;cursor:pointer";
    b.onmouseenter = () => b.style.background = "#111", b.style.color = "#fff";
    b.onmouseleave = () => b.style.background = "#fff", b.style.color = "#111";
    b.onclick = fn; return b; };
  bar.appendChild(mkBtn("重置", () => {
    for (const k in inputs) { inputs[k].value = FACE_DEFAULT[k]; faceMats[k].color.set(FACE_DEFAULT[k]); }
    localStorage.removeItem("v17-face-colors");
  }));
  bar.appendChild(mkBtn("导出配色", () => {
    const o = {}; for (const k in inputs) o[k] = inputs[k].value;
    const json = JSON.stringify(o, null, 2);
    exportBox.value = json;
    exportWrap.style.display = "";
    exportBox.select();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(json).then(() => { exportHint.textContent = "已复制到剪贴板 ✓"; })
        .catch(() => { exportHint.textContent = "剪贴板不可用，请手动复制 ↑"; });
    } else { exportHint.textContent = "剪贴板不可用，请手动复制 ↑"; }
  }));
  bar.appendChild(mkBtn("隐藏 F2", () => { panel.style.display = "none"; }));
  panel.appendChild(bar);
  /* 导出区：JSON 文本框（默认隐藏） */
  const exportWrap = document.createElement("div");
  exportWrap.style.cssText = "display:none;margin-top:8px";
  const exportBox = document.createElement("textarea");
  exportBox.readOnly = true;
  exportBox.style.cssText = "width:100%;box-sizing:border-box;height:110px;font:10px/1.4 monospace;border:1px solid #111;padding:4px;resize:vertical";
  const exportHint = document.createElement("div");
  exportHint.style.cssText = "margin-top:4px;color:#666";
  exportWrap.appendChild(exportBox); exportWrap.appendChild(exportHint);
  panel.appendChild(exportWrap);
  document.body.appendChild(panel);
  function save() { const o = {}; for (const k in inputs) o[k] = inputs[k].value; localStorage.setItem("v17-face-colors", JSON.stringify(o)); }
  /* 应用保存的颜色 */
  for (const k in saved) if (faceMats[k] && /^#[0-9a-f]{6}$/i.test(saved[k])) faceMats[k].color.set(saved[k]);
  /* F2 切换显隐 */
  window.addEventListener("keydown", e => { if (e.key === "F2") { e.preventDefault(); panel.style.display = panel.style.display === "none" ? "" : "none"; } });
  /* 标题栏可拖拽 */
  title.addEventListener("pointerdown", ev => {
    const sx = ev.clientX, sy = ev.clientY, r = panel.getBoundingClientRect();
    const ox = sx - r.left, oy = sy - r.top;
    const mv = e2 => { panel.style.left = (e2.clientX - ox) + "px"; panel.style.top = (e2.clientY - oy) + "px"; panel.style.right = "auto"; };
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  });
})();

/* ---------- 白膜模式：描边线条系统整体停用（sseg 直接丢弃线段） ---------- */
const WHITE_MODEL = true;

/* ---------- 手绘线条系统：所有边线汇成少量 LineSegments ----------
   每条边抖动细分、双笔叠描，模拟铅笔/针管笔的手绘抖动 */
const sketchPts = [];    // 主墨线
const hatchPts = [];     // 浅铅笔排线（窗玻璃等亮部）

function sseg(target, x1, y1, z1, x2, y2, z2, segs, amp, passes) {
  /* 白膜模式：不收集任何描边线段 */
  if (WHITE_MODEL) return;
  /* 干净直边：无抖动、单笔，直接贴合模型棱线 */
  target.push(x1, y1, z1, x2, y2, z2);
}
/* 盒子的 12 条边 */
function sbox(cx, cy, cz, w, h, d, amp = 0.012, passes = 2) {
  const x0 = cx - w / 2, x1 = cx + w / 2;
  const y0 = cy - h / 2, y1 = cy + h / 2;
  const z0 = cz - d / 2, z1 = cz + d / 2;
  const E = [
    [x0,y0,z0, x1,y0,z0],[x0,y1,z0, x1,y1,z0],[x0,y0,z1, x1,y0,z1],[x0,y1,z1, x1,y1,z1],
    [x0,y0,z0, x0,y1,z0],[x1,y0,z0, x1,y1,z0],[x0,y0,z1, x0,y1,z1],[x1,y0,z1, x1,y1,z1],
    [x0,y0,z0, x0,y0,z1],[x1,y0,z0, x1,y0,z1],[x0,y1,z0, x0,y1,z1],[x1,y1,z0, x1,y1,z1]
  ];
  for (const e of E) sseg(sketchPts, e[0], e[1], e[2], e[3], e[4], e[5], 3, amp, passes);
}

/* 把线段列表变成"粗线"：每个子段一个实例化小方柱（绕开 WebGL 1px 线宽限制） */
function buildLines(pts, opacity, thickness = 0.014) {
  const n = pts.length / 6;
  const inst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color: INK, transparent: opacity < 1, opacity }),
    n
  );
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion();
  const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3();
  const P = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    A.set(pts[i * 6], pts[i * 6 + 1], pts[i * 6 + 2]);
    B.set(pts[i * 6 + 3], pts[i * 6 + 4], pts[i * 6 + 5]);
    D.subVectors(B, A);
    const len = D.length() || 0.001;
    P.copy(A).addScaledVector(D, 0.5);
    Q.setFromUnitVectors(U, D.normalize());
    S.set(thickness, len * 1.02, thickness);
    M.compose(P, Q, S);
    inst.setMatrixAt(i, M);
  }
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}

/* ---------- 工具：盒子 + 圆柱杆（扶手用，v2 方案） ---------- */
const UP = new THREE.Vector3(0, 1, 0);
function bar(x1, y1, z1, x2, y2, z2, r, mat) {
  const a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2);
  const d = new THREE.Vector3().subVectors(b, a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  m.castShadow = true;
  return m;
}
function box(w, h, d, mat, x, y, z, castShadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

/* ---------- 墙体（不投影，保持剖面模型般通透的光；照片墙用中性灰） ---------- */
const walls = new THREE.Group();
walls.add(box(0.12, WALL_TOP, SHAFT_Z * 2 + 0.24, wallMat,      SHAFT_X + 0.06, WALL_TOP / 2, 0, false));  /* 东墙 */
walls.add(box(0.12, WALL_TOP, SHAFT_Z * 2 + 0.24, photoWallMat, -SHAFT_X - 0.06, WALL_TOP / 2, 0, false)); /* 西墙（照片） */
walls.add(box(SHAFT_X * 2 + 0.24, WALL_TOP, 0.12, photoWallMat, 0, WALL_TOP / 2,  SHAFT_Z + 0.06, false)); /* 南墙（照片） */
walls.add(box(SHAFT_X * 2 + 0.24, WALL_TOP, 0.12, photoWallMat, 0, WALL_TOP / 2, -SHAFT_Z - 0.06, false)); /* 北墙（照片） */
scene.add(walls);

/* 地面 + 顶面（天窗留空中央梯井条带） */
scene.add(box(SHAFT_X * 2 + 0.2, 0.2, SHAFT_Z * 2 + 0.2, slabMat, 0, -0.1, 0));
scene.add(box(SHAFT_X * 2 + 0.2, 0.15, 1.12, slabMat, 0, SKY_Y, -0.955));
scene.add(box(SHAFT_X * 2 + 0.2, 0.15, 1.12, slabMat, 0, SKY_Y,  0.955));
/* 天窗：发光面 + 拔光井侧壁（让光有深度） */
const WELL_H = 0.95;
const skylight = new THREE.Mesh(new THREE.PlaneGeometry(SHAFT_X * 2, 0.82), glowMat);
skylight.rotation.x = Math.PI / 2;
skylight.position.set(0, SKY_Y + WELL_H, 0);
scene.add(skylight);
scene.add(box(SHAFT_X * 2 + 0.12, WELL_H, 0.06, wallMat, 0, SKY_Y + WELL_H / 2, -0.43, false));
scene.add(box(SHAFT_X * 2 + 0.12, WELL_H, 0.06, wallMat, 0, SKY_Y + WELL_H / 2,  0.43, false));
scene.add(box(0.06, WELL_H, 0.92, wallMat, -SHAFT_X - 0.03, SKY_Y + WELL_H / 2, 0, false));
scene.add(box(0.06, WELL_H, 0.92, wallMat,  SHAFT_X + 0.03, SKY_Y + WELL_H / 2, 0, false));

/* ---------- 楼梯生成（v17：v2 方案——带梯井侧扶手栏杆） ---------- */
const stair = new THREE.Group();
scene.add(stair);

function flight(yBase, dir /* +1: 沿+x 上行, -1: 沿-x 上行 */, zCenter) {
  for (let i = 0; i < STEPS; i++) {
    const x = dir > 0
      ? -RUN_X + i * TREAD + TREAD / 2
      :  RUN_X - i * TREAD - TREAD / 2;
    const yTop = yBase + (i + 1) * RISE;
    stair.add(box(TREAD + 0.02, RISE, FLIGHT_W, slabMat, x, yTop - RISE / 2, zCenter));
    /* 梯井侧栏杆立柱（每隔一步）；
       顶端 = 扶手斜线在该立柱 x 处的实际高度（0.92 - RISE/2），不再穿出扶手 */
    if (i % 2 === 0) {
      const zEdge = zCenter - Math.sign(zCenter) * (FLIGHT_W / 2 - 0.02);
      stair.add(bar(x, yTop, zEdge, x, yTop + (0.92 - RISE / 2), zEdge, 0.006, railMat));
    }
  }
  /* 梯井侧扶手（斜杆） */
  const zEdge = zCenter - Math.sign(zCenter) * (FLIGHT_W / 2 - 0.02);
  const x0 = dir > 0 ? -RUN_X :  RUN_X;
  const x1 = dir > 0 ?  RUN_X : -RUN_X;
  stair.add(bar(x0, yBase + 0.92, zEdge, x1, yBase + STEPS * RISE + 0.92, zEdge, 0.019, railMat));
}

function landing(cx, yTop) {
  stair.add(box(SHAFT_X - RUN_X + 0.02, RISE, SHAFT_Z * 2, slabMat, cx, yTop - RISE / 2, 0));
  /* 平台靠梯井一侧的护栏（横杆 + 立柱） */
  const xEdge = cx - Math.sign(cx) * ((SHAFT_X - RUN_X) / 2 - 0.02);
  const zA = -(FLIGHT_Z - FLIGHT_W / 2) + 0.02; // = -0.38：护栏横跨梯井留空带 z∈[-0.38,0.38]
  const zB = -zA;
  stair.add(bar(xEdge, yTop + 0.92, zA, xEdge, yTop + 0.92, zB, 0.019, railMat));
  stair.add(bar(xEdge, yTop, zA, xEdge, yTop + 0.92, zA, 0.006, railMat));
  stair.add(bar(xEdge, yTop, 0,  xEdge, yTop + 0.92, 0,  0.006, railMat));
  stair.add(bar(xEdge, yTop, zB, xEdge, yTop + 0.92, zB, 0.006, railMat));
}

for (let k = 0; k < LEVELS; k++) {
  const y0 = k * FLOOR_H;
  flight(y0,               +1, -FLIGHT_Z);   // 南段：沿 +x 上至半平台
  landing( (RUN_X + SHAFT_X) / 2, y0 + FLOOR_H / 2);   // 东平台
  flight(y0 + FLOOR_H / 2, -1,  FLIGHT_Z);   // 北段：沿 -x 上至楼层平台
  landing(-(RUN_X + SHAFT_X) / 2, y0 + FLOOR_H);       // 西平台（即本层楼面）
  /* 扶手转角接头：梯段扶手端 ↔ 平台护栏端，补全四角断点（同高度小斜杆） */
  const yE = y0 + FLOOR_H / 2 + 0.92;   // 东平台扶手高度
  const yW = y0 + FLOOR_H + 0.92;       // 西平台扶手高度
  const XE = 1.62, XW = -1.62;          // 平台护栏 x（与 landing() 的 xEdge 一致）
  stair.add(bar( RUN_X, yE, -0.42, XE, yE, -0.38, 0.019, railMat));   // 东·南角
  stair.add(bar( XE, yE,  0.38,  RUN_X, yE,  0.42, 0.019, railMat));  // 东·北角
  stair.add(bar(-RUN_X, yW,  0.42, XW, yW,  0.38, 0.019, railMat));   // 西·北角
  stair.add(bar( XW, yW, -0.38, -RUN_X, yW, -0.42, 0.019, railMat));  // 西·南角（接上层南段）
}
/* 顶层东平台补齐，让顶部对称呼应 */
landing((RUN_X + SHAFT_X) / 2, TOP_Y);
/* 地面层南段底部：落地端柱（扶手起点的收头） */
stair.add(bar(-RUN_X, 0, -0.42, -RUN_X, 0.92, -0.42, 0.022, railMat));

/* ============================================================
   胶囊碰撞系统（FIX COLLISION / CLIPPING ONLY）
   - 镜头挂在胶囊 rig 上：移动先经碰撞解算，再写回 camera
   - 连续碰撞：大位移按 ≤0.08 细分子步，快速滚动/掉帧不隧穿
   - 碰撞体 = 真实建筑几何（80 级踏步 + 9 平台 + 四面墙/地面/门板/天窗框）
   - 滑动碰撞：多触点迭代，去除冲入分量、保留切向位移，90° 角顺滑
   - 调试模式：console 里 window.__collisionDebug = true（默认关闭）
   运镜路径与手感完全不变 —— 胶囊只在“真的会穿”时介入。
============================================================ */
const PLAYER = {
  r: 0.28,            // 胶囊半径（规范 0.25–0.35）
  hh: 0.30,           // 胶囊半高（以眼点为轴心，覆盖镜头近裁面空间）
  h: 1.70,            // 人体全高参考（规范 1.6–1.8）
  eye: 1.58,          // 视高参考
  skin: 0.04,         // 碰撞皮肤（规范 0.03–0.05）
  stepH: 0.25,        // 台阶阈值
  maxSlopeDeg: 45,    // 可行走坡度
  snap: 0.15,         // 地面吸附探测距离
  pos: null,          // 胶囊轴心（= 眼点）Vector3
  grounded: false,
  contacts: []        // 本帧触点（调试可视化）
};
const COS_MAXSLOPE = Math.cos(PLAYER.maxSlopeDeg * Math.PI / 180);

/* ---------- 碰撞体：由真实建筑几何生成（静态 AABB，宽相快速剔除） ---------- */
const COLLIDER = [];
function solid(x0, x1, y0, y1, z0, z1) { COLLIDER.push({ x0, x1, y0, y1, z0, z1 }); }

for (let k = 0; k < LEVELS; k++) {
  const y0 = k * FLOOR_H;
  for (let i = 0; i < STEPS; i++) {
    /* 南段踏步：沿 +x 上行（z < 0） */
    solid(-RUN_X + i * TREAD - 0.01, -RUN_X + (i + 1) * TREAD + 0.03,
      y0 + i * RISE - 0.01, y0 + (i + 1) * RISE + 0.01,
      -FLIGHT_Z - FLIGHT_W / 2 - 0.01, -FLIGHT_Z + FLIGHT_W / 2 + 0.01);
    /* 北段踏步：沿 -x 上行（z > 0） */
    solid(RUN_X - (i + 1) * TREAD - 0.01, RUN_X - i * TREAD + 0.03,
      y0 + FLOOR_H / 2 + i * RISE - 0.01, y0 + FLOOR_H / 2 + (i + 1) * RISE + 0.01,
      FLIGHT_Z - FLIGHT_W / 2 - 0.01, FLIGHT_Z + FLIGHT_W / 2 + 0.01);
  }
  /* 东平台（半层） / 西平台（楼层） */
  solid(RUN_X - 0.01, SHAFT_X + 0.12, y0 + FLOOR_H / 2 - RISE - 0.01, y0 + FLOOR_H / 2 + 0.01, -SHAFT_Z - 0.01, SHAFT_Z + 0.01);
  solid(-SHAFT_X - 0.12, -RUN_X + 0.01, y0 + FLOOR_H - RISE - 0.01, y0 + FLOOR_H + 0.01, -SHAFT_Z - 0.01, SHAFT_Z + 0.01);
}
solid(RUN_X - 0.01, SHAFT_X + 0.12, TOP_Y - RISE - 0.01, TOP_Y + 0.01, -SHAFT_Z - 0.01, SHAFT_Z + 0.01);   // 顶层东平台
/* 四面墙 / 地面 / 每层门板 / 天窗框 */
solid(-SHAFT_X - 0.13, -SHAFT_X + 0.01, -0.2, WALL_TOP + 0.1, -SHAFT_Z - 0.13, SHAFT_Z + 0.13);   // 西墙
solid(SHAFT_X - 0.01, SHAFT_X + 0.13, -0.2, WALL_TOP + 0.1, -SHAFT_Z - 0.13, SHAFT_Z + 0.13);     // 东墙
solid(-SHAFT_X - 0.13, SHAFT_X + 0.13, -0.2, WALL_TOP + 0.1, -SHAFT_Z - 0.13, -SHAFT_Z + 0.01);   // 南墙
solid(-SHAFT_X - 0.13, SHAFT_X + 0.13, -0.2, WALL_TOP + 0.1, SHAFT_Z - 0.01, SHAFT_Z + 0.13);     // 北墙
solid(-SHAFT_X - 0.13, SHAFT_X + 0.13, -0.22, 0.0, -SHAFT_Z - 0.13, SHAFT_Z + 0.13);              // 地面
for (let k = 0; k <= LEVELS; k++) solid(-SHAFT_X - 0.03, -SHAFT_X + 0.06, k * FLOOR_H, k * FLOOR_H + 2.1, -0.48, 0.48);  // 门板
solid(-SHAFT_X - 0.2, SHAFT_X + 0.2, SKY_Y - 0.15, SKY_Y, -1.515, -0.395);   // 天窗南侧框
solid(-SHAFT_X - 0.2, SHAFT_X + 0.2, SKY_Y - 0.15, SKY_Y, 0.395, 1.515);     // 天窗北侧框

/* ---------- 胶囊 vs 盒（窄相）：返回触点（法线指向胶囊），未碰返回 null ---------- */
const _ct = { n: new THREE.Vector3(), pen: 0, px: 0, py: 0, pz: 0 };
function capsuleBoxContact(pos, b) {
  const r = PLAYER.r + PLAYER.skin;
  const yA = pos.y - PLAYER.hh, yB = pos.y + PLAYER.hh;
  /* 轴段（竖直）上离盒最近的点 */
  const ySeg = Math.max(yA, Math.min(yB, Math.max(b.y0, Math.min(b.y1, pos.y))));
  const qx = Math.max(b.x0, Math.min(b.x1, pos.x));
  const qy = Math.max(b.y0, Math.min(b.y1, ySeg));
  const qz = Math.max(b.z0, Math.min(b.z1, pos.z));
  const dx = pos.x - qx, dy = ySeg - qy, dz = pos.z - qz;
  const d2 = dx * dx + dy * dy + dz * dz;
  if (d2 > 1e-12) {
    if (d2 >= r * r) return null;
    const d = Math.sqrt(d2);
    _ct.n.set(dx / d, dy / d, dz / d); _ct.pen = r - d;
    _ct.px = qx; _ct.py = qy; _ct.pz = qz;
    return _ct;
  }
  /* 轴心穿透盒体：先按“踩踏 / 碰头”上下分离（眼点过半箱即从对应面退出），
     避免踏步簇间横推级联振荡；超过 1m 的深穿再退回最小分离轴 */
  const yMid = (b.y0 + b.y1) / 2;
  const upPen = b.y1 - (yA - r), dnPen = (yB + r) - b.y0;
  if (pos.y >= yMid && upPen > 0 && upPen <= 1.0) {
    _ct.n.set(0, 1, 0); _ct.pen = upPen;
    _ct.px = pos.x; _ct.py = b.y1; _ct.pz = pos.z;
    return _ct;
  }
  if (pos.y < yMid && dnPen > 0 && dnPen <= 1.0) {
    _ct.n.set(0, -1, 0); _ct.pen = dnPen;
    _ct.px = pos.x; _ct.py = b.y0; _ct.pz = pos.z;
    return _ct;
  }
  /* 其余情况：胶囊 AABB 六向最小分离轴推出 */
  const cands = [
    [b.x1 - (pos.x - r), 1, 0, 0], [(pos.x + r) - b.x0, -1, 0, 0],
    [upPen, 0, 1, 0], [dnPen, 0, -1, 0],
    [b.z1 - (pos.z - r), 0, 0, 1], [(pos.z + r) - b.z0, 0, 0, -1]
  ];
  let best = null;
  for (let i = 0; i < 6; i++) { const c = cands[i]; if (c[0] > 0 && (!best || c[0] < best[0])) best = c; }
  if (!best) return null;
  _ct.n.set(best[1], best[2], best[3]); _ct.pen = best[0];
  _ct.px = pos.x; _ct.py = ySeg; _ct.pz = pos.z;
  return _ct;
}
/* 宽相：胶囊 AABB vs 盒快速剔除 */
function capsuleOverlaps(pos, b) {
  const r = PLAYER.r + PLAYER.skin;
  return pos.x + r > b.x0 && pos.x - r < b.x1 &&
         pos.y + PLAYER.hh + r > b.y0 && pos.y - PLAYER.hh - r < b.y1 &&
         pos.z + r > b.z0 && pos.z - r < b.z1;
}
function deepestContact(pos) {
  let best = null;
  for (let i = 0; i < COLLIDER.length; i++) {
    const b = COLLIDER[i];
    if (!capsuleOverlaps(pos, b)) continue;
    const c = capsuleBoxContact(pos, b);
    if (c && (!best || c.pen > best.pen)) best = { n: c.n.clone(), pen: c.pen, px: c.px, py: c.py, pz: c.pz };
  }
  return best;
}

/* ---------- 移动解算：currentPosition → desiredPosition 全段连续检测 ---------- */
const _tgt = new THREE.Vector3(), _delta = new THREE.Vector3(), _step = new THREE.Vector3();
function movePlayer(tx, ty, tz) {
  if (!PLAYER.pos) PLAYER.pos = new THREE.Vector3(tx, ty, tz);
  _tgt.set(tx, ty, tz);
  _delta.subVectors(_tgt, PLAYER.pos);
  const dist = _delta.length();
  const sub = Math.max(1, Math.ceil(dist / 0.08));        // 子步 ≤0.08：防快速滚动隧穿
  _step.copy(_delta).multiplyScalar(1 / sub);
  PLAYER.grounded = false;
  PLAYER.contacts.length = 0;
  for (let s = 0; s < sub; s++) {
    PLAYER.pos.add(_step);
    for (let it = 0; it < 4; it++) {                      // 多触点：墙+地 / 90° 角 / 梯+墙
      const c = deepestContact(PLAYER.pos);
      if (!c) break;
      PLAYER.pos.addScaledVector(c.n, c.pen);             // 到达表面前沿法线推出
      const into = _step.dot(c.n);                        // 滑动：去冲入分量，留切向
      if (into < 0) _step.addScaledVector(c.n, -into);
      if (c.n.y > COS_MAXSLOPE) PLAYER.grounded = true;
      if (PLAYER.contacts.length < 16) PLAYER.contacts.push(c);
    }
  }
  /* 地面吸附探测（只更新 grounded 状态，不改高度：运镜路径决定高度，手感不变） */
  if (!PLAYER.grounded) {
    const bottom = PLAYER.pos.y - PLAYER.hh - PLAYER.r;
    for (let i = 0; i < COLLIDER.length; i++) {
      const b = COLLIDER[i];
      if (PLAYER.pos.x + PLAYER.r * 0.7 < b.x0 || PLAYER.pos.x - PLAYER.r * 0.7 > b.x1) continue;
      if (PLAYER.pos.z + PLAYER.r * 0.7 < b.z0 || PLAYER.pos.z - PLAYER.r * 0.7 > b.z1) continue;
      if (b.y1 <= bottom + 0.01 && b.y1 >= bottom - PLAYER.snap) { PLAYER.grounded = true; break; }
    }
  }
  return PLAYER.pos;
}

/* ---------- 碰撞调试模式（默认关闭；console: window.__collisionDebug = true） ---------- */
window.__collisionDebug = false;
let _dbgGroup = null, _dbgCapsule = null, _dbgArrows = [];
function updateCollisionDebug() {
  if (!window.__collisionDebug || !PLAYER.pos) { if (_dbgGroup) _dbgGroup.visible = false; return; }
  if (!_dbgGroup) {
    _dbgGroup = new THREE.Group();
    const pts = [];
    for (const b of COLLIDER) {
      const c = [
        [b.x0, b.y0, b.z0], [b.x1, b.y0, b.z0], [b.x1, b.y0, b.z1], [b.x0, b.y0, b.z1],
        [b.x0, b.y1, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]
      ];
      const E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
      for (let e = 0; e < 12; e++) pts.push(...c[E[e][0]], ...c[E[e][1]]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    _dbgGroup.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x00ff66, depthTest: false, transparent: true, opacity: 0.35 })));
    const wire = new THREE.MeshBasicMaterial({ color: 0xff00ff, wireframe: true, depthTest: false });
    _dbgCapsule = new THREE.Group();
    _dbgCapsule.add(new THREE.Mesh(new THREE.CylinderGeometry(PLAYER.r, PLAYER.r, PLAYER.hh * 2, 12, 1, true), wire));
    const s1 = new THREE.Mesh(new THREE.SphereGeometry(PLAYER.r, 12, 8), wire); s1.position.y = PLAYER.hh;
    const s2 = new THREE.Mesh(new THREE.SphereGeometry(PLAYER.r, 12, 8), wire); s2.position.y = -PLAYER.hh;
    _dbgCapsule.add(s1, s2);
    _dbgGroup.add(_dbgCapsule);
    for (let i = 0; i < 16; i++) {
      const a = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 0.3, 0xffcc00, 0.08, 0.05);
      a.visible = false; _dbgArrows.push(a); _dbgGroup.add(a);
    }
    scene.add(_dbgGroup);
  }
  _dbgGroup.visible = true;
  _dbgCapsule.position.copy(PLAYER.pos);
  _dbgCapsule.children.forEach(m => m.material.color.set(PLAYER.grounded ? 0x00ff66 : 0xff00ff));
  for (let i = 0; i < _dbgArrows.length; i++) {
    const c = PLAYER.contacts[i], a = _dbgArrows[i];
    if (c) { a.visible = true; a.position.set(c.px, c.py, c.pz); a.setDirection(c.n); }
    else a.visible = false;
  }
}

/* ---------- 每层：磨砂窗（东墙） + 入户门（西墙）—— v2 实体模型方案 ---------- */
function window_(yCenter) {
  const w = 1.5, h = 1.9;
  /* 发光磨砂面 */
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glowMat);
  glow.rotation.y = -Math.PI / 2;
  glow.position.set(SHAFT_X - 0.01, yCenter, 0);
  scene.add(glow);
  /* 极简窗框 + 十字梃（v2） */
  const t = 0.045, dep = 0.05, x = SHAFT_X - 0.035;
  scene.add(box(dep, t, w + t * 2, frameMat, x, yCenter + h / 2, 0));
  scene.add(box(dep, t, w + t * 2, frameMat, x, yCenter - h / 2, 0));
  scene.add(box(dep, h, t, frameMat, x, yCenter, -w / 2));
  scene.add(box(dep, h, t, frameMat, x, yCenter,  w / 2));
  scene.add(box(dep, h, t * 0.6, frameMat, x, yCenter, 0));
  scene.add(box(dep, t * 0.6, w, frameMat, x, yCenter, 0));
}
function door_(yFloor) {
  const w = 0.96, h = 2.1, x = -SHAFT_X + 0.02;
  /* 门板 */
  scene.add(box(0.05, h, w, doorMat, x, yFloor + h / 2, 0));
  /* 门套（v2） */
  const t = 0.05;
  scene.add(box(0.07, t, w + t * 2, frameMat, x + 0.005, yFloor + h + t / 2, 0));
  scene.add(box(0.07, h, t, frameMat, x + 0.005, yFloor + h / 2, -w / 2 - t / 2));
  scene.add(box(0.07, h, t, frameMat, x + 0.005, yFloor + h / 2,  w / 2 + t / 2));
  /* 拉手 */
  scene.add(box(0.03, 0.16, 0.03, railMat, x + 0.06, yFloor + 1.02, w / 2 - 0.09));
}
for (let k = 0; k < LEVELS; k++) {
  window_(k * FLOOR_H + FLOOR_H / 2 + 1.15);   // 半平台窗外
  door_(k * FLOOR_H);                          // 西门
}
window_(TOP_Y + 1.0);                          // 顶层高窗

/* ---------- 墙面涂鸦：每层门旁一个手绘上升箭头 ---------- */
for (let k = 0; k < LEVELS; k++) {
  const y0 = k * FLOOR_H, x = -SHAFT_X + 0.04;
  const zA = 0.95, yA = y0 + 0.55;
  /* 折线向上的箭头杆 */
  sseg(sketchPts, x, yA, zA + 0.35, x, yA + 0.25, zA + 0.18, 2, 0.008, 2);
  sseg(sketchPts, x, yA + 0.25, zA + 0.18, x, yA + 0.42, zA + 0.3, 2, 0.008, 2);
  sseg(sketchPts, x, yA + 0.42, zA + 0.3, x, yA + 0.72, zA + 0.14, 2, 0.008, 2);
  /* 箭头 */
  sseg(sketchPts, x, yA + 0.72, zA + 0.14, x, yA + 0.58, zA + 0.05, 2, 0.008, 2);
  sseg(sketchPts, x, yA + 0.72, zA + 0.14, x, yA + 0.55, zA + 0.22, 2, 0.008, 2);
}

/* ---------- 梯井浮尘（墨点） ---------- */
const DUST_N = 240;
const dustGeo = new THREE.BufferGeometry();
const dustPos = new Float32Array(DUST_N * 3);
for (let i = 0; i < DUST_N; i++) {
  dustPos[i * 3]     = (Math.random() - 0.5) * 3.6;
  dustPos[i * 3 + 1] = Math.random() * WALL_TOP;
  dustPos[i * 3 + 2] = (Math.random() - 0.5) * 1.6;
}
dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
  color: 0x6b675e, size: 0.014, transparent: true, opacity: 0.35,
  depthWrite: false, sizeAttenuation: true
}));
scene.add(dust);

/* ---------- 运镜：v14 直上直下 ----------
   位置：固定在梯井中心 (0, z=0) 垂直升降，高度与进度线性；
   每层照片墙带（停止点）附近自动缓行停顿；
   朝向：完全由用户拖动控制，不自动旋转 */
const RIDE_Y0 = 1.5, RIDE_Y1 = TOP_Y + 0.2;       // 起点与终点视高（顶部抬到 D 层照片带之上）

function ride(p) {
  return { y: RIDE_Y0 + (RIDE_Y1 - RIDE_Y0) * p, c: p * LEVELS };   // 匀速：高度与进度线性
}
/* 直上直下：机位固定在井道中心 */
function walkPos(c) {
  return { x: 0, z: 0, phi: 0 };
}

/* ---------- 照片墙停顿：经过每层照片带时自然缓行 ----------
   照片带中心高度 = k*FLOOR_H + 1.74 + 2.5*0.30 ≈ k*3.4 + 2.49 */
const BAND_C = 1.74 + 2.5 * 0.30;
const DWELL_STOPS = [];
for (let k = 0; k < LEVELS; k++) {
  const ys = k * FLOOR_H + BAND_C;
  DWELL_STOPS.push((ys - RIDE_Y0) / (RIDE_Y1 - RIDE_Y0));           // 换算成进度 p
}
const DWELL_W = 0.055;      // 停顿区半宽（进度单位）
const DWELL_MIN = 0.07;     // 停顿区中心的最低速度比
function dwellFactor(p) {
  let d = 1;
  for (const s of DWELL_STOPS) d = Math.min(d, Math.abs(p - s));
  const t = Math.max(0, Math.min(1, d / DWELL_W));
  const sm = t * t * (3 - 2 * t);               // smoothstep
  return DWELL_MIN + (1 - DWELL_MIN) * sm;
}

/* ---------- 2D 手绘工具（卡片描边用） ---------- */
function wobblyRect2D(g, x, y, w, h, jit = 2.2, passes = 2) {
  for (let p = 0; p < passes; p++) {
    g.beginPath();
    const step = 16, pts = [];
    for (let i = 0; i <= w; i += step) pts.push([x + i, y]);
    for (let i = step; i <= h; i += step) pts.push([x + w, y + i]);
    for (let i = w - step; i >= 0; i -= step) pts.push([x + i, y + h]);
    for (let i = h - step; i > 0; i -= step) pts.push([x, y + i]);
    pts.forEach(([px, py], i) => {
      const jx = px + (Math.random() - 0.5) * jit * 2;
      const jy = py + (Math.random() - 0.5) * jit * 2;
      i === 0 ? g.moveTo(jx, jy) : g.lineTo(jx, jy);
    });
    g.closePath(); g.stroke();
  }
}
function wobblyCircle2D(g, cx, cy, r, jit = 1.4, passes = 2) {
  for (let p = 0; p < passes; p++) {
    g.beginPath();
    const n = 18;
    for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI * 2;
      const rr = r + (Math.random() - 0.5) * jit;
      const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
      i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
    }
    g.stroke();
  }
}

/* ---------- 案例墙：作品图片直接上墙 ----------
   有图片的案例 = 带白边的图片卡（像随手贴上墙的展览照片）；
   没有图片的案例 = 黑底白字词条；排布成行但大幅抖动，自然散开 */
const cardMeshes = [];
const cardByCode = {};   // code → 卡片 Object3D（v18 编辑器用）

/* 无英文括号名的案例：手工英文名（策展定名） */
const EN_NAME = {
  "A-02": "Joker", "A-08": "Parasite", "A-09": "Downton Abbey",
  "A-10": "The Truman Show", "A-15": "When a Woman Ascends the Stairs",
  "A-30": "Inception", "A-35": "Vertigo", "A-36": "The Incident",
  "A-37": "The Backrooms", "A-38": "Exit 8", "A-39": "Castlevania",
  "A-40": "The Matrix", "A-59": "2001: A Space Odyssey",
  "B-02": "Aztec Pyramid Stairs", "B-13": "Servants' Staircase",
  "B-22": "Baixiangju Walk-up", "B-24": "Stairwell Miscellany",
  "B-25": "Smokers' Landing", "B-35": "Bramante Staircase",
  "B-36": "Hive & Ant Colony", "B-37": "Deconstructivist Stair",
  "B-38": "DNA Helix & Phyllotaxis",
  "C-01": "Seascape", "C-04": "The Stairwell", "C-05": "Relativity",
  "C-06": "Möbius Strip II", "C-07": "Penrose Stairs", "C-14": "Carceri",
  "C-19": "Test Site", "C-20": "StairMaster",
  "D-02": "Purgatorio", "D-03": "Breakfast at Tiffany's",
  "D-04": "West Side Story", "D-06": "Heart Sutra Stair",
  "D-07": "The Woman on the Stairs", "D-08": "The Quiet Stair",
  "D-16": "Under Shanghai Eaves", "D-17": "Tales of Hulan River",
  "D-18": "Cries in the Drizzle", "D-19": "Combray",
  "D-20": "Life: A User's Manual", "D-21": "Raise the Red Lantern"
};

function stripTexture(c) {
  const H = 96, PAD = 36;
  /* 词条 = 英文名：优先手工定名，其次取括号内英文，最后用原名截断 */
  const mm = String(c.name || "").match(/[（(]([^（）()]*[A-Za-z][^（）()]*)[）)]/);
  let name = EN_NAME[c.code]
          || (mm ? mm[1].trim() : String(c.name || "").split(/\s*[\/(（]/)[0].trim());
  if (name.length > 22) name = name.slice(0, 21) + "…";
  const FONT = "500 42px Arial, 'FZLanTingHeiS-R-GB', '方正兰亭黑简体', sans-serif";
  const g0 = document.createElement("canvas").getContext("2d");
  g0.font = FONT;
  const W = Math.ceil(PAD * 2 + g0.measureText(name).width);
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d");
  /* 绿底 + 黑色无衬线英文（主页绿色 #45fb46） */
  g.fillStyle = "#45fb46"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#111111"; g.textBaseline = "middle"; g.textAlign = "center";
  g.font = FONT;
  g.fillText(name, W / 2, H / 2 + 3);
  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = 4;
  tex.encoding = THREE.sRGBEncoding;
  return { tex, aspect: W / H };
}

/* 照片 → 黑白铅笔复印件：去色 + 提对比 + 罩一层奶油纸色 */
function pencilPhoto(im) {
  const cv = document.createElement("canvas");
  cv.width = im.width; cv.height = im.height;
  const g = cv.getContext("2d");
  g.filter = "grayscale(1) contrast(1.10) brightness(1.04)";
  g.drawImage(im, 0, 0);
  g.filter = "none";
  g.fillStyle = "rgba(255, 255, 255, 0.0)";
  g.fillRect(0, 0, cv.width, cv.height);
  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = 4; tex.encoding = THREE.sRGBEncoding;
  return tex;
}

/* 单张卡片：有图 → 黑白图片卡（纸色边）；无图 → 黑色词条 */
function cardFor(c, imgMap) {
  const im = (c.imgs && c.imgs.length) ? imgMap.get(c.imgs[0]) : null;
  if (im) {
    const aspect = im.width / im.height;
    const hM = 0.15 + Math.random() * 0.07;               // 图片卡有大有小
    const wM = Math.min(1.15, hM * aspect);
    const tex = pencilPhoto(im);
    const grp = new THREE.Group();
    const back = new THREE.Mesh(new THREE.PlaneGeometry(wM + 0.04, hM + 0.04),
                                new THREE.MeshBasicMaterial({ color: 0xffffff }));
    back.position.z = -0.004;                              // 纸边底衬
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(wM, hM),
                               new THREE.MeshBasicMaterial({ map: tex }));
    grp.add(back); grp.add(pic);
    return { obj: grp, hit: pic, wM, hM: hM + 0.04 };
  }
  const { tex, aspect } = stripTexture(c);
  const hM = 0.10, wM = Math.min(0.95, hM * aspect);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(wM, hM),
                           new THREE.MeshBasicMaterial({ map: tex }));
  return { obj: m, hit: m, wM, hM };
}

function layoutCards(perSeries, imgMap) {
  const ROW_BASE = 1.74, ROW_H = 0.30;        // 条带区域（避开梯段与门窗）
  "ABCD".split("").forEach((s, k) => {
    const y0 = k * FLOOR_H;
    /* 三面可用墙的流水排布参数（axis：条沿哪个轴流动） */
    const wallDefs = [
      { axis: "x", fixed: -1.485, ry: 0,           lo: -2.42, hi: 2.42, rows: 6, row0: 0 },  // 北墙
      { axis: "x", fixed:  1.485, ry: Math.PI,     lo: -2.42, hi: 2.42, rows: 6, row0: 0 },  // 南墙
      { axis: "z", fixed: -2.58,  ry: Math.PI / 2, lo: -1.32, hi: 1.32, rows: 3, row0: 3 }   // 西墙（避开下方门）
    ];
    let n = 0;
    const list = perSeries[s];
    for (const wdef of wallDefs) {
      const placed = [];   // 本面墙已贴卡片的包围盒（防穿模：新卡与旧卡重叠时上下挪开）
      for (let row = 0; row < wdef.rows && n < list.length; row++) {
        const absRow = wdef.row0 + row;
        const dir = (absRow % 2 === 0) ? 1 : -1;    // 相邻行斜向交替，成流动感
        const rowJit = (Math.random() - 0.5) * 0.09;  // 整行再错一错
        let cur = wdef.lo + Math.random() * 0.34;
        while (n < list.length) {
          const { obj, hit, wM, hM } = cardFor(list[n], imgMap);
          if (cur + wM > wdef.hi) break;
          const cpos = cur + wM / 2;
          const rowC = y0 + ROW_BASE + absRow * ROW_H + rowJit;
          let yy = rowC + (cpos / wdef.hi) * 0.10 * dir
                   + (Math.random() - 0.5) * 0.16;   // 散开：明显的上下错位
          /* 防穿模：包围盒（含歪斜余量）与已贴卡片重叠时，
             在本行允许带内向上/下挪开；上下都放不下则夹到带边 */
          const halfW = wM / 2 + 0.02;
          const halfH = hM / 2 + (wM / 2) * 0.09 + 0.02;  // 高度 + 歪斜角余量
          const band = ROW_H / 2 + 0.07;                  // 本行可活动的上下界
          for (let iter = 0; iter < 8; iter++) {
            let clash = null;
            for (const b of placed) {
              if (cpos + halfW <= b.x0 || cpos - halfW >= b.x1) continue;
              if (yy + halfH <= b.y0 || yy - halfH >= b.y1) continue;
              clash = b; break;
            }
            if (!clash) break;
            const up = clash.y1 + halfH + 0.015;
            const down = clash.y0 - halfH - 0.015;
            const upOK = up <= rowC + band, downOK = down >= rowC - band;
            if (upOK && (!downOK || up - rowC <= rowC - down)) yy = up;
            else if (downOK) yy = down;
            else { yy = Math.max(rowC - band, Math.min(rowC + band, yy)); break; }
          }
          placed.push({ x0: cpos - halfW, x1: cpos + halfW, y0: yy - halfH, y1: yy + halfH });
          if (wdef.axis === "x") obj.position.set(cpos, yy, wdef.fixed);
          else                   obj.position.set(wdef.fixed, yy, cpos);
          obj.rotation.y = wdef.ry;
          obj.rotation.z = (Math.random() - 0.5) * 0.17;   // 随手贴的歪斜
          hit.userData.i = list[n]._i;
          hit.userData.code = list[n].code;
          scene.add(obj);
          cardMeshes.push(hit);
          cardByCode[list[n].code] = obj;
          cur += wM + 0.10 + Math.random() * 0.24;    // 间距自然松散
          n++;
        }
      }
    }
  });
  PHOTO_EDIT.applyAll();   // v18：应用已保存的手动布局
}

function buildCardWalls() {
  const perSeries = { A: [], B: [], C: [], D: [] };
  CASES.forEach((c, i) => { c._i = i; (perSeries[c.series] || perSeries.A).push(c); });
  /* 先预加载所有首图，拿到真实宽高比后再排布 */
  const srcs = [...new Set(CASES.filter(c => c.imgs && c.imgs.length).map(c => c.imgs[0]))];
  const imgMap = new Map();
  Promise.all(srcs.map(s => new Promise(res => {
    const im = new Image();
    im.onload = () => { imgMap.set(s, im); res(); };
    im.onerror = () => res();
    im.src = s;
  }))).then(() => layoutCards(perSeries, imgMap));
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(buildCardWalls);
else buildCardWalls();

/* ---------- 第一人称视线：拖动环顾（慢速、平滑、不自动旋转） ----------
   抓住场景拖动：向右拖 → 视线向左转（街景式），上下拖动同理；
   俯仰限制在人体自然范围内，不允许翻转 */
const look = { yaw: 0, pitch: 0.12, yawT: 0, pitchT: 0.12, init: false };
const PITCH_MIN = -1.05, PITCH_MAX = 1.25;      // 约 -60° ~ +72°
const LOOK_SPEED = 0.0021;                       // 慢速、精准
const LOOK_EASE  = 0.07;                         // 转向平滑（轻微惯性）

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function pickCard(clientX, clientY) {
  ndc.set(clientX / window.innerWidth * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
  camera.updateMatrixWorld();
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.intersectObjects(cardMeshes)[0];
  return hit ? hit.object.userData.i : -1;
}

let dragging = false, downX = 0, downY = 0, lastLX = 0, lastLY = 0, dragDist = 0;
canvas.addEventListener("pointerdown", e => {
  /* v18 编辑模式：点中卡片 → 选中并开始拖卡片；点空白 → 取消选择，仍可环顾 */
  if (PHOTO_EDIT.on) {
    const code = PHOTO_EDIT.pickCode(e.clientX, e.clientY);
    PHOTO_EDIT.select(code);
    if (code && PHOTO_EDIT.beginDrag(e.clientX, e.clientY)) {
      canvas.style.cursor = "move";
      return;
    }
  }
  dragging = true; dragDist = 0;
  downX = lastLX = e.clientX; downY = lastLY = e.clientY;
});
window.addEventListener("pointermove", e => {
  if (PHOTO_EDIT.dragging) { PHOTO_EDIT.moveTo(e.clientX, e.clientY); return; }
  if (dragging) {
    const dx = e.clientX - lastLX, dy = e.clientY - lastLY;
    lastLX = e.clientX; lastLY = e.clientY;
    dragDist += Math.abs(dx) + Math.abs(dy);
    look.yawT   += dx * LOOK_SPEED;
    look.pitchT  = Math.max(PITCH_MIN, Math.min(PITCH_MAX, look.pitchT + dy * LOOK_SPEED));
    canvas.style.cursor = "grabbing";
  } else {
    const hi = cardMeshes.length ? pickCard(e.clientX, e.clientY) : -1;
    if (PHOTO_EDIT.on) { canvas.style.cursor = hi >= 0 ? "move" : "grab"; return; }  // 编辑模式不做 hover 放大
    canvas.style.cursor = hi >= 0 ? "pointer" : "grab";
    /* hover：词条非常轻微地放大 */
    if (hi !== hoverIdx) {
      if (hoverMesh) hoverMesh.scale.setScalar(hoverMesh.userData.baseS || 1);
      hoverMesh = hi >= 0 ? cardMeshes.find(m => m.userData.i === hi) : null;
      if (hoverMesh) hoverMesh.scale.setScalar((hoverMesh.userData.baseS || 1) * 1.08);
      hoverIdx = hi;
    }
  }
}, { passive: true });
let hoverIdx = -1, hoverMesh = null;
window.addEventListener("pointerup", e => {
  if (PHOTO_EDIT.dragging) { PHOTO_EDIT.endDrag(); return; }
  if (!dragging) return;
  dragging = false;
  canvas.style.cursor = "grab";
  /* 原地轻点（位移 ≤6px）才算点卡片 */
  if (dragDist <= 6 && Math.hypot(e.clientX - downX, e.clientY - downY) <= 6) {
    if (PHOTO_EDIT.on) return;                    // 编辑模式：选择已在 pointerdown 完成
    const i = pickCard(e.clientX, e.clientY);
    if (i >= 0) {
      const mesh = cardMeshes.find(m => m.userData.i === i);
      const c = CASES[i];
      /* v19：有照片的案例 → 拿下照片 + 翻页看简介；纯文字词条 → 维持侧边面板 */
      if (c && c.imgs && c.imgs.length && mesh) openPeel(i, mesh);
      else openPanel(i);
    }
  }
});

/* ============================================================
   v18 照片布局编辑器
   - 按 E 或点右下角「✋ 调整照片」进入/退出
   - 点选照片 → 沿所在墙面拖动；方向键微调（Shift=大步）
     [ ] 旋转歪斜角，- / = 缩放
   - 任何改动自动存入 localStorage（v18-photo-layout），刷新后保持
   - 「导出 JSON」下载全部照片坐标，发回给我即可固化进 HTML
============================================================ */
const PHOTO_EDIT = (() => {
  const KEY = "v18-photo-layout";
  const api = { on: false, dragging: false };
  let selCode = null, helper = null;
  let ov = {};
  try { ov = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { ov = {}; }
  const dragPlane = new THREE.Plane(), grabOff = new THREE.Vector3(), hitP = new THREE.Vector3();

  function save() { try { localStorage.setItem(KEY, JSON.stringify(ov)); } catch (e) {} }
  function rec(code) {
    const o = cardByCode[code]; if (!o) return;
    ov[code] = { p: [+o.position.x.toFixed(4), +o.position.y.toFixed(4), +o.position.z.toFixed(4)],
                 ry: +o.rotation.y.toFixed(4), rz: +o.rotation.z.toFixed(4), s: +o.scale.x.toFixed(4) };
  }
  function captureAll() { for (const code in cardByCode) rec(code); save(); }
  api.applyAll = function () {
    for (const code in ov) {
      const o = cardByCode[code], r = ov[code];
      if (!o || !r) continue;
      o.position.set(r.p[0], r.p[1], r.p[2]);
      o.rotation.y = r.ry; o.rotation.z = r.rz;
      o.scale.setScalar(r.s); o.userData.baseS = r.s;
    }
  };
  api.pickCode = function (x, y) {
    const i = pickCard(x, y);
    if (i < 0) return null;
    const m = cardMeshes.find(mm => mm.userData.i === i);
    return m ? m.userData.code : null;
  };

  /* ---- 选中高亮框 ---- */
  function highlight() {
    if (helper) { scene.remove(helper); helper.geometry.dispose(); helper.material.dispose(); helper = null; }
    const o = selCode && cardByCode[selCode];
    if (o) { helper = new THREE.BoxHelper(o, 0xff3355); scene.add(helper); }
  }
  api.select = function (code) { selCode = code; highlight(); updateBar(); };

  /* ---- 拖动：限制在所在墙面的平面内 ---- */
  api.beginDrag = function (x, y) {
    const o = selCode && cardByCode[selCode]; if (!o) return false;
    const n = new THREE.Vector3(Math.sin(o.rotation.y), 0, Math.cos(o.rotation.y));
    dragPlane.setFromNormalAndCoplanarPoint(n, o.position);
    ndc.set(x / window.innerWidth * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    camera.updateMatrixWorld(); raycaster.setFromCamera(ndc, camera);
    if (!raycaster.ray.intersectPlane(dragPlane, hitP)) return false;
    grabOff.copy(o.position).sub(hitP);
    api.dragging = true;
    return true;
  };
  api.moveTo = function (x, y) {
    const o = selCode && cardByCode[selCode]; if (!o) return;
    ndc.set(x / window.innerWidth * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    camera.updateMatrixWorld(); raycaster.setFromCamera(ndc, camera);
    if (!raycaster.ray.intersectPlane(dragPlane, hitP)) return;
    hitP.add(grabOff);
    const n = dragPlane.normal;   // 西墙（法线±x）动 z，北/南墙动 x；y 全楼范围
    if (Math.abs(n.x) > 0.5) { hitP.x = o.position.x; hitP.z = Math.max(-1.30, Math.min(1.30, hitP.z)); }
    else                     { hitP.z = o.position.z; hitP.x = Math.max(-2.40, Math.min(2.40, hitP.x)); }
    hitP.y = Math.max(0.25, Math.min(WALL_TOP - 0.45, hitP.y));
    o.position.copy(hitP);
    if (helper) helper.update();
    updateBar();
  };
  api.endDrag = function () { if (!api.dragging) return; api.dragging = false; rec(selCode); save(); };

  /* ---- 键盘微调 ---- */
  function nudge(dx, dy) {
    const o = selCode && cardByCode[selCode]; if (!o) return;
    const nx = Math.sin(o.rotation.y);
    if (Math.abs(nx) > 0.5) o.position.z = Math.max(-1.30, Math.min(1.30, o.position.z + dx));
    else                    o.position.x = Math.max(-2.40, Math.min(2.40, o.position.x + dx));
    o.position.y = Math.max(0.25, Math.min(WALL_TOP - 0.45, o.position.y + dy));
    rec(selCode); save(); if (helper) helper.update(); updateBar();
  }
  function rotate(d) { const o = selCode && cardByCode[selCode]; if (!o) return; o.rotation.z += d; rec(selCode); save(); if (helper) helper.update(); }
  function scaleBy(d) {
    const o = selCode && cardByCode[selCode]; if (!o) return;
    const s = Math.max(0.4, Math.min(2.5, o.scale.x + d));
    o.scale.setScalar(s); o.userData.baseS = s;
    rec(selCode); save(); if (helper) helper.update(); updateBar();
  }

  /* ---- 工具栏 UI ---- */
  const BTN = "background:#fff;border:1px solid #111;padding:2px 8px;font:inherit;cursor:pointer;letter-spacing:.05em";
  const bar = document.createElement("div");
  bar.style.cssText = "position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:9999;display:none;" +
    "background:rgba(255,255,255,.94);border:1px solid #111;padding:8px 12px;align-items:center;gap:6px;" +
    "font:11px/1.6 'Space Grotesk','Noto Sans SC',monospace;letter-spacing:.06em;color:#111;box-shadow:4px 4px 0 rgba(0,0,0,.12)";
  const info = document.createElement("span"); info.style.cssText = "font-weight:700;margin-right:6px";
  bar.appendChild(info);
  function mkBtn(t, fn, title) {
    const b = document.createElement("button"); b.textContent = t; b.style.cssText = BTN;
    if (title) b.title = title;
    b.addEventListener("click", fn); bar.appendChild(b); return b;
  }
  mkBtn("⟲", () => rotate(0.03), "左旋 [");
  mkBtn("⟳", () => rotate(-0.03), "右旋 ]");
  mkBtn("－", () => scaleBy(-0.05), "缩小 -");
  mkBtn("＋", () => scaleBy(0.05), "放大 =");
  mkBtn("导出 JSON", exportJSON, "下载全部照片坐标（可发回固化进 HTML）");
  mkBtn("导入", () => fileIn.click(), "导入 photo-layout.json");
  mkBtn("重置布局", () => { if (confirm("清除所有手动调整，重新随机排布？")) { ov = {}; try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); } });
  mkBtn("✓ 完成", () => toggle(false), "退出编辑模式 (E)");
  document.body.appendChild(bar);
  const fileIn = document.createElement("input");
  fileIn.type = "file"; fileIn.accept = ".json,application/json"; fileIn.style.display = "none";
  fileIn.addEventListener("change", () => {
    const f = fileIn.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try { const j = JSON.parse(rd.result); if (j && typeof j === "object") { ov = j; save(); api.applyAll(); highlight(); updateBar(); } }
      catch (e) { alert("JSON 解析失败"); }
    };
    rd.readAsText(f); fileIn.value = "";
  });
  document.body.appendChild(fileIn);
  function updateBar() {
    if (!api.on) return;
    if (!selCode) { info.textContent = "编辑模式 · 点击照片选中"; return; }
    const o = cardByCode[selCode];
    info.textContent = selCode + "  x=" + o.position.x.toFixed(2) + " y=" + o.position.y.toFixed(2) +
      " z=" + o.position.z.toFixed(2) + "  " + Math.round(o.scale.x * 100) + "%";
  }
  function exportJSON() {
    captureAll();   // 导出前冻结全部卡片当前位置
    const blob = new Blob([JSON.stringify(ov, null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "photo-layout.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /* ---- 右下角开关按钮 ---- */
  const toggleBtn = document.createElement("button");
  toggleBtn.id = "editToggle";
  toggleBtn.textContent = "✋ 调整照片 (E)";
  toggleBtn.style.cssText = "position:fixed;bottom:16px;right:16px;z-index:9999;" + BTN +
    ";background:rgba(255,255,255,.92);padding:6px 12px;box-shadow:3px 3px 0 rgba(0,0,0,.12)";
  toggleBtn.addEventListener("click", () => toggle());
  document.body.appendChild(toggleBtn);

  function toggle(force) {
    const want = force !== undefined ? force : !api.on;
    if (want === api.on) return;
    if (want && !cardMeshes.length) return;   // 照片还没加载完
    api.on = want;
    if (want) {
      if (!Object.keys(ov).length) captureAll();   // 首次进入：冻结当前随机布局
      if (hoverMesh) { hoverMesh.scale.setScalar(hoverMesh.userData.baseS || 1); hoverMesh = null; hoverIdx = -1; }
      bar.style.display = "flex";
      toggleBtn.style.background = "#111"; toggleBtn.style.color = "#fff";
    } else {
      api.select(null); api.dragging = false;
      bar.style.display = "none";
      toggleBtn.style.background = "rgba(255,255,255,.92)"; toggleBtn.style.color = "#111";
      canvas.style.cursor = "grab";
    }
    updateBar();
  }
  api.toggle = toggle;

  /* ---- 快捷键 ---- */
  window.addEventListener("keydown", e => {
    const tag = (document.activeElement && document.activeElement.tagName) || "";
    if (/INPUT|TEXTAREA/.test(tag)) return;
    if (e.key === "e" || e.key === "E") { toggle(); return; }
    if (!api.on || !selCode) return;
    const st = e.shiftKey ? 0.05 : 0.01;
    if (e.key === "ArrowLeft")       { nudge(-st, 0); e.preventDefault(); }
    else if (e.key === "ArrowRight") { nudge(st, 0);  e.preventDefault(); }
    else if (e.key === "ArrowUp")    { nudge(0, st);  e.preventDefault(); }
    else if (e.key === "ArrowDown")  { nudge(0, -st); e.preventDefault(); }
    else if (e.key === "[") rotate(0.03);
    else if (e.key === "]") rotate(-0.03);
    else if (e.key === "-" || e.key === "_") scaleBy(-0.05);
    else if (e.key === "=" || e.key === "+") scaleBy(0.05);
    else if (e.key === "Escape") toggle(false);
  });

  return api;
})();

