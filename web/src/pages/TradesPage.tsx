import { useMemo, useState } from 'react';
import type { Trade } from '../../../shared/types';
import { TokenCell } from '../components/common';
import { IconSearch } from '../components/Icons';
import { OpenPositions } from '../components/OpenPositions';
import { dateTime, duration, gbp, pct, price, signedGbp } from '../lib/format';
import { useStore } from '../store/store';

type SortKey = 'exitTime' | 'pnlGbp' | 'returnPct' | 'holdTimeSec' | 'sizeGbp';
type Filter = 'all' | 'wins' | 'losses';

export function TradesPage() {
  const openTrades = useStore((s) => s.openTrades);
  const closed = useStore((s) => s.closedTrades);

  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<SortKey>('exitTime');
  const [dir, setDir] = useState<'asc' | 'desc'>('desc');

  const rows = useMemo(() => {
    let r = closed;
    const term = q.trim().toLowerCase();
    if (term) {
      r = r.filter(
        (t) =>
          t.token.symbol.toLowerCase().includes(term) ||
          t.token.name.toLowerCase().includes(term) ||
          t.walletLabel.toLowerCase().includes(term),
      );
    }
    if (filter === 'wins') r = r.filter((t) => t.pnlGbp > 0);
    if (filter === 'losses') r = r.filter((t) => t.pnlGbp <= 0);
    const sorted = [...r].sort((a, b) => {
      const av = (a[sort] ?? 0) as number;
      const bv = (b[sort] ?? 0) as number;
      return dir === 'asc' ? av - bv : bv - av;
    });
    return sorted;
  }, [closed, q, filter, sort, dir]);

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
      {openTrades.length > 0 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-head">
            <h3>Open Positions</h3>
            <div className="head-spacer" />
            <div className="head-meta num">{openTrades.length} live</div>
          </div>
          <OpenPositions trades={openTrades} />
        </div>
      )}

      <div className="toolbar">
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <IconSearch size={15} className="muted" />
          <input
            className="input"
            style={{ marginLeft: -28, paddingLeft: 36, width: 260 }}
            placeholder="Search token or wallet…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="seg">
          {(['all', 'wins', 'losses'] as Filter[]).map((f) => (
            <button key={f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>
              {f[0].toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
        <div className="head-spacer" style={{ flex: 1 }} />
        <span className="muted" style={{ fontSize: 12.5 }}>
          {rows.length} of {closed.length} closed trades
        </span>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Token</th>
                <th>Wallet</th>
                <th className="sortable" onClick={() => toggleSort('sizeGbp')}>
                  Size{arrow('sizeGbp')}
                </th>
                <th>Entry → Exit</th>
                <th className="sortable" onClick={() => toggleSort('returnPct')}>
                  Return{arrow('returnPct')}
                </th>
                <th className="sortable" onClick={() => toggleSort('pnlGbp')}>
                  P&amp;L{arrow('pnlGbp')}
                </th>
                <th className="sortable" onClick={() => toggleSort('holdTimeSec')}>
                  Hold{arrow('holdTimeSec')}
                </th>
                <th className="sortable" onClick={() => toggleSort('exitTime')}>
                  Closed{arrow('exitTime')}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <TradeRow key={t.id} t={t} />
              ))}
            </tbody>
          </table>
          {rows.length === 0 && (
            <div className="empty">
              <div className="big">◇</div>
              {closed.length === 0
                ? 'No closed trades yet — positions will appear here once they exit.'
                : 'No trades match your filters.'}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function TradeRow({ t }: { t: Trade }) {
  const win = t.pnlGbp >= 0;
  return (
    <tr>
      <td>
        <TokenCell token={t.token} />
      </td>
      <td className="muted">{t.walletLabel}</td>
      <td className="num">{gbp(t.sizeGbp)}</td>
      <td className="num muted">
        {price(t.entryPrice)} → {price(t.exitPrice ?? 0)}
      </td>
      <td className={`num ${win ? 'pos' : 'neg'}`}>{pct(t.returnPct)}</td>
      <td className={`num ${win ? 'pos' : 'neg'}`}>{signedGbp(t.pnlGbp)}</td>
      <td className="num muted">{duration(t.holdTimeSec)}</td>
      <td className="num muted">{dateTime(t.exitTime)}</td>
    </tr>
  );
}
