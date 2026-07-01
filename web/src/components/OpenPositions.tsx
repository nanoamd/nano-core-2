import type { Trade } from '../../../shared/types';
import { gbp, pct, price, signedGbp } from '../lib/format';
import { useNow } from '../lib/hooks';
import { TokenCell } from './common';

export function OpenPositions({ trades, holdMax }: { trades: Trade[]; holdMax?: number }) {
  const now = useNow(500);
  const list = holdMax ? trades.slice(0, holdMax) : trades;

  if (list.length === 0) {
    return (
      <div className="empty">
        <div className="big">◇</div>
        No open positions. Waiting for a tracked wallet to buy…
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table className="tbl">
        <thead>
          <tr>
            <th>Token</th>
            <th>Wallet</th>
            <th>Size</th>
            <th>Entry</th>
            <th>Price</th>
            <th>Return</th>
            <th>P&amp;L</th>
            <th>Hold</th>
          </tr>
        </thead>
        <tbody>
          {list.map((t) => {
            const held = Math.max(0, now - t.entryTime);
            const heldSec = Math.floor(held / 1000);
            return (
              <tr key={t.id}>
                <td>
                  <TokenCell token={t.token} />
                </td>
                <td className="muted">{t.walletLabel}</td>
                <td className="num">{gbp(t.sizeGbp)}</td>
                <td className="num muted">{price(t.entryPrice)}</td>
                <td className="num">{price(t.currentPrice)}</td>
                <td className={`num ${t.returnPct >= 0 ? 'pos' : 'neg'}`}>{pct(t.returnPct)}</td>
                <td className={`num ${t.pnlGbp >= 0 ? 'pos' : 'neg'}`}>{signedGbp(t.pnlGbp)}</td>
                <td>
                  <div className="num muted" style={{ fontSize: 11, marginBottom: 4 }}>
                    {heldSec}s
                  </div>
                  <div className="holdbar">
                    <i style={{ width: '100%' }} />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
