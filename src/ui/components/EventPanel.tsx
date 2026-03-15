import type { AdvisorRecommendation, EventDefinition } from '../../engine/types';

interface EventPanelProps {
  event: EventDefinition;
  selectedChoiceId: string;
  advisor: AdvisorRecommendation;
  onSelectChoice: (choiceId: string) => void;
  onEndTurn: () => void;
}

export function EventPanel({
  event,
  selectedChoiceId,
  advisor,
  onSelectChoice,
  onEndTurn,
}: EventPanelProps) {
  return (
    <section className="panel event-panel" aria-labelledby={`event-${event.id}`}>
      <div className="panel-header">
        <div>
          <div className="eyebrow">{event.category}</div>
          <h2 id={`event-${event.id}`}>{event.title}</h2>
        </div>
        <button className="primary-button" onClick={onEndTurn}>
          执行本月决策 <kbd>Enter</kbd>
        </button>
      </div>
      <p>{event.description}</p>
      <div className="intel-box">
        <span>情报摘要</span>
        <p>{event.intel}</p>
      </div>
      <div className="intel-box advisor-box">
        <span>顾问建议</span>
        <p>建议选择: {advisor.label}</p>
        <p>{advisor.rationale}</p>
      </div>
      <div className="choice-list">
        {event.choices.map((choice) => (
          <button
            key={choice.id}
            className={`choice-card ${selectedChoiceId === choice.id ? 'selected' : ''}`}
            aria-pressed={selectedChoiceId === choice.id}
            onClick={() => onSelectChoice(choice.id)}
          >
            <strong>{choice.label}</strong>
            <span>{choice.summary}</span>
            <small>{choice.consequence}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
