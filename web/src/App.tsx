import { useState } from 'react';
import { Sidebar, type Page } from './components/Sidebar';
import { StartScreen } from './components/StartScreen';
import { StatusPill } from './components/common';
import { Dashboard } from './pages/Dashboard';
import { EventsPage } from './pages/EventsPage';
import { TradesPage } from './pages/TradesPage';
import { WalletsPage } from './pages/WalletsPage';
import { store, useStore } from './store/store';

const TITLES: Record<Page, { title: string; sub: string }> = {
  dashboard: { title: 'Dashboard', sub: 'Autonomous shadow copy-trading — live' },
  trades: { title: 'Trades', sub: 'Open positions & full trade history' },
  wallets: { title: 'Tracked Wallets', sub: 'Wallets Nano Core is shadowing' },
  events: { title: 'Activity Feed', sub: 'Every action, timestamped' },
};

export function App() {
  const [page, setPage] = useState<Page>('dashboard');
  const status = useStore((s) => s.status);
  const running = status !== 'stopped';
  const { title, sub } = TITLES[page];

  return (
    <div className="app">
      <Sidebar page={page} onNavigate={setPage} />

      <main className="main">
        <div className="topbar">
          <div>
            <h1>{title}</h1>
            <div className="sub">{sub}</div>
          </div>
          <div className="topbar-spacer" />
          <StatusPill status={status} />
          {running ? (
            <button className="btn btn-danger" onClick={() => store.stop()}>
              Stop
            </button>
          ) : (
            <button className="btn btn-primary" onClick={() => store.start()}>
              Start
            </button>
          )}
        </div>

        {page === 'dashboard' && <Dashboard />}
        {page === 'trades' && <TradesPage />}
        {page === 'wallets' && <WalletsPage />}
        {page === 'events' && <EventsPage />}
      </main>

      <StartScreen />
    </div>
  );
}
