import { useMemo, useState } from 'react';
import type { Wallet } from '../../../shared/types';
import { IconSearch } from '../components/Icons';
import { tokenGradient } from '../components/common';
import { duration, gbp, pct, shortAddr, timeAgo } from '../lib/format';
import { useNow } from '../lib/hooks';
import { useStore } from '../store/store';

type SortKey = 'roiPct' | 'winRate' | 'avgHoldTimeSec' | 'avgTradeSizeGbp' | 'tradesCompleted';
type Filter = 'all' | 'active' | 'holding';

export function WalletsPage() {
  const wallets = useStore((s) => s.wallets);
  const now = useNow(1000);

  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<SortKey>('roiPct');
  const [dir, setDir] = useState<'asc' | 'desc'>('desc');

  const rows = useMemo(() => {
    let r = wallets;
    const term = q.trim().toLowerCase();
    if (term) {
      r = r.filter(
        (w) => w.label.toLowerCase().includes(term) || w.address.toLowerCase().includes(term),
      );
    }
    if (filter === 'active') r = r.filter((w) => w.status === 'active');
    if (filter === 'holding') r = r.filter((w) => w.holding);
    return [...r].sort((a, b) => {
      const av = a[sort] as number;
      const bv = b[sort] as number;
      return dir === 'asc' ? av - bv : bv - av;
    });
  }, [wallets, q, filter, sort, dir]);

  const toggleSort = (key: SortKey) => {
    if (sort === key) setDir(dir === 'asc' ? 'desc' : 'asc');
    else {
      setSort(key);
      setDir('desc');
    }
  };
  const arrow = (key: SortKey) => (sort === key ? (dir === 'asc' ? ' ▲' : ' ▼') : '');

  return (
    <>
      <div className="toolbar">
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <IconSearch size={15} className="muted" />
          <input
            className="input"
            style={{ marginLeft: -28, paddingLeft: 36, width: 260 }}
            placeholder="Search wallet or address…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="seg">
          {(['all', 'active', 'holding'] as Filter[]).map((f) => (
            <button key={f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>
              {f[0].toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
        <div style={{ flex: 1 }} />
        <span className="muted" style={{ fontSize: 12.5 }}>
          {rows.length} wallets
        </span>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Wallet</th>
                <th>Status</th>
                <th className="sortable" onClick={() => toggleSort('roiPct')}>
                  Avg ROI{arrow('roiPct')}
                </th>
                <th className="sortable" onClick={() => toggleSort('winRate')}>
                  Win Rate{arrow('winRate')}
                </th>
                <th className="sortable" onClick={() => toggleSort('avgHoldTimeSec')}>
                  Avg Hold{arrow('avgHoldTimeSec')}
                </th>
                <th className="sortable" onClick={() => toggleSort('avgTradeSizeGbp')}>
                  Avg Size{arrow('avgTradeSizeGbp')}
                </th>
                <th className="sortable" onClick={() => toggleSort('tradesCompleted')}>
                  Trades{arrow('tradesCompleted')}
                </th>
                <th>Last Trade</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((w) => (
                <WalletRow key={w.id} w={w} now={now} />
              ))}
            </tbody>
          </table>
          {rows.length === 0 && (
            <div className="empty">
              <div className="big">◎</div>
              No wallets match your filters.
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function statusBadge(w: Wallet) {
  if (w.status === 'disconnected') return <span className="badge red"><i className="dotlet" />Offline</span>;
  if (w.holding) return <span className="badge blue"><i className="dotlet" />Holding</span>;
  if (w.status === 'active') return <span className="badge green"><i className="dotlet" />Active</span>;
  return <span className="badge grey"><i className="dotlet" />Idle</span>;
}

function WalletRow({ w, now }: { w: Wallet; now: number }) {
  return (
    <tr>
      <td>
        <div className="token-cell">
          <div className="token-ico" style={{ background: tokenGradient(w.label) }}>
            {w.label.slice(0, 2)}
          </div>
          <div className="token-name">
            <b>{w.label}</b>
            <span className="mono">{shortAddr(w.address)}</span>
          </div>
        </div>
      </td>
      <td>{statusBadge(w)}</td>
      <td className={`num ${w.roiPct >= 0 ? 'pos' : 'neg'}`}>{pct(w.roiPct)}</td>
      <td className="num">{w.winRate.toFixed(0)}%</td>
      <td className="num muted">{w.tradesCompleted ? duration(Math.round(w.avgHoldTimeSec)) : '—'}</td>
      <td className="num muted">{w.tradesCompleted ? gbp(w.avgTradeSizeGbp) : '—'}</td>
      <td className="num">{w.tradesCompleted}</td>
      <td className="num muted">{w.lastTradeAt ? timeAgo(w.lastTradeAt, now) : '—'}</td>
    </tr>
  );
}
