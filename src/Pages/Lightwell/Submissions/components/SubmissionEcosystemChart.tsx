import { useMemo } from 'react';

import type { ClearinghousePackageEcosystemSummary } from 'services/Lightwell/ClearinghouseApi';
import { LwMetricsStackChart } from 'kit/components/assemblies/metrics/stack/metrics-stack-chart';
import { getLwStatus } from 'kit/components/components.config';
import { getEcosystemMatchColor } from 'Pages/Lightwell/utils/ecosystem';

/** Ecosystem the backend reports for packageurls that don't parse as a Package URL. */
export const UNKNOWN_ECOSYSTEM = 'Unknown';

const getFill = (ecosystem: string) =>
  ecosystem === UNKNOWN_ECOSYSTEM
    ? (getLwStatus('none').paint?.var ?? 'currentColor')
    : getEcosystemMatchColor(ecosystem, 'exact');

export type SubmissionEcosystemChartProps = {
  /** Per-ecosystem totals, largest first (as returned by the backend). */
  ecosystems: ClearinghousePackageEcosystemSummary[];
};

/**
 * A submission's unique packages per ecosystem, on the same kit chart as the Lens
 * ecosystem breakdown (packageurls that don't parse are grouped under a grey "Unknown" bar).
 */
const SubmissionEcosystemChart = ({ ecosystems }: SubmissionEcosystemChartProps) => {
  // Victory draws the first category at the bottom; reverse so the largest sits on top.
  const series = useMemo(
    () => [
      {
        id: 'packages',
        label: 'Packages',
        data: [...ecosystems]
          .reverse()
          .map(({ ecosystem, total }) => ({ x: ecosystem, y: total, fill: getFill(ecosystem) })),
      },
    ],
    [ecosystems],
  );

  return <LwMetricsStackChart series={series} caption='Packages by ecosystem' />;
};

export default SubmissionEcosystemChart;
