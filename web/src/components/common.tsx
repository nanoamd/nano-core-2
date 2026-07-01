import type { EngineStatus } from '../../../shared/types';
import type { Token } from '../../../shared/types';

const PALETTE = [
  ['#5b8cff', '#8b7bff'],
  ['#2bd67b', '#1fb5a8'],
  ['#ff5470', '#ff8b47'],
  ['#ffb547', '#ff7a47'],
  ['#8b7bff', '#c77bff'],
  ['#47c9ff', '#5b8cff'],
];

export function tokenGradient(symbol: string): string {
  let h = 0;
  for (let i = 0; i < symbol.length; i++) h = (h * 31 + symbol.charCodeAt(i)) >>> 0;
  const [a, b] = PALETTE[h % PALETTE.length];
  return `linear-gradient(135deg, ${a}, ${b})`;
}

export function TokenCell({ token }: { token: Token }) {
  return (
    <div className="token-cell">
      <div className="token-ico" style={{ background: tokenGradient(token.symbol) }}>
        {token.symbol.slice(0, 3)}
      </div>
      <div className="token-name">
        <b>{token.symbol}</b>
        <span>{token.name}</span>
      </div>
    </div>
  );
}

const STATUS_LABEL: Record<EngineStatus, string> = {
  stopped: 'Stopped',
  connecting: 'Connecting',
  scanning: 'Scanning',
  running: 'Running',
  error: 'Error',
};

export function StatusPill({ status }: { status: EngineStatus }) {
  return (
    <span className={`status-pill st-${status}`}>
      <span className="dot" />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function PnlText({
  value,
  render,
}: {
  value: number;
  render: (v: number) => string;
}) {
  const cls = value > 0 ? 'pos' : value < 0 ? 'neg' : 'muted';
  return <span className={`num ${cls}`}>{render(value)}</span>;
}
