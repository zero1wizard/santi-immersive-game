import type { BriefingSummary } from '../../engine/types';

export function BriefingPanel({ briefing }: { briefing: BriefingSummary }) {
  return (
    <section className="panel briefing-panel" aria-live="polite">
      <div className="panel-header compact">
        <div>
          <div className="eyebrow">回合简报</div>
          <h2>{briefing.headline}</h2>
        </div>
        <span className="briefing-tag">{briefing.threatLabel}</span>
      </div>
      <p>{briefing.overview}</p>
      <div className="briefing-grid">
        <div className="intel-box">
          <span>局势判断</span>
          <p>{briefing.recommendation}</p>
        </div>
        <div className="intel-box">
          <span>研究与行动</span>
          <p>{briefing.researchFocus}</p>
          <p>{briefing.operationReadiness}</p>
        </div>
      </div>
      <div className="briefing-recent">
        <span>最近后果</span>
        <ul className="dense-list">
          {briefing.recentConsequences.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
