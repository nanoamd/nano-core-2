import { EquityChart } from '../components/EquityChart';
import { EventFeed } from '../components/EventFeed';
import { OpenPositions } from '../components/OpenPositions';
import { StatCard } from '../components/StatCard';
import { gbp, pct, signedGbp, timeAgo } from '../lib/format';
import { useNow } from '../lib/hooks';
import { useStore } from '../store/store';

export function Dashboard() {
  const account = useStore((s) => s.account);
  const stats = useStore((s) => s.stats);
  const openTrades = useStore((s) => s.openTrades);
  const closed = useStore((s) => s.closedTrades);
  const events = useStore((s) => s.events);
  const now = useNow(1000);

  const equity = account?.equityGbp ?? 0;
  const balance = account?.balanceGbp ?? 0;
  const start = account?.startingCapitalGbp ?? 100;
  const todayPnl = stats?.todayPnlGbp ?? 0;
  const lastTrade = closed[0] ?? null;

  return (
    <>
      <div className="grid stat-grid" style={{ marginBottom: 16 }}>
        <StatCard
          label="Equity"
          value={gbp(equity)}
          delta={`${pct(stats?.totalReturnPct ?? 0)} all-time`}
          deltaTone={(stats?.totalReturnPct ?? 0) >= 0 ? 'pos' : 'neg'}
          accent
        />
        <StatCard
          label="Available Balance"
          value={gbp(balance)}
          delta={`of ${gbp(start)} start`}
        />
        <StatCard
          label="Today's Profit"
          value={signedGbp(todayPnl)}
          delta={`${pct(stats?.todayReturnPct ?? 0)} today`}
          deltaTone={todayPnl >= 0 ? 'pos' : 'neg'}
        />
        <StatCard
          label="Win Rate"
          value={`${(stats?.winRate ?? 0).toFixed(1)}%`}
          delta={`${stats?.closedTrades ?? 0} closed trades`}
        />
        <StatCard
          label="Open Trades"
          value={openTrades.length}
          delta={`${stats?.activeWallets ?? 0} wallets active`}
        />
        <StatCard
          label="Tracked Wallets"
          value={stats?.trackedWallets ?? 0}
          delta={lastTrade ? `Last trade ${timeAgo(lastTrade.exitTime ?? now, now)}` : 'No trades yet'}
        />
      </div>

      <div className="grid dash-grid" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="card-head">
            <h3>Equity Curve</h3>
            <div className="head-spacer" />
            <div className="head-meta num">
              {gbp(equity)} · <span className={todayPnl >= 0 ? 'pos' : 'neg'}>{signedGbp(todayPnl)} today</span>
            </div>
          </div>
          <div className="card-pad">
            <EquityChart />
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h3>Performance</h3>
          </div>
          <div className="card-pad">
            <Kv k="Today" v={pct(stats?.todayReturnPct ?? 0)} tone={stats?.todayReturnPct} />
            <Kv k="This Week" v={pct(stats?.weekReturnPct ?? 0)} tone={stats?.weekReturnPct} />
            <Kv k="This Month" v={pct(stats?.monthReturnPct ?? 0)} tone={stats?.monthReturnPct} />
            <Kv k="All Time" v={pct(stats?.totalReturnPct ?? 0)} tone={stats?.totalReturnPct} />
            <div style={{ height: 10 }} />
            <Kv k="Avg Win" v={pct(stats?.avgWinPct ?? 0)} tone={1} />
            <Kv k="Avg Loss" v={pct(stats?.avgLossPct ?? 0)} tone={-1} />
            <Kv k="Largest Winner" v={signedGbp(stats?.largestWinGbp ?? 0)} tone={1} />
            <Kv k="Largest Loser" v={signedGbp(stats?.largestLoserGbp ?? 0)} tone={-1} />
          </div>
        </div>
      </div>

      <div className="grid dash-grid">
        <div className="card">
          <div className="card-head">
            <h3>Open Positions</h3>
            <div className="head-spacer" />
            <div className="head-meta num">{openTrades.length} live</div>
          </div>
          <OpenPositions trades={openTrades} />
        </div>

        <div className="card">
          <div className="card-head">
            <h3>Live Activity</h3>
            <div className="head-spacer" />
            <div className="head-meta">{events.length} events</div>
          </div>
          <EventFeed events={events} max={40} />
        </div>
      </div>
    </>
  );
}

function Kv({ k, v, tone }: { k: string; v: string; tone?: number }) {
  const cls = tone === undefined ? '' : tone > 0 ? 'pos' : tone < 0 ? 'neg' : 'muted';
  return (
    <div className="kv">
      <span className="k">{k}</span>
      <span className={`v num ${cls}`}>{v}</span>
    </div>
  );
}
