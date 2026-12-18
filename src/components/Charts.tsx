import { useEffect, useRef } from 'preact/hooks';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type ChartConfiguration,
} from 'chart.js';
import { formatMoney } from '../data/currencies';
import type { CurrencyCode } from '../types/finance';

Chart.register(
  DoughnutController,
  BarController,
  LineController,
  ArcElement,
  BarElement,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler,
);

function readThemeColors() {
  const css = getComputedStyle(document.documentElement);
  return {
    mute: css.getPropertyValue('--mute').trim() || '#667585',
    line: css.getPropertyValue('--line').trim() || '#dde3ea',
    accent: css.getPropertyValue('--accent').trim() || '#1d5fa8',
    good: css.getPropertyValue('--good').trim() || '#157556',
    bad: css.getPropertyValue('--bad').trim() || '#b3402f',
  };
}

function useChartInstance(
  canvasRef: preact.RefObject<HTMLCanvasElement>,
  chartType: 'doughnut' | 'bar' | 'line',
  buildConfig: () => ChartConfiguration,
  deps: unknown[],
) {
  const chartRef = useRef<Chart | null>(null);
  const typeRef = useRef<string>('');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cfg = buildConfig();

    if (chartRef.current && typeRef.current === chartType) {
      chartRef.current.data = cfg.data;
      chartRef.current.options = cfg.options ?? {};
      chartRef.current.update('none');
    } else {
      chartRef.current?.destroy();
      chartRef.current = new Chart(canvas, cfg);
      typeRef.current = chartType;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, []);
}

export function AllocationDonutChart(props: {
  slices: Array<{ label: string; value: number; color: string }>;
  currency: CurrencyCode;
  masked: boolean;
  themeKey: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useChartInstance(
    ref,
    'doughnut',
    () => {
      const theme = readThemeColors();
      return {
        type: 'doughnut',
        data: {
          labels: props.slices.map((s) => s.label),
          datasets: [
            {
              data: props.slices.map((s) => s.value),
              backgroundColor: props.slices.map((s) => s.color),
              borderWidth: 0,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '64%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: { color: theme.mute, font: { family: 'Figtree, system-ui, sans-serif', size: 12 }, boxWidth: 12 },
            },
            tooltip: {
              callbacks: {
                label: (ctx) => ` ${ctx.label}: ${formatMoney(Number(ctx.parsed), props.currency, { masked: props.masked })}`,
              },
            },
          },
        },
      };
    },
    [props.slices, props.currency, props.masked, props.themeKey],
  );

  return <canvas ref={ref} aria-label="Portfolio allocation chart" />;
}

export function InvestedVsValueChart(props: {
  items: Array<{ name: string; invested: number; value: number }>;
  currency: CurrencyCode;
  masked: boolean;
  themeKey: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useChartInstance(
    ref,
    'bar',
    () => {
      const theme = readThemeColors();
      return {
        type: 'bar',
        data: {
          labels: props.items.map((x) => x.name),
          datasets: [
            { label: 'Invested', data: props.items.map((x) => x.invested), backgroundColor: theme.mute },
            { label: 'Worth now', data: props.items.map((x) => x.value), backgroundColor: theme.accent },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom', labels: { color: theme.mute, boxWidth: 12 } },
            tooltip: {
              callbacks: {
                label: (ctx) => ` ${ctx.dataset.label}: ${formatMoney(Number(ctx.parsed.y), props.currency, { masked: props.masked })}`,
              },
            },
          },
          scales: {
            x: { ticks: { color: theme.mute }, grid: { display: false } },
            y: {
              ticks: {
                color: theme.mute,
                callback: (v) =>
                  props.masked
                    ? '•••'
                    : formatMoney(Number(v), props.currency, { compact: true }),
              },
              grid: { color: theme.line },
            },
          },
        },
      };
    },
    [props.items, props.currency, props.masked, props.themeKey],
  );

  return <canvas ref={ref} aria-label="Invested versus current value chart" />;
}

export function MonthlyCashFlowChart(props: {
  months: Array<{ month: string; dep: number; wd: number }>;
  currency: CurrencyCode;
  masked: boolean;
  themeKey: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useChartInstance(
    ref,
    'bar',
    () => {
      const theme = readThemeColors();
      return {
        type: 'bar',
        data: {
          labels: props.months.map((m) => m.month),
          datasets: [
            { label: 'Deposits', data: props.months.map((m) => m.dep), backgroundColor: theme.good },
            { label: 'Withdrawals', data: props.months.map((m) => -m.wd), backgroundColor: theme.bad },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom', labels: { color: theme.mute, boxWidth: 12 } },
            tooltip: {
              callbacks: {
                label: (ctx) =>
                  ` ${ctx.dataset.label}: ${formatMoney(Math.abs(Number(ctx.parsed.y)), props.currency, { masked: props.masked })}`,
              },
            },
          },
          scales: {
            x: { stacked: true, ticks: { color: theme.mute }, grid: { display: false } },
            y: {
              stacked: true,
              ticks: {
                color: theme.mute,
                callback: (v) => (props.masked ? '•••' : formatMoney(Number(v), props.currency, { compact: true })),
              },
              grid: { color: theme.line },
            },
          },
        },
      };
    },
    [props.months, props.currency, props.masked, props.themeKey],
  );

  return <canvas ref={ref} aria-label="Monthly deposits and withdrawals chart" />;
}

export function NetWorthHistoryChart(props: {
  points: Array<{ label: string; value: number; invested: number }>;
  currency: CurrencyCode;
  masked: boolean;
  themeKey: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useChartInstance(
    ref,
    'line',
    () => {
      const theme = readThemeColors();
      return {
        type: 'line',
        data: {
          labels: props.points.map((p) => p.label),
          datasets: [
            {
              label: 'Worth',
              data: props.points.map((p) => p.value),
              borderColor: theme.accent,
              backgroundColor: 'rgba(29, 95, 168, 0.12)',
              fill: true,
              tension: 0.25,
              borderWidth: 2.5,
              pointRadius: props.points.length <= 15 ? 3 : 0,
            },
            {
              label: 'Invested',
              data: props.points.map((p) => p.invested),
              borderColor: theme.mute,
              borderDash: [5, 4],
              tension: 0.2,
              borderWidth: 1.5,
              pointRadius: 0,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { position: 'bottom', labels: { color: theme.mute, boxWidth: 12 } },
            tooltip: {
              callbacks: {
                label: (ctx) => ` ${ctx.dataset.label}: ${formatMoney(Number(ctx.parsed.y), props.currency, { masked: props.masked })}`,
              },
            },
          },
          scales: {
            x: { ticks: { color: theme.mute }, grid: { display: false } },
            y: {
              ticks: {
                color: theme.mute,
                callback: (v) => (props.masked ? '•••' : formatMoney(Number(v), props.currency, { compact: true })),
              },
              grid: { color: theme.line },
            },
          },
        },
      };
    },
    [props.points, props.currency, props.masked, props.themeKey],
  );

  return <canvas ref={ref} aria-label="Net worth history chart" />;
}

export function ProjectionChart(props: {
  labels: string[];
  high: number[];
  mid: number[];
  low: number[];
  contributed: number[];
  midLabel: string;
  compareScenario?: { name: string; points: number[] } | null;
  currency: CurrencyCode;
  masked: boolean;
  themeKey: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useChartInstance(
    ref,
    'line',
    () => {
      const theme = readThemeColors();
      const datasets: Array<{
        label: string;
        data: number[];
        borderColor: string;
        borderWidth: number;
        pointRadius: number;
        tension?: number;
        borderDash?: number[];
      }> = [
        {
          label: 'All rates +2 pts',
          data: props.high,
          borderColor: theme.good,
          borderWidth: 2,
          pointRadius: 0,
          tension: 0.25,
        },
        {
          label: props.midLabel,
          data: props.mid,
          borderColor: theme.accent,
          borderWidth: 3,
          pointRadius: 0,
          tension: 0.25,
        },
        {
          label: 'All rates −2 pts',
          data: props.low,
          borderColor: '#c97b18',
          borderWidth: 2,
          pointRadius: 0,
          tension: 0.25,
        },
        {
          label: 'Start + new savings',
          data: props.contributed,
          borderColor: theme.mute,
          borderDash: [5, 4],
          borderWidth: 1.5,
          pointRadius: 0,
        },
      ];
      if (props.compareScenario) {
        datasets.push({
          label: `Scenario: ${props.compareScenario.name}`,
          data: props.compareScenario.points,
          borderColor: '#6c4cc2',
          borderDash: [3, 3],
          borderWidth: 2,
          pointRadius: 0,
          tension: 0.25,
        });
      }
      return {
        type: 'line',
        data: { labels: props.labels, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { position: 'bottom', labels: { color: theme.mute, boxWidth: 12 } },
            tooltip: {
              callbacks: {
                title: (items) => `Year ${items[0]?.label ?? ''}`,
                label: (ctx) =>
                  ` ${ctx.dataset.label}: ${formatMoney(Number(ctx.parsed.y), props.currency, { masked: props.masked })}`,
              },
            },
          },
          scales: {
            x: { ticks: { color: theme.mute }, title: { display: true, text: 'Years', color: theme.mute }, grid: { display: false } },
            y: {
              ticks: {
                color: theme.mute,
                callback: (v) => (props.masked ? '•••' : formatMoney(Number(v), props.currency, { compact: true })),
              },
              grid: { color: theme.line },
            },
          },
        },
      };
    },
    [
      props.labels,
      props.high,
      props.mid,
      props.low,
      props.contributed,
      props.midLabel,
      props.compareScenario,
      props.currency,
      props.masked,
      props.themeKey,
    ],
  );

  return <canvas ref={ref} aria-label="Growth projection chart" />;
}
