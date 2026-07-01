import type { ActivityEvent } from '../../../shared/types';
import { clockTime } from '../lib/format';

const ICON: Record<string, string> = {
  info: '›',
  success: '✓',
  warn: '!',
  error: '✕',
};

export function EventFeed({ events, max }: { events: ActivityEvent[]; max?: number }) {
  const list = max ? events.slice(0, max) : events;
  if (list.length === 0) {
    return (
      <div className="empty">
        <div className="big">◔</div>
        Waiting for activity…
      </div>
    );
  }
  return (
    <div className="feed">
      {list.map((e) => (
        <div className="feed-item" key={e.id}>
          <div className={`feed-ico ${e.level}`}>{ICON[e.level] ?? '›'}</div>
          <div className="feed-body">
            <div className="feed-msg">{e.message}</div>
            <div className="feed-time num">{clockTime(e.t)}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
