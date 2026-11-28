import { Link, useParams } from 'react-router';
import { CASES } from '@/data/steps';

/** 案例详情页原型：编号 / 名称 / 元信息 / 图片区 / 描述 / 关键词 / 参数 */
export default function CasePage() {
  const { id } = useParams();
  const idx = CASES.findIndex((c) => c.id === id);
  const c = CASES[idx >= 0 ? idx : 0];
  const prev = CASES[(idx - 1 + CASES.length) % CASES.length];
  const next = CASES[(idx + 1) % CASES.length];

  return (
    <div className="case-page">
      {/* 顶部信息带 */}
      <header className="case-head">
        <Link to="/" className="case-back">← BACK TO STAIR / 返回楼梯</Link>
        <p className="case-index">CASE {c.id} / {String(CASES.length).padStart(2, '0')}</p>
      </header>

      <div className="case-rule" />

      <section className="case-title-row">
        <h1 className="case-num">{c.id}</h1>
        <div className="case-title-block">
          <h2 className="case-word">{c.word}</h2>
          <p className="case-name">{c.title}</p>
        </div>
        <dl className="case-meta">
          <div><dt>YEAR</dt><dd>{c.year}</dd></div>
          <div><dt>ARCHITECT</dt><dd>{c.architect}</dd></div>
          <div><dt>LOCATION</dt><dd>{c.location}</dd></div>
        </dl>
      </section>

      <div className="case-rule" />

      {/* 图片区（原型：字体占位面板） */}
      <figure className="case-image">
        <span className="case-image-word">{c.word}</span>
        <figcaption>IMAGE — {c.title} · {c.location}</figcaption>
      </figure>

      {/* 文字区 */}
      <section className="case-body">
        <div className="case-col">
          <h3 className="case-h">DESCRIPTION</h3>
          <p className="case-desc">{c.description}</p>
        </div>
        <div className="case-col case-col-narrow">
          <h3 className="case-h">KEYWORDS</h3>
          <ul className="case-kw">
            {c.keywords.map((k) => (
              <li key={k}>{k}</li>
            ))}
          </ul>
          <h3 className="case-h case-h-gap">DETAILS</h3>
          <dl className="case-details">
            {c.details.map((d) => (
              <div key={d.label} className="case-detail-row">
                <dt>{d.label}</dt>
                <dd>{d.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="case-rule" />

      {/* 上一案 / 下一案 */}
      <nav className="case-nav">
        <Link to={`/case/${prev.id}`}>← {prev.id} {prev.word}</Link>
        <Link to={`/case/${next.id}`}>{next.id} {next.word} →</Link>
      </nav>
    </div>
  );
}
