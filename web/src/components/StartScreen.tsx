import { store, useStore } from '../store/store';
import { Logo } from './Icons';

/**
 * The one-button start experience. Shown as a full-screen overlay whenever the
 * engine is stopped. Press START and everything else is automatic.
 */
export function StartScreen() {
  const status = useStore((s) => s.status);
  const connected = useStore((s) => s.connected);

  if (status !== 'stopped') return null;

  return (
    <div className="start-screen">
      <div className="start-inner">
        <div className="start-logo">
          <Logo size={40} />
        </div>
        <div>
          <h1>Nano Core</h1>
        </div>
        <p>
          Autonomous memecoin shadow copy-trading. Press start and Nano Core will
          connect, monitor tracked wallets, and open &amp; close virtual trades
          automatically — no further interaction required.
        </p>
        <button className="start-btn" onClick={() => store.start()} disabled={!connected}>
          START
        </button>
        <div className="start-hint">
          {connected
            ? 'Virtual account · £100 starting capital · runs continuously'
            : 'Connecting to engine…'}
        </div>
      </div>
    </div>
  );
}
