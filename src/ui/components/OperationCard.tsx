import type { OperationDefinition } from '../../engine/types';

interface OperationCardProps {
  operation: OperationDefinition;
  selected: boolean;
  unavailable: boolean;
  cooldown: number;
  onSelect: (id: string | null) => void;
}

export function OperationCard({
  operation,
  selected,
  unavailable,
  cooldown,
  onSelect,
}: OperationCardProps) {
  return (
    <button
      className={`panel operation-card ${selected ? 'selected' : ''}`}
      onClick={() => onSelect(selected ? null : operation.id)}
      disabled={unavailable}
    >
      <div className="panel-header compact">
        <div>
          <h3>{operation.name}</h3>
          <div className="eyebrow">快捷键 {operation.shortcut}</div>
        </div>
        <span className="tag">{cooldown > 0 ? `冷却 ${cooldown}` : '可用'}</span>
      </div>
      <p>{operation.description}</p>
      <div className="muted-line">{operation.log}</div>
    </button>
  );
}
