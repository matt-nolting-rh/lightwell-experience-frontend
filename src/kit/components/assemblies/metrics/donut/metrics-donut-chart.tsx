import { ChartContainer, ChartDonut, ChartLabel } from '@patternfly/react-charts/victory';
import { chart_donut_label_subtitle_Fill } from '@patternfly/react-tokens/dist/esm/chart_donut_label_subtitle_Fill';
import { chart_donut_label_title_Fill } from '@patternfly/react-tokens/dist/esm/chart_donut_label_title_Fill';
import { chart_global_FontSize_sm } from '@patternfly/react-tokens/dist/esm/chart_global_FontSize_sm';
import { chart_global_FontSize_xs } from '@patternfly/react-tokens/dist/esm/chart_global_FontSize_xs';
import { t_global_font_weight_heading_bold } from '@patternfly/react-tokens/dist/esm/t_global_font_weight_heading_bold';
import type { CSSProperties } from 'react';

import { getLwStatus, mergeClassNames, type LwStatusValue } from 'kit/components/components.config';
import { useLwContainerWidth } from 'kit/hooks/useLwContainerWidth';
import './metrics-donut-chart.css';

/**
 * One slice — the metrics family's datum (same shape as `LwMetricsCount`), so a card's
 * `items` and a donut's `data` can be the same array. Extra fields (`tooltip`, …) are ignored.
 */
export type LwMetricsDonutDatum = {
  /** Status (registry in `components.config.ts`) — the slice's name and paint. */
  status?: LwStatusValue;
  /** Slice name. Default: the status's registry label. */
  label?: string;
  value: number;
};

/** Victory's shape: name `x`, size `y`. */
type LwDonutSlice = { x: string; y: number; status?: LwStatusValue };

const toSlice = ({ status, label, value }: LwMetricsDonutDatum): LwDonutSlice => ({
  x: label ?? (status != null ? (getLwStatus(status).label ?? String(status)) : ''),
  y: value,
  status,
});

/** Tooltip and legend text for every slice. */
const formatSlice = ({ datum }: { datum: { x: string; y: number } }): string =>
  `${datum.x}: ${datum.y}`;

/** A slice's paint from its status: CSS var on screen, raw value when static (PDF). */
const paintOf = (datum: { status?: LwStatusValue }, isStatic: boolean): string => {
  const paint = datum.status != null ? getLwStatus(datum.status).paint : undefined;
  return (isStatic ? paint?.value : paint?.var) ?? 'currentColor';
};

const DEFAULT_PADDING = { bottom: 10, left: 10, right: 10, top: 10 };
const DEFAULT_TITLE_LINE_HEIGHT = 1.6;
// Measured donuts start at this width until the host reports its own.
const DEFAULT_WIDTH = 320;
// Width ÷ height when `height` is omitted.
const DEFAULT_ASPECT_RATIO = 320 / 280;
// PF draws a 9px band when innerRadius is omitted. This share of the outer radius is the ring.
const RING_THICKNESS_RATIO = 0.14;
// Slim band for the outermost ring when three rings are stacked, so it doesn't dominate.
const OUTER_RING_THICKNESS_RATIO = 0.08;
// Widened main ring when an outer ring sits above it; paired with OUTER_RING_THICKNESS_RATIO
// so the main ring's inner edge (and thus the inner ring) lands where the 2-ring layout had it.
const MAIN_RING_THICKNESS_RATIO_WITH_OUTER = 0.2;
// Radial gap (px) between the outer ring's inner edge and the inner ring's outer edge.
const NESTED_RING_GAP = 6;

/**
 * A ring nested inside or outside the main one. With `under`, the ring sits beneath that
 * main slice only: the kit scales the ring's slices to fill that slice's arc and pads the
 * rest of the circle with invisible, tooltip-free gaps. Without `under`, it spans the circle.
 */
export type LwMetricsDonutRing = {
  data: LwMetricsDonutDatum[];
  /** Status (or label) of the main-ring slice this ring sits beneath. Omit to span the full circle. */
  under?: string;
  ariaDesc?: string;
};

type LwRingSlice = LwDonutSlice & { value: number; isGap?: boolean };

const RING_GAP_BEFORE = '__lw-ring-gap-before';
const RING_GAP_AFTER = '__lw-ring-gap-after';
const sumY = (slices: LwDonutSlice[]): number => slices.reduce((total, { y }) => total + y, 0);

/**
 * Victory series for a nested ring, or null when it has nothing to draw. Every ring uses
 * `padAngle={0}` and the main ring's order, so a ring whose total equals the main total
 * lines up slice-for-slice. Exported for unit testing.
 */
export const buildRingSeries = (
  ring: LwMetricsDonutRing | undefined,
  mainData: LwDonutSlice[],
  isStatic = false,
): { data: LwRingSlice[]; colorScale: string[] } | null => {
  if (!ring) return null;
  const ringData = ring.data.map(toSlice);
  const ringTotal = sumY(ringData);
  if (ringTotal <= 0) return null;
  const colors = ringData.map((datum) => paintOf(datum, isStatic));

  if (ring.under == null) {
    return {
      data: ringData.map((datum) => ({ ...datum, value: datum.y })),
      colorScale: colors,
    };
  }

  const index = mainData.findIndex(({ status, x }) => status === ring.under || x === ring.under);
  const span = index >= 0 ? mainData[index].y : 0;
  if (span <= 0) return null;

  return {
    data: [
      { x: RING_GAP_BEFORE, y: sumY(mainData.slice(0, index)), value: 0, isGap: true },
      ...ringData.map((datum) => ({
        x: datum.x,
        y: (datum.y / ringTotal) * span,
        value: datum.y,
      })),
      { x: RING_GAP_AFTER, y: sumY(mainData.slice(index + 1)), value: 0, isGap: true },
    ],
    colorScale: ['transparent', ...colors, 'transparent'],
  };
};

// Ring tooltips show the slice's own `y`, not the value scaled to the arc; gaps stay silent.
const ringLabel = ({ datum }: { datum: LwRingSlice }) =>
  datum.isGap ? null : formatSlice({ datum: { x: datum.x, y: datum.value } });

const getOuterRadius = (
  width: number,
  height: number,
  padding: { bottom?: number; left?: number; right?: number; top?: number },
): number =>
  Math.min(
    width - (padding.left ?? 0) - (padding.right ?? 0),
    height - (padding.top ?? 0) - (padding.bottom ?? 0),
  ) / 2;

// Radii for the ring at `index`, counting in from the outermost (0 = outermost). `ratios`
// gives each ring's band thickness (fraction of its own radius), outside-in; rings are
// separated by NESTED_RING_GAP px. Index 0 returns the full disc, so a single/outermost
// ring is unaffected.
const getBandRadii = (
  width: number,
  height: number,
  padding: { bottom?: number; left?: number; right?: number; top?: number },
  ratios: number[],
  index: number,
): { radius: number; innerRadius: number } => {
  let radius = getOuterRadius(width, height, padding);
  for (let i = 0; i < index; i += 1) {
    radius = radius * (1 - ratios[i]) - NESTED_RING_GAP;
  }
  radius = Math.max(radius, 1);
  return { radius, innerRadius: Math.max(radius * (1 - ratios[index]), 1) };
};

const DEFAULT_TITLE_STYLE: CSSProperties[] = [
  {
    fill: chart_donut_label_title_Fill.var,
    fontSize: chart_global_FontSize_xs.value * 3,
    fontWeight: t_global_font_weight_heading_bold.var,
  },
  {
    fill: chart_donut_label_subtitle_Fill.var,
    fontSize: chart_global_FontSize_sm.value,
  },
];

// Static documents (PDF) have no PF token CSS for fills on SVG text, and the plot is small:
// resolved values and a compact title so it fits the hole.
const STATIC_TITLE_STYLE: CSSProperties[] = [
  {
    fill: chart_donut_label_title_Fill.value,
    fontSize: 20,
    fontWeight: Number(t_global_font_weight_heading_bold.value),
  },
  {
    fill: chart_donut_label_subtitle_Fill.value,
    fontSize: 10,
  },
];
const STATIC_TITLE_LINE_HEIGHT = 1.15;
const noLabel = () => '';

/**
 * Where the HTML legend sits. `right` and `bottom` are fixed. `responsive` is beside the
 * ring while there is room and wraps under it when there is not. See the unit ROADMAP
 * § Legend.
 */
export type LwMetricsDonutLegendPosition = 'right' | 'bottom' | 'responsive';

export type LwMetricsDonutChartProps = {
  data: LwMetricsDonutDatum[];
  /** Fixed width. Omit and the kit measures its host and fills it. */
  width?: number;
  /** Fixed height. Default `width / aspectRatio`. */
  height?: number;
  /** Width ÷ height when `height` is omitted. Default 8/7. */
  aspectRatio?: number;
  /**
   * Static document (PDF / print): no tooltips or slice labels, no measuring, fixed plot
   * box, compact title and slice paint resolved to raw values.
   */
  isStatic?: boolean;
  title: string;
  subTitle?: string;
  ariaDesc?: string;
  allowTooltip?: boolean;
  /** Render an HTML legend built from `data` (`${x}: ${y}` rows + status paint, same text as the tooltips). */
  showLegend?: boolean;
  legendPosition?: LwMetricsDonutLegendPosition;
  /** Accessible name of the legend list. Defaults to `${ariaDesc} legend`, so it never repeats the chart's description. */
  legendAriaLabel?: string;
  /** Optional ring inside the main one. Hosts the center title when present. */
  innerRing?: LwMetricsDonutRing;
  /** Optional slim ring outside the main one. */
  outerRing?: LwMetricsDonutRing;
  padding?: { bottom?: number; left?: number; right?: number; top?: number };
  className?: string;
};

/**
 * Kit **assembly** — PF `ChartDonut` harness for match / utilization metrics.
 * Call site passes `{ status, value }` data; the kit names, paints, labels, and measures. Up to three concentric rings
 * share one center/SVG (outside-in: `outerRing`, `data`, `innerRing`); the center
 * title/subtitle live on the innermost ring. A ring with `under` is aligned beneath that
 * main slice by the kit — call sites pass only the real slices.
 */
export function LwMetricsDonutChart({
  data: rawData,
  width: fixedWidth,
  height: fixedHeight,
  aspectRatio = DEFAULT_ASPECT_RATIO,
  isStatic = false,
  title,
  subTitle,
  ariaDesc = 'Donut chart',
  allowTooltip: allowTooltipProp = true,
  showLegend = false,
  legendPosition = 'right',
  legendAriaLabel,
  innerRing,
  outerRing,
  padding = DEFAULT_PADDING,
  className,
}: LwMetricsDonutChartProps) {
  const data = rawData.map(toSlice);
  const isMeasured = fixedWidth == null && !isStatic;
  const measured = useLwContainerWidth(DEFAULT_WIDTH);
  const width = fixedWidth ?? (isMeasured ? measured.width : DEFAULT_WIDTH);
  const height = fixedHeight ?? Math.round(width / aspectRatio);
  const allowTooltip = allowTooltipProp && !isStatic;
  // Victory prints slice text when tooltips are off and `labels` is unset.
  const ringLabels = allowTooltip ? ringLabel : noLabel;
  const titleComponent = (
    <ChartLabel
      lineHeight={isStatic ? STATIC_TITLE_LINE_HEIGHT : DEFAULT_TITLE_LINE_HEIGHT}
      style={isStatic ? STATIC_TITLE_STYLE : DEFAULT_TITLE_STYLE}
    />
  );
  // PF's responsive container has no intrinsic width, so a flex row (legend) or a static
  // document would collapse the ring. Give the plot its own box there.
  const hasFixedPlot = showLegend || isStatic;

  const colorScale = data.map((datum) => paintOf(datum, isStatic));
  const innerSeries = buildRingSeries(innerRing, data, isStatic);
  const outerSeries = buildRingSeries(outerRing, data, isStatic);
  const hasInnerRing = innerSeries != null;
  const hasOuterRing = outerSeries != null;
  const nested = hasInnerRing || hasOuterRing;

  // Outside-in band thicknesses for the rings actually present: a slim outer ring and a
  // widened main ring when an outer ring is stacked, so the inner ring keeps its 2-ring position.
  const ringRatios = [
    ...(hasOuterRing ? [OUTER_RING_THICKNESS_RATIO] : []),
    hasOuterRing ? MAIN_RING_THICKNESS_RATIO_WITH_OUTER : RING_THICKNESS_RATIO,
    ...(hasInnerRing ? [RING_THICKNESS_RATIO] : []),
  ];
  const matchIndex = hasOuterRing ? 1 : 0;
  const matchRadii = getBandRadii(width, height, padding, ringRatios, matchIndex);

  const matchDonut = (
    <ChartDonut
      key='match'
      ariaDesc={ariaDesc}
      constrainToVisibleArea
      containerComponent={
        hasFixedPlot ? (
          <ChartContainer className='lw-c-metrics-donut-chart__plot' style={{ width, height }} />
        ) : undefined
      }
      standalone={!nested}
      data={data}
      colorScale={colorScale}
      allowTooltip={allowTooltip}
      labels={allowTooltip ? formatSlice : noLabel}
      padAngle={0}
      // Center labels move to the inner ring when one is present.
      title={hasInnerRing ? undefined : title}
      subTitle={hasInnerRing ? undefined : subTitle}
      titleComponent={titleComponent}
      width={width}
      height={height}
      padding={padding}
      radius={matchRadii.radius}
      innerRadius={matchRadii.innerRadius}
    />
  );

  let chart = matchDonut;

  if (nested) {
    const outerRadii = getBandRadii(width, height, padding, ringRatios, 0);
    const innerRadii = getBandRadii(width, height, padding, ringRatios, matchIndex + 1);

    // Outside-in: outer ring, main ring, inner ring.
    const rings = [
      outerRing && outerSeries ? (
        <ChartDonut
          key='outer'
          ariaDesc={outerRing.ariaDesc ?? 'Nested donut chart'}
          constrainToVisibleArea
          standalone={false}
          data={outerSeries.data}
          colorScale={outerSeries.colorScale}
          allowTooltip={allowTooltip}
          labels={ringLabels}
          padAngle={0}
          width={width}
          height={height}
          padding={padding}
          radius={outerRadii.radius}
          innerRadius={outerRadii.innerRadius}
        />
      ) : null,
      matchDonut,
      innerRing && innerSeries ? (
        <ChartDonut
          key='inner'
          ariaDesc={innerRing.ariaDesc ?? 'Nested donut chart'}
          constrainToVisibleArea
          standalone={false}
          data={innerSeries.data}
          colorScale={innerSeries.colorScale}
          allowTooltip={allowTooltip}
          labels={ringLabels}
          padAngle={0}
          title={title}
          subTitle={subTitle}
          titleComponent={titleComponent}
          width={width}
          height={height}
          padding={padding}
          radius={innerRadii.radius}
          innerRadius={innerRadii.innerRadius}
        />
      ) : null,
    ].filter((ring): ring is JSX.Element => ring !== null);

    chart = (
      <ChartContainer
        width={width}
        height={height}
        className={hasFixedPlot ? 'lw-c-metrics-donut-chart__plot' : undefined}
        style={hasFixedPlot ? { width, height } : undefined}
      >
        {rings}
      </ChartContainer>
    );
  }

  return (
    <div
      ref={isMeasured ? measured.containerRef : undefined}
      className={mergeClassNames(
        'lw-c-metrics-donut-chart',
        showLegend ? `lw-m-legend lw-m-legend-${legendPosition}` : undefined,
        className,
      )}
    >
      {chart}
      {showLegend ? (
        // role='list': Safari / VoiceOver drop list semantics when `list-style: none`.
        <ul
          className='lw-c-metrics-donut-chart__legend'
          role='list'
          aria-label={legendAriaLabel ?? `${ariaDesc} legend`}
        >
          {data.map((datum, index) => (
            <li
              key={datum.x}
              className='lw-c-metrics-donut-chart__legend-item'
              style={
                {
                  '--lw-metrics-donut-swatch': colorScale[index],
                } as CSSProperties
              }
            >
              {formatSlice({ datum })}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export default LwMetricsDonutChart;
