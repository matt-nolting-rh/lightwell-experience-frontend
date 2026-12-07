import type { LwDataViewItem, LwDataViewTh } from 'kit/components/assemblies';
import type { CoverageReportPackage, CveRange } from 'services/Lightwell/CoverageReportsApi';

const CVE_COLUMN_KEYS = ['cveCounts', 'cvss'];

const PACKAGE_COVERAGE_COLUMNS: LwDataViewTh[] = [
  // A partial match opens its version comparison in the drawer.
  { key: 'name', cell: 'Package', type: 'link', props: { width: 25 } },
  { key: 'version', cell: 'Version', props: { width: 15 } },
  { key: 'ecosystem', cell: 'Ecosystem', status: 'ecosystemStatus', props: { width: 20 } },
  { key: 'match', cell: 'Match', type: 'statusLabel', props: { width: 10 } },
  { key: 'cveCounts', cell: 'CVE Fixes (net delta)', type: 'statusCounts', props: { width: 15 } },
  { key: 'cvss', cell: 'CVSS Scores', props: { width: 15 } },
];

/** The CVSS score window (e.g. "5.4–9.8"); an em dash when the package has no CVEs. */
export const formatCvssRange = (range: CveRange | undefined): string =>
  range ? `${range.low.toFixed(1)}–${range.high.toFixed(1)}` : '—';

/** The CVE columns only appear when the report has CVE data. */
export const getPackageCoverageColumns = (showCveColumns: boolean): LwDataViewTh[] =>
  showCveColumns
    ? PACKAGE_COVERAGE_COLUMNS
    : PACKAGE_COVERAGE_COLUMNS.filter(({ key }) => !CVE_COLUMN_KEYS.includes(key ?? ''));

/** A package as an `LwDataView` record; CVE counts list only the severities present. */
export function toPackageCoverageItem(
  pkg: CoverageReportPackage,
  isEcosystemSupported: boolean,
): LwDataViewItem {
  return {
    id: `${pkg.ecosystem}-${pkg.name}-${pkg.version}`,
    name: pkg.name,
    version: pkg.version,
    ecosystem: pkg.ecosystem,
    ecosystemStatus: isEcosystemSupported ? undefined : 'unsupported',
    match: pkg.match_status,
    cveCounts: Object.fromEntries(Object.entries(pkg.cve_count).filter(([, count]) => count > 0)),
    cvss: pkg.cve_range ? formatCvssRange(pkg.cve_range) : undefined,
  };
}
