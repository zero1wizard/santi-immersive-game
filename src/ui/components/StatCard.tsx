import type { ResourceKey } from '../../engine/types';

interface StatCardProps {
  label: string;
  value: number;
  resourceKey?: ResourceKey;
}

export function StatCard({ label, value, resourceKey }: StatCardProps) {
  const tone =
    resourceKey === 'exposureRisk'
      ? value >= 60
        ? 'critical'
        : 'warning'
      : value >= 65
        ? 'strong'
        : value <= 30
          ? 'critical'
          : 'steady';

  return (
    <article className={`panel stat-card tone-${tone}`}>
      <div className="eyebrow">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="meter">
        <span style={{ width: `${value}%` }} />
      </div>
    </article>
  );
}
