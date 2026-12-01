import { useEffect, useState } from 'react';
import { tuningStore, TUNING_DEFAULTS, type StairTuning } from './StairScene';

/* ------------------------------------------------------------------ */
/*  调参小工具 —— 左下角贴边长方块，点开可调楼梯颜色 / 光照 / 雾距            */
/* ------------------------------------------------------------------ */

interface SliderRow {
  key: keyof StairTuning;
  zh: string;
  en: string;
  min: number;
  max: number;
  step: number;
}

const SLIDERS: SliderRow[] = [
  { key: 'ambient', zh: '环境光', en: 'Ambient', min: 0, max: 1.5, step: 0.01 },
  { key: 'hemi', zh: '半球光', en: 'Hemisphere', min: 0, max: 1.5, step: 0.01 },
  { key: 'sun', zh: '阳光强度', en: 'Sun', min: 0, max: 4, step: 0.05 },
  { key: 'sunHeight', zh: '阳光高度', en: 'Sun Height', min: 4, max: 30, step: 0.5 },
  { key: 'fogNear', zh: '雾 · 近', en: 'Fog Near', min: 1, max: 30, step: 0.5 },
  { key: 'fogFar', zh: '雾 · 远', en: 'Fog Far', min: 10, max: 80, step: 1 },
];

export default function TuningPanel() {
  const [open, setOpen] = useState(false);
  const [tuning, setTuning] = useState<StairTuning>({ ...tuningStore.current });

  // 外部（如重置按钮之外的来源）改动时同步面板
  useEffect(
    () =>
      tuningStore.subscribe(() => setTuning({ ...tuningStore.current })),
    [],
  );

  const patch = (p: Partial<StairTuning>) => tuningStore.set(p);

  return (
    <div className={`tune ${open ? 'tune-open' : ''}`}>
      {open && (
        <div className="tune-panel">
          <div className="tune-row tune-color-row">
            <span className="tune-label">
              楼梯颜色 <em>Color</em>
            </span>
            <input
              type="color"
              value={tuning.stairColor}
              onChange={(e) => patch({ stairColor: e.target.value })}
            />
            <span className="tune-value">{tuning.stairColor}</span>
          </div>

          <label className="tune-row">
            <span className="tune-label">
              描边 <em>Edges</em>
            </span>
            <input
              type="checkbox"
              checked={tuning.edges}
              onChange={(e) => patch({ edges: e.target.checked })}
            />
          </label>

          {SLIDERS.map((s) => (
            <label key={s.key} className="tune-row">
              <span className="tune-label">
                {s.zh} <em>{s.en}</em>
              </span>
              <input
                type="range"
                min={s.min}
                max={s.max}
                step={s.step}
                value={tuning[s.key] as number}
                onChange={(e) => patch({ [s.key]: Number(e.target.value) })}
              />
              <span className="tune-value">
                {(tuning[s.key] as number).toFixed(s.step < 0.1 ? 2 : 1)}
              </span>
            </label>
          ))}

          <button
            type="button"
            className="tune-reset"
            onClick={() => tuningStore.set({ ...TUNING_DEFAULTS })}
          >
            重置 Reset
          </button>
        </div>
      )}

      <button
        type="button"
        className="tune-toggle"
        onClick={() => setOpen((v) => !v)}
      >
        {open ? '收起 Close' : '调参 Tuning'}
      </button>
    </div>
  );
}
