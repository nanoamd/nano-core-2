import type { ReactNode } from 'react';

export function StatCard({
  label,
  value,
  delta,
  deltaTone,
  accent,
}: {
  label: string;
  value: ReactNode;
  delta?: ReactNode;
  deltaTone?: 'pos' | 'neg' | 'muted';
  accent?: boolean;
}) {
  return (
    <div className={`card stat ${accent ? 'accent' : ''}`}>
      <div className="label">{label}</div>
      <div className="value num">{value}</div>
      {delta !== undefined && <div className={`delta ${deltaTone ?? 'muted'}`}>{delta}</div>}
    </div>
  );
}
