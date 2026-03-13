import type { EventDefinition } from '../../engine/types';

interface EventPanelProps {
  event: EventDefinition;
  selectedChoiceId: string;
  onSelectChoice: (choiceId: string) => void;
  onEndTurn: () => void;
}

export function EventPanel({
  event,
  selectedChoiceId,
  onSelectChoice,
  onEndTurn,
}: EventPanelProps) {
  return (
    <section className="panel event-panel">
      <div className="panel-header">
        <div>
          <div className="eyebrow">{event.category}</div>
          <h2>{event.title}</h2>
        </div>
        <button className="primary-button" onClick={onEndTurn}>
          执行本月决策
        </button>
      </div>
      <p>{event.description}</p>
      <div className="intel-box">
        <span>情报摘要</span>
        <p>{event.intel}</p>
      </div>
      <div className="choice-list">
        {event.choices.map((choice) => (
          <button
            key={choice.id}
            className={`choice-card ${selectedChoiceId === choice.id ? 'selected' : ''}`}
            onClick={() => onSelectChoice(choice.id)}
          >
            <strong>{choice.label}</strong>
            <span>{choice.summary}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
