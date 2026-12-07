import type { LwMetricsStackSeries } from 'kit/components/assemblies';
import { getLwStatus } from 'kit/components/components.config';
import type {
  CompletedCoverageReport,
  EcosystemCoveragePercentages,
  EcosystemCoverageSummary,
} from 'services/Lightwell/CoverageReportsApi';
import { getEcosystemMatchColor } from 'Pages/Lightwell/utils/ecosystem';
import { getDifferentMajorPercentage } from './matchCounts';

// Unmatched / unsupported segments: the `none` status paint.
const UNMATCHED_FILL = getLwStatus('none').paint?.var ?? 'currentColor';

/** Bar order: unsupported first, then by matches ascending (Victory draws the first row at the bottom). */
export const orderSummaries = (summaries: EcosystemCoverageSummary[]): EcosystemCoverageSummary[] =>
  [...summaries].sort((a, b) => {
    if (a.supported !== b.supported) return a.supported ? 1 : -1; // Unsupported first
    if (!a.supported) return a.unmatched - b.unmatched; // Compare on the unmatched field for unsupported ecosystems
    if (a.exact_matches === 0 && b.exact_matches === 0) {
      return a.partial_matches - b.partial_matches;
    }
    return a.exact_matches - b.exact_matches;
  });

// Whole number when integral, else one decimal (20 -> "20", 7.7 -> "7.7").
const formatPct = (value: number): string => `${Math.round(value * 10) / 10}`;

// Partial-segment tooltip breakdown (LWLP-6123): one level per line as
// "<label>: <count> (<pct>%)", in the donut's order, labeled by each level's status.
// Count = pct × the ecosystem's total.
export const formatPartialBreakdown = (
  pct: EcosystemCoveragePercentages,
  ecosystemTotal: number,
): string => {
  const count = (value: number): number => Math.round((value / 100) * ecosystemTotal);
  const line = (level: string, value: number): string =>
    `${getLwStatus(level).label}: ${count(value)} (${formatPct(value)}%)`;
  return [
    line('patch', pct.patch),
    line('minor', pct.minor),
    line('major', pct.major),
    line('differentMajor', getDifferentMajorPercentage(pct)),
  ].join('\n');
};

/** Exact / partial / no-match layers for `LwMetricsStackChart`, one category per ecosystem. */
export const getEcosystemSeries = (report: CompletedCoverageReport): LwMetricsStackSeries[] => {
  const summaries = orderSummaries(report.ecosystem_coverage_summary);
  const percentagesByEcosystem = new Map(
    (report.ecosystem_coverage_percentages ?? []).map((pct) => [pct.ecosystem, pct]),
  );
  const bar = (eco: EcosystemCoverageSummary, y: number, fill: string) => ({
    x: eco.ecosystem,
    y,
    fill: eco.supported ? fill : UNMATCHED_FILL,
    supported: eco.supported,
  });

  return [
    {
      id: 'exact',
      label: 'Exact match',
      data: summaries.map((eco) =>
        bar(eco, eco.exact_matches, getEcosystemMatchColor(eco.ecosystem, 'exact')),
      ),
    },
    {
      id: 'partial',
      label: 'Partial match',
      data: summaries.map((eco) => {
        const pct = percentagesByEcosystem.get(eco.ecosystem);
        return {
          ...bar(eco, eco.partial_matches, getEcosystemMatchColor(eco.ecosystem, 'partial')),
          ...(pct ? { tooltipDetail: formatPartialBreakdown(pct, eco.total) } : {}),
        };
      }),
    },
    {
      id: 'none',
      label: 'No match',
      data: summaries.map((eco) => bar(eco, eco.unmatched, UNMATCHED_FILL)),
    },
  ];
};
