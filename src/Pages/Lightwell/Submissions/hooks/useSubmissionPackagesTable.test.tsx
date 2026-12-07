import { act, render, renderHook, screen } from '@testing-library/react';

import { LwDataView } from 'kit/components/assemblies';
import { useSubmissionPackagesQuery } from 'services/Lightwell/ClearinghouseQueries';
import type { ClearinghouseSubmissionPackage } from 'services/Lightwell/ClearinghouseApi';
import {
  SUBMISSION_PACKAGE_COLUMNS,
  toSubmissionPackageItem,
} from '../utils/submissionPackageColumns';
import { toApiFilters, useSubmissionPackagesTable } from './useSubmissionPackagesTable';

jest.mock('services/Lightwell/ClearinghouseQueries');
const mockedQuery = useSubmissionPackagesQuery as jest.Mock;

const packages: ClearinghouseSubmissionPackage[] = [
  {
    packageurl: 'pkg:maven/org.apache/commons-text@1.9',
    ecosystem: 'Java',
    name: 'org.apache:commons-text',
    version: '1.9',
    valid_purl: true,
  },
  {
    packageurl: 'pkg:npm/lodash',
    ecosystem: 'npm',
    name: 'lodash',
    version: '',
    valid_purl: false,
    invalid_reason: 'missing_version',
    invalid_detail: 'packageurl has no version',
  },
  {
    packageurl: 'foo-bar@1.2',
    ecosystem: 'Unknown',
    name: '',
    version: '',
    valid_purl: false,
    invalid_reason: 'not_a_purl',
    invalid_detail: 'purl scheme is not "pkg"',
  },
];

beforeEach(() => {
  jest.clearAllMocks();
  mockedQuery.mockReturnValue({
    data: { data: packages, meta: { count: packages.length, limit: 10, offset: 0 } },
    isLoading: false,
    isError: false,
  });
});

describe('toApiFilters', () => {
  it('sends no filters when nothing is picked', () => {
    expect(toApiFilters({})).toEqual({});
  });

  it('maps a single validity choice to valid_purl', () => {
    expect(toApiFilters({ validity: ['valid'] })).toEqual({ valid_purl: true });
    expect(toApiFilters({ validity: ['invalid'] })).toEqual({ valid_purl: false });
  });

  it('ignores validity when both are picked and passes ecosystems through', () => {
    expect(toApiFilters({ ecosystem: ['Java'], validity: ['valid', 'invalid'] })).toEqual({
      ecosystem: ['Java'],
    });
  });
});

describe('package records', () => {
  it('shows names, the raw packageurl when it does not parse, and status with its detail', () => {
    render(
      <LwDataView
        aria-label='Packages'
        columns={SUBMISSION_PACKAGE_COLUMNS}
        items={packages.map(toSubmissionPackageItem)}
      />,
    );

    expect(screen.getByText('org.apache:commons-text')).toBeInTheDocument();
    expect(screen.getByText('foo-bar@1.2')).toBeInTheDocument();
    expect(screen.getByText('Valid')).toBeInTheDocument();
    expect(screen.getByText('Missing version')).toBeInTheDocument();
    expect(screen.getByText('Not a purl')).toBeInTheDocument();
    expect(screen.getByText('packageurl has no version')).toBeInTheDocument();
  });
});

describe('useSubmissionPackagesTable', () => {
  it('queries the first page with no filters, only once enabled', () => {
    const { rerender } = renderHook(
      ({ enabled }) => useSubmissionPackagesTable('sub-1', ['Java'], enabled),
      { initialProps: { enabled: false } },
    );
    expect(mockedQuery).toHaveBeenLastCalledWith('sub-1', 1, 10, {}, false);
    rerender({ enabled: true });
    expect(mockedQuery).toHaveBeenLastCalledWith('sub-1', 1, 10, {}, true);
  });

  it('applies filters from the first page, narrows to invalid, and starts over for a new uuid', () => {
    const { result, rerender } = renderHook(
      ({ uuid }) => useSubmissionPackagesTable(uuid, ['Java', 'npm'], true),
      { initialProps: { uuid: 'sub-1' } },
    );

    act(() => result.current.pagination.onSetPage(undefined, 2));
    act(() => result.current.onFilterChange({ ecosystem: ['Java'] }));
    expect(mockedQuery).toHaveBeenLastCalledWith('sub-1', 1, 10, { ecosystem: ['Java'] }, true);

    act(() => result.current.showInvalid());
    expect(mockedQuery).toHaveBeenLastCalledWith('sub-1', 1, 10, { valid_purl: false }, true);

    rerender({ uuid: 'sub-2' });
    expect(mockedQuery).toHaveBeenLastCalledWith('sub-2', 1, 10, {}, true);
  });
});
