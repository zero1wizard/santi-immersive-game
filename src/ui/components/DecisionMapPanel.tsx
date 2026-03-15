import type { ConsequenceFilter, DecisionMapNode } from '../../engine/decisionMap';

interface DecisionMapPanelProps {
  entries: DecisionMapNode[];
  filter: ConsequenceFilter;
  onFilterChange: (filter: ConsequenceFilter) => void;
}

const filters: Array<{ id: ConsequenceFilter; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'good', label: '利好' },
  { id: 'neutral', label: '中性' },
  { id: 'bad', label: '代价' },
];

export function DecisionMapPanel({ entries, filter, onFilterChange }: DecisionMapPanelProps) {
  return (
    <section className="panel decision-map-panel">
      <div className="panel-header compact">
        <div>
          <div className="eyebrow">Decision Map</div>
          <h2>近期分支轨迹</h2>
        </div>
        <div className="filter-row" role="tablist" aria-label="后果过滤">
          {filters.map((item) => (
            <button
              key={item.id}
              className={filter === item.id ? 'active-filter' : ''}
              aria-pressed={filter === item.id}
              onClick={() => onFilterChange(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <div className="decision-map-list">
        {entries.length === 0 ? (
          <p className="muted-line">当前过滤条件下暂无记录。先完成几个回合来建立决策轨迹。</p>
        ) : (
          entries.map((entry, index) => (
            <article key={entry.id} className={`decision-node tone-${entry.tone}`}>
              <div className="decision-rail" aria-hidden="true">
                <span className="decision-dot" />
                {index < entries.length - 1 && <span className="decision-line" />}
              </div>
              <div className="decision-content">
                <div className="timeline-meta">
                  <span>{entry.monthLabel}</span>
                  <span>T{entry.turn}</span>
                </div>
                <strong>{entry.title}</strong>
                <p>{entry.choiceLabel}</p>
                <p className="muted-line">{entry.summary}</p>
                <div className="tag-row">
                  {entry.consequenceTags.map((tag) => (
                    <span key={`${entry.id}-${tag}`} className="tag">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}

