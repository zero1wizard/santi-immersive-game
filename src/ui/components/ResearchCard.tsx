import type { ResearchNode } from '../../engine/types';

interface ResearchCardProps {
  node: ResearchNode;
  isActive: boolean;
  isCompleted: boolean;
  redirected: boolean;
  blocked: boolean;
  onSelect: (id: string) => void;
}

export function ResearchCard({
  node,
  isActive,
  isCompleted,
  redirected,
  blocked,
  onSelect,
}: ResearchCardProps) {
  return (
    <button
      className={`panel research-card ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''}`}
      onClick={() => onSelect(node.id)}
      disabled={blocked || isCompleted}
    >
      <div className="panel-header compact">
        <div>
          <h3>{node.name}</h3>
          <div className="eyebrow">
            T{node.tier} / {node.field}
          </div>
        </div>
        <span className="tag">{blocked ? '封锁' : redirected ? '转向' : isCompleted ? '完成' : `${node.cost} 点`}</span>
      </div>
      <p>{node.description}</p>
    </button>
  );
}
