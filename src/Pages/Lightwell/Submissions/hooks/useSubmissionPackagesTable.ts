import { useCallback, useMemo, useState } from 'react';

import type { LwDataViewFilterGroup, LwDataViewFilterValues } from 'kit/components/assemblies';
import { getLwDataViewDefaults } from 'kit/components/components.config';
import type { ClearinghouseSubmissionPackageFilters } from 'services/Lightwell/ClearinghouseApi';
import { useSubmissionPackagesQuery } from 'services/Lightwell/ClearinghouseQueries';

const VALIDITY_FILTER_OPTIONS = [
  { value: 'valid', label: 'Valid' },
  { value: 'invalid', label: 'Invalid' },
];

/** The filter panel's values as API filters: validity applies only when exactly one is picked. */
export const toApiFilters = (
  values: LwDataViewFilterValues,
): ClearinghouseSubmissionPackageFilters => {
  const filters: ClearinghouseSubmissionPackageFilters = {};
  if (values.ecosystem?.length) filters.ecosystem = values.ecosystem;
  if (values.validity?.length === 1) filters.valid_purl = values.validity[0] === 'valid';
  return filters;
};

/**
 * A submission's package table: filter and page state, and the page of packages they
 * select. `enabled` holds the request until the table is on screen. A new `uuid` starts
 * unfiltered on the first page.
 */
export const useSubmissionPackagesTable = (
  uuid: string,
  ecosystems: string[],
  enabled: boolean,
) => {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(getLwDataViewDefaults().defaultPerPage ?? 10);
  const [filterValues, setFilterValues] = useState<LwDataViewFilterValues>({});
  const [stateUuid, setStateUuid] = useState(uuid);
  if (stateUuid !== uuid) {
    setStateUuid(uuid);
    setFilterValues({});
    setPage(1);
  }

  const filterGroups: LwDataViewFilterGroup[] = useMemo(
    () => [
      {
        id: 'ecosystem',
        label: 'Ecosystem',
        options: ecosystems.map((name) => ({ value: name, label: name })),
      },
      { id: 'validity', label: 'Status', options: VALIDITY_FILTER_OPTIONS },
    ],
    [ecosystems],
  );

  const onFilterChange = useCallback((values: LwDataViewFilterValues) => {
    setFilterValues(values);
    setPage(1);
  }, []);
  /** Narrow to the invalid packages (the resend alert's "View invalid packages"). */
  const showInvalid = useCallback(
    () => onFilterChange({ validity: ['invalid'] }),
    [onFilterChange],
  );

  const apiFilters = useMemo(() => toApiFilters(filterValues), [filterValues]);
  const { data, isLoading, isPlaceholderData, isError } = useSubmissionPackagesQuery(
    uuid,
    page,
    perPage,
    apiFilters,
    enabled,
  );

  return {
    filterGroups,
    filterValues,
    onFilterChange,
    showInvalid,
    // Server-paginated: controlled so a page change refetches.
    pagination: {
      itemCount: data?.meta?.count ?? 0,
      page,
      perPage,
      onSetPage: (_event: unknown, newPage: number) => setPage(newPage),
      onPerPageSelect: (_event: unknown, newPerPage: number, newPage: number) => {
        setPerPage(newPerPage);
        setPage(newPage);
      },
    },
    packages: data?.data ?? [],
    isLoading,
    isPlaceholderData,
    isError,
  };
};
