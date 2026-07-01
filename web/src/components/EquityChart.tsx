import { useEffect, useRef } from 'react';
import {
  createChart,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import { useStore } from '../store/store';
import { gbp, pct } from '../lib/format';

/**
 * Live equity curve rendered with TradingView's lightweight-charts. The chart
 * is updated imperatively from the store's equity data so per-second ticks
 * don't trigger React re-renders of the whole tree.
 */
export function EquityChart() {
  const hostRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Area'> | null>(null);

  const equityCurve = useStore((s) => s.equityCurve);
  const equityRev = useStore((s) => s.equityRev);
  const account = useStore((s) => s.account);
  const stats = useStore((s) => s.stats);

  // Create chart once.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const chart = createChart(host, {
      layout: {
        background: { color: 'transparent' },
        textColor: '#6b7590',
        fontFamily: "'Inter', system-ui, sans-serif",
      },
      grid: {
        vertLines: { color: 'rgba(255,255,255,0.04)' },
        horzLines: { color: 'rgba(255,255,255,0.04)' },
      },
      rightPriceScale: { borderColor: 'rgba(255,255,255,0.06)' },
      timeScale: {
        borderColor: 'rgba(255,255,255,0.06)',
        timeVisible: true,
        secondsVisible: false,
      },
      crosshair: {
        vertLine: { color: 'rgba(91,140,255,0.4)', labelBackgroundColor: '#5b8cff' },
        horzLine: { color: 'rgba(91,140,255,0.4)', labelBackgroundColor: '#5b8cff' },
      },
      handleScroll: false,
      handleScale: false,
    });

    const series = chart.addAreaSeries({
      lineColor: '#5b8cff',
      topColor: 'rgba(91,140,255,0.35)',
      bottomColor: 'rgba(91,140,255,0.02)',
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: true,
      priceFormat: { type: 'custom', formatter: (p: number) => gbp(p) },
    });

    chartRef.current = chart;
    seriesRef.current = series;

    const ro = new ResizeObserver(() => {
      chart.applyOptions({ width: host.clientWidth, height: host.clientHeight });
    });
    ro.observe(host);
    chart.applyOptions({ width: host.clientWidth, height: host.clientHeight });

    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  // Feed data. De-duplicate timestamps (lightweight-charts requires strictly
  // ascending, unique time values).
  useEffect(() => {
    const series = seriesRef.current;
    if (!series) return;
    const seen = new Set<number>();
    const data = [];
    for (const p of equityCurve) {
      const time = Math.floor(p.t / 1000) as UTCTimestamp;
      if (seen.has(time)) {
        data[data.length - 1] = { time, value: p.equity };
      } else {
        seen.add(time);
        data.push({ time, value: p.equity });
      }
    }
    series.setData(data);
    if (data.length <= 2) chartRef.current?.timeScale().fitContent();
  }, [equityRev, equityCurve]);

  const equity = account?.equityGbp ?? 0;
  const total = stats?.totalReturnPct ?? 0;

  return (
    <div className="chart-host">
      <div className="chart-legend">
        <div className="big num">{gbp(equity)}</div>
        <div className={`sm num ${total >= 0 ? 'pos' : 'neg'}`}>
          {pct(total)} all-time
        </div>
      </div>
      <div ref={hostRef} style={{ width: '100%', height: '100%' }} />
    </div>
  );
}
