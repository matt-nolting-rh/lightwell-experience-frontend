import { useCallback, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import type { LwDataViewFilterGroup, LwDataViewFilterValues } from 'kit/components/assemblies';
import { usePaginationLocalStorage } from 'Hooks/tables/usePaginationLocalStorage';
import {
  LIGHTWELL_LENS_USE_MOCK,
  lightwellCoveragePkgsPerPageKey,
} from 'Pages/Lightwell/constants';
import {
  getMockCoveragePackagesList,
  MOCK_COVERAGE_PACKAGES_QUERY_KEY,
} from 'Pages/Lightwell/mockCoveragePackages';
import type { CoverageReportPackageFilters } from 'services/Lightwell/CoverageReportsApi';
import { useCoverageReportPackagesQuery } from 'services/Lightwell/CoverageReportsQueries';
import type { EcosystemInfo } from 'Pages/Lightwell/utils/ecosystem';

const MATCH_FILTER_OPTIONS = [
  { value: 'exact', label: 'Exact' },
  { value: 'partial', label: 'Partial' },
  { value: 'none', label: 'None' },
];

/**
 * The package table's filter, search and page state, and the page of packages they
 * select. Lifted to the report page so the export reuses the applied `filters`.
 */
export const usePackageCoverageTable = (uuid: string, ecosystems: EcosystemInfo[]) => {
  const { page, perPage, onPerPageSelect, onSetPage, setPage } = usePaginationLocalStorage({
    key: lightwellCoveragePkgsPerPageKey,
  });
  const [filterValues, setFilterValues] = useState<LwDataViewFilterValues>({});
  const [search, setSearch] = useState('');

  const filters: CoverageReportPackageFilters = useMemo(
    () => ({
      search,
      match_status: filterValues.match_status ?? [],
      ecosystem: filterValues.ecosystem ?? [],
    }),
    [search, filterValues],
  );

  const filterGroups: LwDataViewFilterGroup[] = useMemo(
    () => [
      { id: 'match_status', label: 'Match', options: MATCH_FILTER_OPTIONS },
      {
        id: 'ecosystem',
        label: 'Ecosystem',
        options: ecosystems.map(({ name }) => ({ value: name, label: name })),
      },
    ],
    [ecosystems],
  );

  // A filter or search change starts over from the first page.
  const onFilterChange = useCallback(
    (values: LwDataViewFilterValues) => {
      setFilterValues(values);
      setPage(1);
    },
    [setPage],
  );
  const onSearchChange = useCallback(
    (value: string) => {
      setSearch(value);
      setPage(1);
    },
    [setPage],
  );

  const ecosystemNames = ecosystems.map(({ name }) => name);
  const mockQuery = useQuery({
    queryKey: [MOCK_COVERAGE_PACKAGES_QUERY_KEY, page, perPage, filters, ecosystemNames],
    queryFn: () => getMockCoveragePackagesList(page, perPage, filters, ecosystemNames),
    placeholderData: keepPreviousData,
    staleTime: 60000,
    enabled: LIGHTWELL_LENS_USE_MOCK,
  });
  const apiQuery = useCoverageReportPackagesQuery(
    uuid,
    page,
    perPage,
    filters,
    !LIGHTWELL_LENS_USE_MOCK,
  );
  const { data, isLoading, isError, isPlaceholderData } = LIGHTWELL_LENS_USE_MOCK
    ? mockQuery
    : apiQuery;

  return {
    filters,
    filterGroups,
    filterValues,
    onFilterChange,
    search,
    onSearchChange,
    pagination: { page, perPage, onSetPage, onPerPageSelect, itemCount: data?.meta.count ?? 0 },
    packages: data?.data ?? [],
    isLoading,
    isError,
    isPlaceholderData,
  };
};
