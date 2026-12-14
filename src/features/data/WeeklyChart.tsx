import { useEffect, useRef, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts';

// Single-series charts use one hue. #76a52d is the brand lime stepped into the dark-mode
// lightness band and validated (dataviz validate_palette.js: band, chroma, ≥3:1 on #20251f).
const SERIES = '#76a52d';
const SURFACE = '#20251f';
const GRID = '#2e3828';
const AXIS_TEXT = '#969e96';
const HEIGHT = 184;
// Lines (body weight) are read for change, so their axis fits the data; columns always start at zero.
const FIT_DOMAIN: [(min: number) => number, (max: number) => number] = [
  (min) => Math.floor((min - 1) / 2) * 2,
  (max) => Math.ceil((max + 1) / 2) * 2,
];

export interface ChartPoint {
  label: string;
  value: number | null;
  /** Secondary detail for tooltip and table, e.g. "14 / 20". */
  detail?: string;
}

interface Props {
  title: string;
  unit: string;
  kind: 'column' | 'line';
  points: ChartPoint[];
  empty: string;
  /** Fixed y-domain, e.g. [0, 100] for percentages. */
  domain?: [number, number];
  format?: (value: number) => string;
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setWidth(Math.max(240, Math.floor(element.clientWidth || 320)));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

interface TooltipBody {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: ChartPoint }>;
}

export function WeeklyChart({ title, unit, kind, points, empty, domain, format = (v) => String(v) }: Props) {
  const [ref, width] = useWidth();
  const hasData = points.some((p) => p.value !== null && (kind === 'line' || p.value > 0));
  const renderTooltip = ({ active, payload }: TooltipBody) => {
    const point = active ? payload?.[0]?.payload : undefined;
    if (!point || point.value === null) return null;
    return (
      <div className="chart-tooltip">
        <strong>
          {format(point.value)} <small>{unit}</small>
        </strong>
        <span>
          {point.label} 当周{point.detail ? ` · ${point.detail}` : ''}
        </span>
      </div>
    );
  };
  const axes = (
    <>
      <CartesianGrid vertical={false} stroke={GRID} strokeWidth={1} />
      <XAxis dataKey="label" tick={{ fill: AXIS_TEXT, fontSize: 11 }} tickLine={false} axisLine={{ stroke: GRID }} interval="preserveStartEnd" minTickGap={12} />
      <YAxis width={44} tick={{ fill: AXIS_TEXT, fontSize: 11 }} tickLine={false} axisLine={false} domain={domain ?? (kind === 'line' ? FIT_DOMAIN : [0, 'auto'])} allowDecimals={false} />
    </>
  );

  return (
    <figure className="weekly-chart" aria-label={`${title}（${unit}）`}>
      <figcaption>
        {title} <span className="muted">· {unit}</span>
      </figcaption>
      <div ref={ref} className="chart-frame">
        {hasData ? (
          kind === 'column' ? (
            <BarChart width={width} height={HEIGHT} data={points} margin={{ top: 8, right: 4, bottom: 0, left: -8 }}>
              {axes}
              <Tooltip cursor={{ fill: 'rgba(201, 247, 107, 0.06)' }} content={renderTooltip} isAnimationActive={false} />
              <Bar dataKey="value" fill={SERIES} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
            </BarChart>
          ) : (
            <LineChart width={width} height={HEIGHT} data={points} margin={{ top: 8, right: 12, bottom: 0, left: -8 }}>
              {axes}
              <Tooltip cursor={{ stroke: AXIS_TEXT, strokeWidth: 1 }} content={renderTooltip} isAnimationActive={false} />
              <Line
                dataKey="value"
                stroke={SERIES}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                dot={{ r: 4, fill: SERIES, stroke: SURFACE, strokeWidth: 2 }}
                activeDot={{ r: 6, fill: SERIES, stroke: SURFACE, strokeWidth: 2 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            </LineChart>
          )
        ) : (
          <p className="chart-empty">{empty}</p>
        )}
      </div>
      {hasData && (
        <details className="details table-view">
          <summary>查看数据表</summary>
          <table>
            <thead>
              <tr>
                <th scope="col">周</th>
                <th scope="col">
                  {title}（{unit}）
                </th>
                {points.some((p) => p.detail) && <th scope="col">明细</th>}
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.label}>
                  <th scope="row">{p.label}</th>
                  <td>{p.value === null ? '—' : format(p.value)}</td>
                  {points.some((x) => x.detail) && <td>{p.detail ?? '—'}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </figure>
  );
}
