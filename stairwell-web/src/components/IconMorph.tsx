import { useEffect, useRef, useState } from 'react';

/* ------------------------------------------------------------------ */
/*  IconMorph —— 斜面片 ⇄ 立方体 形变小图标（帧动画驱动 canvas）            */
/*  帧布局：0 = 斜面片（滚动楼梯），58 = 立方体（立体楼梯），116 ≈ 0        */
/*  悬停即形变预览目标态，移开回到本态；双向最短路播放                      */
/* ------------------------------------------------------------------ */
const FRAME_FLAT = 0;
const FRAME_CUBE = 58;
const FRAME_COUNT = 117; // 0..116，116 与 0 同形
const FRAME_SIZE = 192;
const SRC = '/icons/icon-morph-strip.png';
const FRAMES_PER_MS = 59 / 850; // 形变速率：59 帧 / 850ms

let spriteImg: HTMLImageElement | null = null;
let spriteLoading: Promise<HTMLImageElement> | null = null;
function loadSprite(): Promise<HTMLImageElement> {
  if (spriteImg) return Promise.resolve(spriteImg);
  if (!spriteLoading) {
    spriteLoading = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        spriteImg = img;
        resolve(img);
      };
      img.onerror = reject;
      img.src = SRC;
    });
  }
  return spriteLoading;
}

interface Props {
  cube: boolean; // 本态：true=立方体（立体楼梯），false=斜面片（滚动楼梯）
  size?: number;
  title?: string;
}

export default function IconMorph({ cube, size = 24, title }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(cube ? FRAME_CUBE : FRAME_FLAT);
  const rafRef = useRef(0);
  const [hover, setHover] = useState(false);
  // 悬停时预览目标态：本态与悬停取反
  const targetRef = useRef(FRAME_FLAT);
  targetRef.current = cube !== hover ? FRAME_CUBE : FRAME_FLAT;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(dpr, dpr);

    const draw = (f: number) => {
      if (!spriteImg) return;
      const i = Math.max(0, Math.min(FRAME_COUNT - 1, Math.round(f)));
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(
        spriteImg,
        i * FRAME_SIZE,
        0,
        FRAME_SIZE,
        FRAME_SIZE,
        0,
        0,
        size,
        size,
      );
    };

    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - last, 100);
      last = now;
      const target = targetRef.current;
      let cur = frameRef.current;

      // 环形最短路：正向 0→58→116→0，反向即倒放
      const fwd = (((target - cur) % FRAME_COUNT) + FRAME_COUNT) % FRAME_COUNT;
      if (fwd > 0.5) {
        const dir = fwd <= FRAME_COUNT / 2 ? 1 : -1;
        const dist = dir === 1 ? fwd : FRAME_COUNT - fwd;
        const step = Math.min(dist, FRAMES_PER_MS * dt);
        cur = (((cur + dir * step) % FRAME_COUNT) + FRAME_COUNT) % FRAME_COUNT;
        if (Math.abs(cur - FRAME_COUNT) < 0.5 || cur < 0.5) cur = 0;
        frameRef.current = cur;
      }
      draw(cur);
      rafRef.current = requestAnimationFrame(tick);
    };

    let cancelled = false;
    loadSprite().then(() => {
      if (cancelled) return;
      draw(frameRef.current); // 立即画静态帧，隐藏标签页 rAF 暂停时也有图标
      rafRef.current = requestAnimationFrame(tick);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
    };
  }, [size]);

  return (
    <canvas
      ref={canvasRef}
      className="icon-morph"
      style={{ width: size, height: size }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      role="button"
      aria-label={title}
      title={title}
    />
  );
}
