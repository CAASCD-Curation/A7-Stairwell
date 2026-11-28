import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/* 转场说明（2026-11 定稿）：点击箭头后，纯白色竖条色块像百叶窗叶片一样
   从右往左依次合上（与开屏黑白竖条呼应），整屏变白后整层淡出，
   露出同为白场的滚动楼梯——白接白，无缝。 */

/* ------------------------------------------------------------------ */
/*  黑白百叶窗开屏（移植自 黑白百叶页/scene.js）：折纸式褶皱墙，          */
/*  交替斜面一面白一面黑，各贴一整张大图；鼠标左右移动控制墙面转角，      */
/*  右滑到黑色面展开时绿色圆圈箭头线条生长、可点击进入滚动楼梯。          */
/* ------------------------------------------------------------------ */

const SIDE_CONTENT = {
  white: { image: '/content/white.jpg', title: 'WHITE', subtitle: '白色面 · 一整幅图案横跨所有斜面' },
  black: { image: '/content/black.jpg', title: 'BLACK', subtitle: '黑色面 · 一整幅图案横跨所有斜面' },
};

const ARROW_START = 0.4;  // 鼠标位置（-1~1）超过此值箭头开始生长
const ARROW_FULL = 0.95;  // 到达此值箭头完整、可点击
const ARROW_LEN = 101;

const RUN = 2.4;
const DEPTH = 2.4;
const HEIGHT = 30;
const SEG = 48;
const X0 = (-SEG * RUN) / 2;
const VIEW_H = 11;
const CAM_D = 100;
const MAX_ROT = (46 * Math.PI) / 180;
const EDGE_FULL = 0.72;
const FONT = '"Helvetica Neue", Arial, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

// 确定性随机（占位图案用，每次加载一致）
function mulberry32(a: number) {
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261106);

const FACE_LEN = Math.hypot(RUN, DEPTH);
const SLICES = SEG / 2;
const SLICE_W = 160;
const TEX_W = SLICE_W * SLICES;
const TEX_H = Math.round((SLICE_W * HEIGHT) / FACE_LEN);
const VERT_FRAC = (2 * VIEW_H) / HEIGHT;

const easeOutCubic = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片加载失败: ' + src));
    img.src = src;
  });
}

function paintPlaceholder(g: CanvasRenderingContext2D, dark: boolean, cfg: { title: string; subtitle: string }) {
  const W = TEX_W, H = TEX_H;
  const fg = dark ? '#f6f5f2' : '#111111';
  const bg = dark ? '#0b0b0b' : '#f6f5f2';
  const sub = dark ? 'rgba(246,245,242,.55)' : 'rgba(17,17,17,.55)';
  const faint = dark ? 'rgba(246,245,242,.18)' : 'rgba(17,17,17,.16)';
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = faint;
  g.lineWidth = H * 0.006;
  g.beginPath();
  g.moveTo(0, 0); g.lineTo(W, H);
  g.moveTo(W, 0); g.lineTo(0, H);
  g.stroke();
  g.strokeStyle = fg;
  g.lineWidth = H * 0.022;
  g.beginPath(); g.arc(W / 2, H / 2, H * 0.4, 0, Math.PI * 2); g.stroke();
  g.lineWidth = H * 0.008;
  g.beginPath(); g.arc(W / 2, H / 2, H * 0.3, 0, Math.PI * 2); g.stroke();
  g.fillStyle = faint;
  for (let i = 0; i < 30; i++) {
    const s = H * (0.015 + rand() * 0.03);
    g.fillRect(rand() * (W - s), rand() * (H - s), s, s);
  }
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 ${Math.round(H * 0.3)}px ${FONT}`;
  g.fillText(cfg.title, W / 2, H * 0.44);
  g.fillStyle = sub;
  g.font = `500 ${Math.round(H * 0.045)}px ${FONT}`;
  g.fillText(cfg.subtitle, W / 2, H * 0.66);
  g.fillStyle = fg;
  g.fillRect(0, H * 0.1, H * 0.03, H * 0.12);
  g.fillRect(W - H * 0.03, H * 0.78, H * 0.03, H * 0.12);
}

interface Props {
  leaving: boolean; // true → 整页向右滑出，露出滚动楼梯
  onEnter: () => void;
}

export default function BlindsIntro({ leaving, onEnter }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const arrowRef = useRef<HTMLDivElement>(null);
  const onEnterRef = useRef(onEnter);
  onEnterRef.current = onEnter;
  // 转场：leaving → 白色竖条从右往左合上；全白后整层淡出
  const [fading, setFading] = useState(false);
  useEffect(() => {
    if (!leaving) return;
    // 条块动画总时长 = 单条 0.62s + 错峰 11×0.055s ≈ 1.22s，之后淡出
    const t = window.setTimeout(() => setFading(true), 1220);
    return () => window.clearTimeout(t);
  }, [leaving]);

  useEffect(() => {
    const mount = mountRef.current!;
    const arrowEl = arrowRef.current!;
    const arrowLines = [...arrowEl.querySelectorAll('circle, line, path')] as SVGElement[];
    for (const line of arrowLines) {
      line.style.strokeDasharray = `${ARROW_LEN}`;
      line.style.strokeDashoffset = `${ARROW_LEN}`;
    }
    function updateArrow(u: number) {
      const raw = Math.min(1, Math.max(0, (u - ARROW_START) / (ARROW_FULL - ARROW_START)));
      const p = easeOutCubic(raw);
      arrowEl.style.opacity = Math.min(1, raw * 3).toFixed(3);
      arrowEl.style.transform = `translateY(-50%) translateX(${(-14 * (1 - p)).toFixed(2)}px)`;
      const qRing = easeOutCubic(raw / 0.5);
      const qShaft = easeOutCubic((raw - 0.35) / 0.4);
      const qHead = easeOutCubic((raw - 0.68) / 0.32);
      const [ring, shaft, ...head] = arrowLines;
      if (ring) ring.style.strokeDashoffset = (ARROW_LEN * (1 - qRing)).toFixed(2);
      if (shaft) shaft.style.strokeDashoffset = (ARROW_LEN * (1 - qShaft)).toFixed(2);
      for (const line of head) line.style.strokeDashoffset = (ARROW_LEN * (1 - qHead)).toFixed(2);
      arrowEl.classList.toggle('ready', raw >= 0.985);
    }

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.toneMapping = THREE.NoToneMapping;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0b0b);

    const orthoFrustum = (aspect: number) => ({
      left: -VIEW_H * aspect, right: VIEW_H * aspect, top: VIEW_H, bottom: -VIEW_H,
    });
    const camera = new THREE.OrthographicCamera(
      ...Object.values(orthoFrustum(mount.clientWidth / mount.clientHeight)),
      0.1, 300,
    );
    camera.position.set(0, 0, CAM_D);
    camera.lookAt(0, 0, 0);

    function visibleFracX() {
      const half =
        (VIEW_H * (mount.clientWidth / mount.clientHeight) + (DEPTH / 2) * Math.sin(MAX_ROT)) /
        Math.cos(MAX_ROT);
      return Math.min(1, (2 * half) / (SEG * RUN));
    }

    async function makeSideTexture(side: 'white' | 'black', cfg: { image: string; title: string; subtitle: string }) {
      const canvas = document.createElement('canvas');
      canvas.width = TEX_W;
      canvas.height = TEX_H;
      const g = canvas.getContext('2d')!;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      let img: HTMLImageElement | null = null;
      try {
        img = await loadImage(cfg.image);
      } catch (err) {
        console.warn(String(err), '— 改用示例图案');
      }
      const refit = () => {
        if (!img) {
          paintPlaceholder(g, side === 'black', cfg);
        } else {
          const FIT_SCALE = 0.92;
          const zw = TEX_W * Math.max(0.2, visibleFracX() - 0.04);
          const zh = TEX_H * (VERT_FRAC - 0.02);
          const s = Math.min(zw / img.width, zh / img.height) * FIT_SCALE;
          const w = img.width * s, h = img.height * s;
          const dx = (TEX_W - w) / 2, dy = (TEX_H - h) / 2;
          const iw = img.width, ih = img.height;
          g.drawImage(img, 0, 0, iw, 1, dx, 0, w, dy);
          g.drawImage(img, 0, ih - 1, iw, 1, dx, dy + h, w, TEX_H - dy - h);
          g.drawImage(img, 0, 0, 1, ih, 0, 0, dx, TEX_H);
          g.drawImage(img, iw - 1, 0, 1, ih, dx + w, 0, TEX_W - dx - w, TEX_H);
          g.drawImage(img, dx, dy, w, h);
        }
        tex.needsUpdate = true;
      };
      refit();
      return { tex, refit };
    }

    const wall = new THREE.Group();
    const sideRefits: (() => void)[] = [];
    let disposed = false;

    async function buildWall() {
      const [whiteSide, blackSide] = await Promise.all([
        makeSideTexture('white', SIDE_CONTENT.white),
        makeSideTexture('black', SIDE_CONTENT.black),
      ]);
      if (disposed) return;
      sideRefits.push(whiteSide.refit, blackSide.refit);
      const whiteMat = new THREE.MeshBasicMaterial({ map: whiteSide.tex });
      const blackMat = new THREE.MeshBasicMaterial({ map: blackSide.tex });
      for (let k = 0; k < SEG; k++) {
        const zA = k % 2 === 0 ? -DEPTH / 2 : DEPTH / 2;
        const zB = -zA;
        const xA = X0 + k * RUN;
        let nx = -(zB - zA);
        const nz = RUN;
        const nl = Math.hypot(nx, nz);
        nx /= nl;
        const isWhiteFace = nx > 0;
        const slice = Math.floor(k / 2);
        const geo = new THREE.PlaneGeometry(FACE_LEN, HEIGHT);
        const uv = geo.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setX(i, (slice + uv.getX(i)) / SLICES);
        const mesh = new THREE.Mesh(geo, isWhiteFace ? whiteMat : blackMat);
        mesh.position.set(xA + RUN / 2, 0, 0);
        mesh.rotation.y = Math.atan2(nx, nz / nl);
        wall.add(mesh);
      }
      scene.add(wall);
    }

    let targetU = 0, targetV = 0, u = 0, v = 0;
    function applyView(uu: number, vv: number) {
      wall.rotation.y = uu * MAX_ROT;
      wall.rotation.x = vv * 0.06;
      updateArrow(uu);
    }
    const onPointerMove = (e: PointerEvent) => {
      const raw = (e.clientX / mount.clientWidth) * 2 - 1;
      targetU = Math.max(-1, Math.min(1, raw / EDGE_FULL));
      targetV = (e.clientY / mount.clientHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onPointerMove);

    const onResize = () => {
      const f = orthoFrustum(mount.clientWidth / mount.clientHeight);
      camera.left = f.left;
      camera.right = f.right;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
      sideRefits.forEach((fn) => fn());
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    function animate() {
      const dt = Math.min(clock.getDelta(), 0.1);
      const k = 1 - Math.exp(-dt * 3.2);
      u += (targetU - u) * k;
      v += (targetV - v) * k;
      applyView(u, v);
      renderer.render(scene, camera);
    }

    buildWall().then(() => {
      if (disposed) return;
      applyView(0, 0);
      renderer.render(scene, camera);
      renderer.setAnimationLoop(animate);
    });

    return () => {
      disposed = true;
      renderer.setAnimationLoop(null);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      wall.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          const m = o.material as THREE.MeshBasicMaterial;
          m.map?.dispose();
          m.dispose();
        }
      });
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, []);

  const onArrowClick = () => {
    if (arrowRef.current?.classList.contains('ready')) onEnterRef.current();
  };

  // 条数取墙面可见斜面数的一半（每两个斜面合并为一条），
  // 与墙面参数同源，但更疏朗
  const SLATS = Math.max(
    4,
    Math.round((2 * VIEW_H * (window.innerWidth / window.innerHeight)) / (RUN * 2)),
  );
  // 角标与墙面字形（贴图内容）的左右边缘对齐：
  // 贴图以 FIT_SCALE=0.92 居中绘制，可见宽占比 vf 与正交视锥同源；
  // 末尾再减 4% 补偿图片内部留白，使文字对齐字形视觉边缘
  const aspect = window.innerWidth / window.innerHeight;
  const halfW = VIEW_H * aspect;
  const vf = Math.min(1, (2 * halfW) / (SEG * RUN));
  const edgeMargin = Math.min(
    0.3,
    Math.max(0.02, 0.5 - ((0.46 * vf - 0.0184) * (SEG * RUN)) / (2 * halfW) - 0.04),
  );
  return (
    <div className={`blinds-intro ${fading ? 'blinds-fade' : ''}`}>
      <div ref={mountRef} className="blinds-mount" />
      {leaving && (
        <div className="blinds-slats" aria-hidden="true">
          {Array.from({ length: SLATS }, (_, i) => (
            <div
              key={i}
              className="blinds-slat"
              style={{
                left: `${(i / SLATS) * 100}vw`,
                width: `${100 / SLATS + 0.4}vw`, // 微重叠防露缝
                /* 最右的条先动，从右往左依次合上 */
                animationDelay: `${(SLATS - 1 - i) * 0.055}s`,
              }}
            />
          ))}
        </div>
      )}
      {!leaving && <div className="blinds-hint">← 移动鼠标 →</div>}
      {!leaving && (
        <div className="blinds-corner blinds-corner-bl" style={{ left: `${edgeMargin * 100}%` }}>
          楼梯间 STAIRCASE
        </div>
      )}
      {!leaving && (
        <div className="blinds-corner blinds-corner-br" style={{ right: `${edgeMargin * 100}%` }}>
          之间
        </div>
      )}
      {!leaving && (
        <div id="enter-arrow" ref={arrowRef} role="button" aria-label="进入网站" onClick={onArrowClick}>
          <svg viewBox="0 0 200 200" fill="none" stroke="#2ef02d" strokeWidth="9" strokeLinecap="butt" strokeLinejoin="miter">
            <circle cx="100" cy="100" r="78" pathLength={100} />
            <line x1="62" y1="100" x2="140" y2="100" pathLength={100} />
            <path d="M106 68 L140 100 L106 132" pathLength={100} />
          </svg>
        </div>
      )}
    </div>
  );
}
