import { useStore } from '../store/store';
import {
  IconDashboard,
  IconFeed,
  IconTrades,
  IconWallets,
  Logo,
} from './Icons';

export type Page = 'dashboard' | 'trades' | 'wallets' | 'events';

const NAV: { key: Page; label: string; Icon: typeof IconDashboard }[] = [
  { key: 'dashboard', label: 'Dashboard', Icon: IconDashboard },
  { key: 'trades', label: 'Trades', Icon: IconTrades },
  { key: 'wallets', label: 'Wallets', Icon: IconWallets },
  { key: 'events', label: 'Activity', Icon: IconFeed },
];

export function Sidebar({ page, onNavigate }: { page: Page; onNavigate: (p: Page) => void }) {
  const connected = useStore((s) => s.connected);
  const openCount = useStore((s) => s.openTrades.length);
  const walletCount = useStore((s) => s.wallets.length);

  const badge = (key: Page): number | null => {
    if (key === 'trades') return openCount;
    if (key === 'wallets') return walletCount;
    return null;
  };

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">
          <Logo size={18} />
        </div>
        <div>
          <div className="brand-name">Nano Core</div>
          <div className="brand-sub">Shadow Trading</div>
        </div>
      </div>

      <nav className="nav">
        {NAV.map(({ key, label, Icon }) => {
          const b = badge(key);
          return (
            <div
              key={key}
              className={`nav-item ${page === key ? 'active' : ''}`}
              onClick={() => onNavigate(key)}
            >
              <Icon className="nav-icon" size={18} />
              {label}
              {b !== null && b > 0 && <span className="nav-badge num">{b}</span>}
            </div>
          );
        })}
      </nav>

      <div className="sidebar-foot">
        <span className={`conn-dot ${connected ? 'on' : ''}`}>
          <i />
          {connected ? 'Live connection' : 'Reconnecting…'}
        </span>
        <span>Nano Core v1 · Shadow mode</span>
      </div>
    </aside>
  );
}
