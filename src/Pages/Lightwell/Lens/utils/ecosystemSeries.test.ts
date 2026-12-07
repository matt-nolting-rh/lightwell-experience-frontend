import { formatPartialBreakdown, getEcosystemSeries } from './ecosystemSeries';
import type {
  CompletedCoverageReport,
  EcosystemCoveragePercentages,
} from 'services/Lightwell/CoverageReportsApi';

const javaPct: EcosystemCoveragePercentages = {
  ecosystem: 'Java',
  exact: 20,
  major: 0,
  minor: 20,
  patch: 20,
  none: 20,
  no_coverage: 20,
};

const makeReport = (percentages?: EcosystemCoveragePercentages[]): CompletedCoverageReport => ({
  uuid: 'report',
  status: 'completed',
  created_at: '2026-11-20T00:00:00Z',
  completed_at: '2026-11-20T00:00:01Z',
  total: 5,
  exact_matches: 1,
  partial_matches: 3,
  unmatched: 1,
  cve_summary: { critical: 0, important: 0, moderate: 0, low: 0 },
  ecosystem_coverage_summary: [
    {
      ecosystem: 'Java',
      supported: true,
      total: 5,
      exact_matches: 1,
      partial_matches: 3,
      unmatched: 1,
    },
  ],
  ...(percentages ? { ecosystem_coverage_percentages: percentages } : {}),
});

describe('formatPartialBreakdown', () => {
  it('lists Same patch/Minor/Major, None (different major) with count (pct%) in donut order', () => {
    // Java total 5: patch/minor/none = 20% = 1 pkg each, major 0% = 0.
    expect(formatPartialBreakdown(javaPct, 5)).toBe(
      'Same patch: 1 (20%)\nSame minor: 1 (20%)\nSame major: 0 (0%)\nNone (different major): 1 (20%)',
    );
  });

  it('keeps one decimal only when needed and derives counts from the total', () => {
    expect(
      formatPartialBreakdown(
        {
          ecosystem: 'Java',
          exact: 69.2,
          major: 1.6,
          minor: 4.6,
          patch: 7.7,
          none: 3.1,
          no_coverage: 13.8,
        },
        1000,
      ),
    ).toBe(
      'Same patch: 77 (7.7%)\nSame minor: 46 (4.6%)\nSame major: 16 (1.6%)\nNone (different major): 31 (3.1%)',
    );
  });
});

describe('getEcosystemSeries', () => {
  const detailOf = (report: CompletedCoverageReport, id: string) =>
    getEcosystemSeries(report).find((series) => series.id === id)?.data[0].tooltipDetail;

  it('attaches the partial breakdown to the partial series only', () => {
    const report = makeReport([javaPct]);

    expect(detailOf(report, 'partial')).toBe(
      'Same patch: 1 (20%)\nSame minor: 1 (20%)\nSame major: 0 (0%)\nNone (different major): 1 (20%)',
    );
    expect(detailOf(report, 'exact')).toBeUndefined();
    expect(detailOf(report, 'none')).toBeUndefined();
  });

  it('leaves tooltipDetail undefined when percentages are absent', () => {
    expect(detailOf(makeReport(), 'partial')).toBeUndefined();
  });
});
