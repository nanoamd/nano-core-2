import { useMemo, useState } from 'react';
import type { EventLevel } from '../../../shared/types';
import { EventFeed } from '../components/EventFeed';
import { useStore } from '../store/store';

type Filter = 'all' | EventLevel;

export function EventsPage() {
  const events = useStore((s) => s.events);
  const [filter, setFilter] = useState<Filter>('all');

  const filtered = useMemo(
    () => (filter === 'all' ? events : events.filter((e) => e.level === filter)),
    [events, filter],
  );

  return (
    <>
      <div className="toolbar">
        <div className="seg">
          {(['all', 'success', 'info', 'warn', 'error'] as Filter[]).map((f) => (
            <button key={f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>
              {f[0].toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
        <div style={{ flex: 1 }} />
        <span className="muted" style={{ fontSize: 12.5 }}>
          {filtered.length} events
        </span>
      </div>
      <div className="card">
        <div style={{ maxHeight: 'calc(100vh - 210px)', overflowY: 'auto' }}>
          <EventFeed events={filtered} />
        </div>
      </div>
    </>
  );
}
