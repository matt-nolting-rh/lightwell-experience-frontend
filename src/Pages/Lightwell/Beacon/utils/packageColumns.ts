import type {
  LwDataViewItem,
  LwDataViewManageColumn,
  LwDataViewTh,
} from 'kit/components/assemblies';
import { getLwDataViewDefaults } from 'kit/components/components.config';
import type { BeaconPackage, BeaconPackageVulnerability } from 'services/Lightwell/BeaconApi';

import { statusDetail } from '../constants';
import { packageIdentity } from './addressedPackages';
import { formatEcosystem } from 'Pages/Lightwell/utils/ecosystem';

// Sorting is off for every package column until the API can support it
// (LWLP-4495) — the vulnerabilities endpoint takes no sort parameter.
export const PACKAGE_COLUMNS: LwDataViewManageColumn[] = [
  { key: 'package', cell: 'Package', type: 'link', label: 'packageLabel', props: { width: 15 } },
  { key: 'version', cell: 'Version' },
  { key: 'ecosystem', cell: 'Ecosystem' },
  { key: 'vulnerabilities', cell: 'Vulnerabilities' },
  { key: 'severity', cell: 'Highest severity' },
  { key: 'severityCounts', cell: 'CVEs by severity', type: 'statusCounts' },
  { key: 'statuses', cell: 'Statuses', type: 'statusCounts' },
  { key: 'publishedVersions', cell: 'Published version', type: 'labels' },
].map((column) => ({ ...column, isShown: true, isShownByDefault: true }) as LwDataViewManageColumn);

export function createDefaultPackageColumns(): LwDataViewManageColumn[] {
  return PACKAGE_COLUMNS.map((column) => ({ ...column }));
}

/** A package as an `LwDataView` record. Severity counts keep zeros; statuses list only those present. */
export function toPackageItem(pkg: BeaconPackage): LwDataViewItem {
  return {
    id: packageIdentity(pkg),
    package: pkg.componentName,
    packageLabel: `${pkg.componentName} ${pkg.componentVersion} package details`,
    version: pkg.componentVersion,
    ecosystem: formatEcosystem(pkg.ecosystem),
    vulnerabilities: pkg.vulnerabilityCount,
    severity: pkg.highestSeverity,
    severityCounts: pkg.severityCounts,
    statuses: pkg.statusCounts,
    publishedVersions: pkg.highestPublishedVersion ? [pkg.highestPublishedVersion] : [],
  };
}

/**
 * The drawer's vulnerability list. Status and severity read as icons alone; a status
 * with a reason or duplicate tracker opens it in a popover.
 */
const PACKAGE_DETAIL_COLUMNS: LwDataViewTh[] = [
  { key: 'vulnerabilityId', cell: 'Vulnerability ID' },
  { key: 'title', cell: 'Title', type: 'longText', props: { width: 40 } },
  { key: 'status', cell: 'Status', type: 'statusIcon', detail: 'statusDetail' },
  { key: 'severity', cell: 'Severity', type: 'statusIcon' },
  { key: 'cvss', cell: 'CVSS' },
  { key: 'publishedVersions', cell: 'Published versions', type: 'labels' },
  { key: 'lastUpdated', cell: 'Last updated' },
];

/** A package with no fixed release has nothing for the published-versions column. */
export const getPackageDetailColumns = (hasPublishedVersion: boolean): LwDataViewTh[] =>
  hasPublishedVersion
    ? PACKAGE_DETAIL_COLUMNS
    : PACKAGE_DETAIL_COLUMNS.filter(({ key }) => key !== 'publishedVersions');

export function toPackageVulnerabilityItem(v: BeaconPackageVulnerability): LwDataViewItem {
  return {
    id: v.uuid,
    vulnerabilityId: v.vulnerabilityId,
    title: v.title.trim() || v.vulnerabilityId,
    status: v.duplicate ? 'duplicate' : v.status,
    statusDetail: statusDetail(v),
    severity: v.severity,
    cvss: v.cvss,
    publishedVersions: v.publishedVersions,
    lastUpdated: v.lastUpdated,
  };
}

export const PACKAGE_VULNERABILITIES_PER_PAGE = getLwDataViewDefaults().defaultPerPage ?? 10;
