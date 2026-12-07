import type { LwDataViewItem, LwDataViewTh } from 'kit/components/assemblies';
import type { ClearinghouseSubmissionPackage } from 'services/Lightwell/ClearinghouseApi';

export const SUBMISSION_PACKAGE_COLUMNS: LwDataViewTh[] = [
  // A packageurl that doesn't parse has no name; the raw packageurl stands in, clamped.
  { key: 'package', cell: 'Package', type: 'longText', props: { width: 40 } },
  { key: 'version', cell: 'Version', props: { width: 20 } },
  { key: 'ecosystem', cell: 'Ecosystem', props: { width: 20 } },
  {
    key: 'status',
    cell: 'Status',
    type: 'statusLabel',
    detail: 'statusDetail',
    props: { width: 20 },
  },
];

/** A package as an `LwDataView` record; an invalid one's status is its reason (`not_a_purl`, …). */
export function toSubmissionPackageItem(
  pkg: ClearinghouseSubmissionPackage,
  index: number,
): LwDataViewItem {
  return {
    // The same packageurl can repeat across pages, so the position keeps ids unique.
    id: `${index}-${pkg.packageurl}`,
    package: pkg.name || pkg.packageurl,
    version: pkg.version,
    ecosystem: pkg.ecosystem,
    status: pkg.valid_purl ? 'valid' : (pkg.invalid_reason ?? 'invalid'),
    statusDetail: pkg.valid_purl ? undefined : pkg.invalid_detail,
  };
}
