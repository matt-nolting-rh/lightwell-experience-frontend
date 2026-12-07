import {
  Chart,
  ChartAxis,
  ChartBar,
  ChartLabel,
  ChartStack,
  ChartTooltip,
  type ChartBarProps,
} from '@patternfly/react-charts/victory';

import { mergeClassNames } from 'kit/components/components.config';
import { useLwContainerWidth } from 'kit/hooks/useLwContainerWidth';
import './metrics-stack-chart.css';

export type LwMetricsStackBarDatum = {
  x: string;
  y: number;
  fill: string;
  supported?: boolean;
  /** Optional extra line appended to this bar's tooltip. Call site composes the text. */
  tooltipDetail?: string;
};

export type LwMetricsStackSeries = {
  id: string;
  label: string;
  data: LwMetricsStackBarDatum[];
};

const DEFAULT_PADDING = { bottom: 40, left: 100, right: 20, top: 10 };
const DEFAULT_DOMAIN_PADDING = { x: [15, 15] as [number, number] };
/** Width used before the first measurement (and when nothing measures). */
const DEFAULT_WIDTH = 500;
/** Vertical space per category row. */
const ROW_HEIGHT = 55;

const BAR_STYLE: ChartBarProps['style'] = {
  data: { fill: ({ datum }) => (datum as LwMetricsStackBarDatum).fill },
};

const CATEGORY_AXIS_STYLE = { tickLabels: { fontSize: 14 } };
const COUNT_AXIS_STYLE = { tickLabels: { fontSize: 14 } };

const formatIntegerTicks = (tick: number): string =>
  Number.isInteger(tick) ? tick.toString() : '';

const UNSUPPORTED_NOTE = 'Unsupported';

/**
 * Builds a bar's tooltip label: "{kind}: {y} packages" (`kind` omitted → the bar's
 * category, for single-series charts), with an unsupported note
 * and an optional call-site `tooltipDetail` appended on its own line. Returns null
 * for empty bars (no tooltip). Exported for unit testing.
 */
export const buildBarTooltipLabel = (
  kind: string | undefined,
  datum: LwMetricsStackBarDatum,
): string | null => {
  if (datum.y <= 0) {
    return null;
  }
  const base = `${kind ?? datum.x}: ${datum.y} packages${datum.supported === false ? ' (ecosystem unsupported)' : ''}`;
  return datum.tooltipDetail ? `${base}\n${datum.tooltipDetail}` : base;
};

const getBarTooltipProps = (kind: string | undefined) => ({
  // Victory's default label lineHeight is 1 (cramped for multi-line tooltipDetail);
  // loosen it so the breakdown lines have breathing room.
  labelComponent: (
    <ChartTooltip constrainToVisibleArea labelComponent={<ChartLabel lineHeight={1.5} />} />
  ),
  labels: ({ datum }: { datum: LwMetricsStackBarDatum }) => buildBarTooltipLabel(kind, datum),
});

export type LwMetricsStackChartProps = {
  /**
   * One layer per series, stacked per category. Every series lists the categories in
   * the same order; Victory draws the first category at the bottom.
   */
  series: LwMetricsStackSeries[];
  /** Screen-reader table caption. The table is built from `series`. */
  caption: string;
  /** Fixed width. Omit to measure the container (resize observer). */
  width?: number;
  /** Fixed height. Omit to size by category count. */
  height?: number;
  /** Document output (PDF): no tooltips, no measuring, no screen-reader table. */
  isStatic?: boolean;
  className?: string;
};

/**
 * Kit **assembly** — PF stacked horizontal bar harness.
 * Call site owns the series (categories, values, fills); the chart owns sizing,
 * axes, tooltips, and the screen-reader table.
 */
export function LwMetricsStackChart({
  series,
  caption,
  width: fixedWidth,
  height: fixedHeight,
  isStatic = false,
  className,
}: LwMetricsStackChartProps) {
  const measured = useLwContainerWidth(DEFAULT_WIDTH);
  const width = fixedWidth ?? (isStatic ? DEFAULT_WIDTH : measured.width);
  const categories = series[0]?.data ?? [];
  const height =
    fixedHeight ?? DEFAULT_PADDING.top + DEFAULT_PADDING.bottom + categories.length * ROW_HEIGHT;

  return (
    <div className={mergeClassNames('lw-c-metrics-stack-chart', className)}>
      <div
        ref={fixedWidth == null && !isStatic ? measured.containerRef : undefined}
        aria-hidden
        className='lw-c-metrics-stack-chart__plot'
      >
        <Chart
          horizontal
          domainPadding={DEFAULT_DOMAIN_PADDING}
          height={height}
          width={width}
          padding={DEFAULT_PADDING}
        >
          <ChartAxis style={CATEGORY_AXIS_STYLE} />
          <ChartAxis
            dependentAxis
            tickFormat={formatIntegerTicks}
            showGrid
            style={COUNT_AXIS_STYLE}
          />
          <ChartStack>
            {series.map((layer) => (
              <ChartBar
                key={layer.id}
                data={layer.data}
                style={BAR_STYLE}
                {...(!isStatic
                  ? getBarTooltipProps(series.length > 1 ? layer.label : undefined)
                  : {})}
              />
            ))}
          </ChartStack>
        </Chart>
      </div>
      {!isStatic ? (
        <div className='pf-v6-screen-reader'>
          <table>
            <caption>{caption}</caption>
            <thead>
              <tr>
                <th scope='col'>Category</th>
                {series.map(({ id, label }) => (
                  <th key={id} scope='col'>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {categories.map(({ x, supported }, index) => (
                <tr key={x}>
                  <th scope='row'>{supported === false ? `${x} (${UNSUPPORTED_NOTE})` : x}</th>
                  {series.map(({ id, data }) => (
                    <td key={id}>{data[index]?.y ?? 0}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}

export default LwMetricsStackChart;
