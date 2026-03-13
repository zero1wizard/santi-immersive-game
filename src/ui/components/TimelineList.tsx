import type { TimelineEntry } from '../../engine/types';

export function TimelineList({ entries }: { entries: TimelineEntry[] }) {
  return (
    <section className="panel timeline-panel">
      <div className="panel-header">
        <div>
          <div className="eyebrow">时间线</div>
          <h2>危机记录</h2>
        </div>
      </div>
      <div className="timeline-list">
        {entries.map((entry, index) => (
          <article key={`${entry.turn}-${index}`} className={`timeline-entry tone-${entry.tone}`}>
            <div className="timeline-meta">
              <span>{entry.monthLabel}</span>
              <span>T{entry.turn}</span>
            </div>
            <strong>{entry.title}</strong>
            <p>{entry.detail}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
