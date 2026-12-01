import { useCallback, useEffect, useState } from 'react';
import { Route, Routes } from 'react-router';
import './App.css';
import StairScene, { makeTextTexture } from '@/components/StairScene';
import BlindsIntro from '@/components/BlindsIntro';
import IconMorph from '@/components/IconMorph';
import TuningPanel from '@/components/TuningPanel'; // eslint-disable-line @typescript-eslint/no-unused-vars -- 面板已隐藏，保留以便恢复
void TuningPanel;
import CasePage from '@/pages/CasePage';
import LitiPage from '@/pages/LitiPage';
import { motionStore } from '@/lib/motion';
import { dichotomyTextForStep, dichotomyZhTextForStep, DICH_LETTERS } from '@/data/steps';

function StairPage() {
  // 调试导出：window.__stepTexture(0..9) 返回该级台阶贴图的 PNG dataURL
  useEffect(() => {
    (window as unknown as Record<string, unknown>).__motion = motionStore;
    (window as unknown as Record<string, unknown>).__stepTexture = (
      i: number,
      bg?: string,
      bordered?: boolean,
      invertT?: number,
    ) =>
      (makeTextTexture(i, bg, bordered, invertT).image as HTMLCanvasElement).toDataURL(
        'image/png',
      );
  }, []);

  const [launching, setLaunching] = useState(false);
  // 从索引页返回：楼梯从左滑回复位，衔接索引页条目收拢的镜像转场
  const [returning] = useState(() => {
    try {
      if (sessionStorage.getItem('fromIndex') === '1') {
        sessionStorage.removeItem('fromIndex');
        return true;
      }
    } catch { /* 隐私模式忽略 */ }
    return false;
  });
  // dock = 立体楼梯 iframe 已挂载（加载中，透明）；dockIn = 加载完成淡入
  const [dock, setDock] = useState(false);
  const [dockIn, setDockIn] = useState(false);

  // 点击「立体楼梯」：楼梯猛然加速上冲、没入白雾；
  // 随后立体楼梯在同一画面内淡入接上 —— 两个楼梯模型自然衔接
  const onLaunch = useCallback(() => {
    if (launching) return;
    setLaunching(true);
    setPanelOn(false);
    setPanelPending(null);
    motionStore.boost = true;
    window.setTimeout(() => setDock(true), 1100);
  }, [launching]);

  // 立体楼梯加载完成：淡入接管画面，主页楼梯在底层回到巡航（返回时原位续走）
  const onDockLoad = useCallback(() => {
    setDockIn(true);
    motionStore.boost = false;
  }, []);

  // 返回文字楼梯：立体楼梯淡出后卸载，恢复入口按钮
  const onUndock = useCallback(() => {
    setDockIn(false);
    setLaunching(false);
    window.setTimeout(() => setDock(false), 500);
  }, []);

  // 立体楼梯导航栏点「滚动楼梯 Stair」→ iframe postMessage 通知主页返回
  useEffect(() => {
    const onMsg = (e: Event) => {
      if ((e as MessageEvent).data?.type === 'liti-undock') onUndock();
    };
    window.addEventListener('MESSAGE'.toLowerCase(), onMsg);
    return () => window.removeEventListener('MESSAGE'.toLowerCase(), onMsg);
  }, [onUndock]);

  // 网格吸附：格宽 = 视口宽 ÷ 最近整数格数，左右边缘的格子永远完整
  const [gridCell, setGridCell] = useState(32);
  useEffect(() => {
    const applyGrid = () => {
      const n = Math.max(1, Math.round(window.innerWidth / 32));
      const cell = window.innerWidth / n;
      document.documentElement.style.setProperty(
        '--grid-cell',
        `${cell}px`,
      );
      setGridCell(cell);
      snapHeroLines();
    };
    // 每行条幅的高度吸附为格宽的整数倍：hero 顶边已在网格线上，
    // 各行高度取整后，每一行的上下边都精确落在网格线上
    const snapHeroLines = () => {
      const cell =
        parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue('--grid-cell'),
        ) || 32;
      document
        .querySelectorAll<HTMLElement>('.hero-title .hero-row, .hero-state .hero-row')
        .forEach((row) => {
          row.style.height = ''; // 先还原，量出内容自然高度
          const line = row.querySelector<HTMLElement>('.hero-line');
          const h = line ? line.offsetHeight : row.offsetHeight;
          // 高度取格宽整数倍：行间零重叠，每行顶边恰好落在网格线上
          const snapped = Math.max(cell, Math.ceil((h - 0.5) / cell) * cell);
          row.style.height = `${snapped}px`;
        });
      fillHeroTail(cell);
    };
    // 空白条带补齐到屏幕底边：从 STAIRS 行之下继续逐条排满（每条 3 格高），
    // 进入时接在文字条之后依次滑入，滚动时随之一同向右滑出
    const fillHeroTail = (cell: number) => {
      const hero = document.querySelector<HTMLElement>('.hero');
      const tail = document.querySelector<HTMLElement>('.hero-tail');
      const lastRow = document.querySelector<HTMLElement>(
        '.hero-state .hero-row:last-child',
      );
      if (!hero || !tail || !lastRow) return;
      const stripH = cell * 3;
      const bottom = lastRow.getBoundingClientRect().bottom;
      const need = Math.max(
        0,
        Math.ceil((window.innerHeight - bottom) / stripH),
      );
      while (tail.children.length < need) {
        const row = document.createElement('span');
        row.className = 'hero-row hero-filler';
        const fill = document.createElement('span');
        fill.className = 'hero-fill';
        row.appendChild(fill);
        tail.appendChild(row);
      }
      while (tail.children.length > need) {
        tail.removeChild(tail.lastElementChild as Element);
      }
      [...tail.children].forEach((el, i) => {
        const row = el as HTMLElement;
        row.style.height = `${stripH}px`;
        row.style.transitionDelay = `${1.26 + i * 0.14}s`;
      });
    };
    applyGrid();
    document.fonts?.ready.then(snapHeroLines);
    window.addEventListener('resize', applyGrid);
    return () => window.removeEventListener('resize', applyGrid);
  }, []);

  // 右侧超大字：进入页面从左侧滑入；用户第一次滚动滚轮 → 逐行向右滑出。
  // 开屏条带只在本次会话第一次进入时播放；从索引页/立体楼梯返回时直接进互动状态
  const skipHero =
    typeof sessionStorage !== 'undefined' &&
    sessionStorage.getItem('heroSeen') === '1';
  const [heroState, setHeroState] = useState<'pre' | 'in' | 'out'>(
    skipHero ? 'out' : 'pre',
  );
  // 黑白百叶窗开屏：仅本次会话第一次进入时出现；
  // 点箭头后整页向右滑出，自然露出滚动楼梯（leaving → 卸载）
  const [introOn, setIntroOn] = useState(!skipHero);
  const [introLeaving, setIntroLeaving] = useState(false);
  const onEnterIntro = useCallback(() => {
    if (introLeaving) return;
    try { sessionStorage.setItem('heroSeen', '1'); } catch { /* 隐私模式忽略 */ }
    setIntroLeaving(true);
    setHeroState('out'); // 直接进互动状态（跳过原白色条带开屏）
    window.setTimeout(() => setIntroOn(false), 1600); // 墙面转白（约 1.1s）+ 整层淡出（0.35s）后卸载
  }, [introLeaving]);
  // 点击台阶 → 右侧滑出信息框。已打开时再点别的台阶：先向右滑出旧框，
  // 消失后换上新台阶的文案再滑入（两段式切换）
  const [panelStep, setPanelStep] = useState<number | null>(null);
  const [panelOn, setPanelOn] = useState(false);
  const [panelPending, setPanelPending] = useState<number | null>(null);
  // 信息框右下角「案例 CASES」→ 卡片收缩成索引页绿条、楼梯向左压成栏目的转场
  const [morphing, setMorphing] = useState(false);
  const onMorphToIndex = useCallback(() => {
    if (morphing) return;
    setMorphing(true);
    motionStore.hold = true; // 转场期间楼梯停住
    // 当前台阶的二分词索引（0-8），索引页据此预选「主要二分」筛选
    const di =
      panelStep === null ? -1 : ((panelStep % 9) + 9) % 9;
    const url = '/liti/index.html?work=1' + (di >= 0 ? `&dich=${di}` : '');
    // 点击即预取索引页：转场动画播放期间并行加载，跳转时命中缓存、无缝衔接
    try {
      const link = document.createElement('link');
      link.rel = 'prefetch';
      link.href = url;
      document.head.appendChild(link);
      void fetch(url, { credentials: 'same-origin' }).catch(() => {});
    } catch { /* 预取失败不影响正常跳转 */ }
    // 转场总时长 = 末行条目的入场结束时刻（起始延迟 + 错峰 + 单条时长）
    const rows = Math.ceil(window.innerHeight / (gridCell * 2)) + 1;
    window.setTimeout(() => {
      window.location.href = url;
    }, 120 + rows * 32 + 640);
  }, [morphing, panelStep, gridCell]);
  // 信息框打开（含切换间隙）期间：楼梯柔和刹停
  useEffect(() => {
    motionStore.hold = panelOn || panelPending !== null;
    return () => {
      motionStore.hold = false;
    };
  }, [panelOn, panelPending]);
  useEffect(() => {
    if (panelOn || panelPending === null) return;
    const t = window.setTimeout(() => {
      setPanelStep(panelPending);
      setPanelPending(null);
      setPanelOn(true);
    }, 320);
    return () => window.clearTimeout(t);
  }, [panelOn, panelPending]);
  const onStepClick = useCallback(
    (i: number | null) => {
      if (heroState !== 'out') return;
      if (i === null) {
        setPanelOn(false);
        setPanelPending(null);
        return;
      }
      if (panelOn) {
        if (i === panelStep) setPanelOn(false); // 再点同一级：收起
        else {
          setPanelPending(i); // 换台阶：先滑出
          setPanelOn(false);
        }
      } else {
        setPanelStep(i);
        setPanelPending(null);
        setPanelOn(true);
      }
    },
    [heroState, panelOn, panelStep],
  );
  useEffect(() => {
    if (skipHero || introOn) return; // 百叶窗开屏期间不播原条带；返回访问直接互动
    const t = window.setTimeout(() => setHeroState('in'), 60);
    return () => window.clearTimeout(t);
  }, [skipHero, introOn]);
  useEffect(() => {
    if (skipHero || introOn) return; // 百叶窗开屏期间滚轮不触发条带退出
    const onWheel = () => {
      setHeroState('out');
      try { sessionStorage.setItem('heroSeen', '1'); } catch { /* 隐私模式忽略 */ }
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => window.removeEventListener('wheel', onWheel);
  }, [skipHero, introOn]);

  return (
    <div className={`stage ${launching ? 'stage-launching' : ''} ${morphing ? 'stage-morphing' : ''} ${returning ? 'stage-returning' : ''}`}>
      <StairScene onStepClick={onStepClick} />

      {/* 白色幕布：开屏与条带进入期间盖住网格与楼梯（纯白页面），
          条带向右退出后幕布淡出，楼梯从白里显影 */}
      <div className={`veil ${heroState === 'out' ? 'veil-off' : ''}`} aria-hidden="true" />

      {/* ——— 顶部导航栏：开屏不可见，条带退出后才淡入 ——— */}
      <header className={`nav ${heroState === 'out' ? 'nav-show' : ''}`}>
        {/* 左侧：3×3 格大图标（点击进立体楼梯），文字提示默认隐藏，
            鼠标悬停图标时从左边向右依次滑出，离开收回 */}
        <div className="nav-side nav-left">
          <button
            type="button"
            className={`nav-link nav-btn nav-icon-btn nav-icon-big ${launching ? 'launch-btn-on' : ''}`}
            onClick={onLaunch}
            title="立体楼梯 3D"
            aria-label="进入立体楼梯"
          >
            <IconMorph cube={launching} size={Math.round(gridCell * 3)} title="立体楼梯 3D" />
          </button>
          <span className="nav-link nav-current nav-tip">滚动楼梯 Stair</span>
          <button type="button" className="nav-link nav-tip nav-tip-go" onClick={onLaunch}>
            立体楼梯 3D
          </button>
          {/* 索引入口：与 hover 提示同组，排在它们下面，依次滑出 */}
          <a className="nav-link nav-tip nav-tip-go" href="/liti/index.html?work=1">
            索引 INDEX
          </a>
        </div>
        <div className="nav-side nav-right">
          <a className="nav-link" href="/liti/index.html?work=1&about=1">关于 About</a>
        </div>
      </header>

      {/* 点击台阶弹出的信息框：实色绿 #45fb46、黑色描边，贴网格、距画面边缘一格，
          从右侧滑入；排版 = 顶部大字母 + 中文策展文案 + 英文策展文案 */}
      <aside
        className={`step-panel ${panelOn ? 'step-panel-on' : ''}`}
        aria-hidden={!panelOn}
      >
        {panelStep !== null && (
          <>
            <div className="step-panel-letter">
              {DICH_LETTERS[((panelStep % 9) + 9) % 9]}
            </div>
            <div className="step-panel-zh">
              {dichotomyZhTextForStep(panelStep)
                .split('\n\n')
                .map((t, k) => (
                  <p key={k}>{t}</p>
                ))}
            </div>
            <p className="step-panel-en">{dichotomyTextForStep(panelStep)}</p>
          </>
        )}
      </aside>

      {/* 信息框右下角圆圈箭头：出现时圆圈与箭头线条生长绘出；
          点击后绿色卡片向左收缩成索引页中缝绿条，完成到索引页的跳转 */}
      <button
        type="button"
        className={`panel-go ${panelOn && !morphing ? 'panel-go-on' : ''}`}
        onClick={onMorphToIndex}
        aria-hidden={!panelOn}
        aria-label="查看案例 Cases"
      >
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <circle className="pg-ring" cx="32" cy="32" r="29" />
          <path className="pg-arrow" d="M18 32h26M36 20l12 12-12 12" />
        </svg>
      </button>

      {/* 索引页转场层：楼梯立面化作一条条白色案例条目（2格高、黑色行线），
          从右侧绿条方向逐条错峰滑入左栏；绿条 + 黑右栏合拢，
          终态与 /liti/index.html?work=1 的三段式版面完全对齐 */}
      {morphing && (
        <div className="morph" aria-hidden="true">
          <div className="morph-left">
            {Array.from(
              { length: Math.ceil(window.innerHeight / (gridCell * 2)) + 1 },
              (_, i) => (
                <div
                  key={i}
                  className="morph-row"
                  style={{
                    height: gridCell * 2,
                    animationDelay: `${0.12 + i * 0.032}s`,
                  }}
                />
              ),
            )}
          </div>
          <div className="morph-right" />
          <div className="morph-band" />
        </div>
      )}

      {/* ——— 开屏：整屏白色长方块。顶部先补两条 1 格空条，再接文字条，
              底部由脚本补齐；进入时从上往下依次滑入，互动后整体向右滑出 ——— */}
      <div className={`hero ${heroState === 'in' ? 'hero-on' : ''} ${heroState === 'out' ? 'hero-out' : ''}`}>
        <div className="hero-top" aria-hidden="true">
          <span className="hero-row hero-filler"><span className="hero-fill" /></span>
          <span className="hero-row hero-filler"><span className="hero-fill" /></span>
        </div>
        <h1 className="hero-title">
          <span className="hero-row"><span className="hero-fill" aria-hidden="true" /><span className="hero-line">STAIRCASE</span></span>
          <span className="hero-row"><span className="hero-fill" aria-hidden="true" /><span className="hero-line">BETWEEN</span></span>
        </h1>
        <div className="hero-state">
          <span className="hero-row"><span className="hero-fill" aria-hidden="true" /><span className="hero-line">IS AN EVOLVING</span></span>
          <span className="hero-row"><span className="hero-fill" aria-hidden="true" /><span className="hero-line">ARCHIVE OF</span></span>
          <span className="hero-row"><span className="hero-fill" aria-hidden="true" /><span className="hero-line">STAIRS</span></span>
        </div>
        {/* 空白条带：由脚本补齐到屏幕底边，开屏整屏排满 */}
        <div className="hero-tail" aria-hidden="true" />
      </div>

      {/* 立体楼梯 docking 层：加载期间透明（下方文字楼梯继续上冲），
          加载完成后淡入，镜头已带上行动量，与文字楼梯自然衔接 */}
      {dock && (
        <iframe
          src="/liti/index.html?from=text-stair"
          title="立体楼梯 STAIRWELL"
          className={`dock-frame ${dockIn ? 'dock-frame-in' : ''}`}
          onLoad={onDockLoad}
        />
      )}

      {/* 白场转场：上冲时淡入遮住画面，立体楼梯就绪后淡出揭开 */}
      <div
        className={`launch-veil ${launching && !dockIn ? 'launch-veil-on' : ''}`}
      />

      {/* 调参小工具：光照参数已锁定（TUNING_LOCK），面板隐藏 */}
      {/* <TuningPanel /> */}

      {/* 黑白百叶窗开屏：盖在所有层之上，点箭头后整页右滑露出楼梯 */}
      {introOn && <BlindsIntro leaving={introLeaving} onEnter={onEnterIntro} />}
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<StairPage />} />
      <Route path="/case/:id" element={<CasePage />} />
      <Route path="/liti" element={<LitiPage />} />
    </Routes>
  );
}
