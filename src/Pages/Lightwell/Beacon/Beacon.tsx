import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRemoteHook } from '@scalprum/react-core';
import { useFlag } from '@unleash/proxy-client-react';
import {
  EmptyStateActions,
  EmptyStateBody,
  EmptyStateFooter,
  EmptyStateVariant,
  Flex,
  PageSection,
} from '@patternfly/react-core';
import UserIcon from '@patternfly/react-icons/dist/esm/icons/user-icon';
import HelpIcon from '@patternfly/react-icons/dist/esm/icons/help-icon';

import { usePaginationLocalStorage } from 'Hooks/tables/usePaginationLocalStorage';
import { useLightwellRootPath } from '../../../Hooks/Lightwell/navigation/useLightwellRootPath';
import {
  LwButtonGroup,
  LwDataView,
  LwLoaded,
  LwMetricsStepper,
  LwPageHeader,
  PageChromeSlot,
  PageChromeSlots,
  PageTitleStack,
  LwValue,
  type LwDataViewFilterGroup,
  type LwDataViewFilterValues,
} from 'kit/components/assemblies';
import { LwMetricsDonutChart } from 'kit/components/assemblies/metrics/donut/metrics-donut-chart';
import {
  LwAlert,
  LwButton,
  LwDrawer,
  LwEmptyState,
  LwLabel,
  LwList,
  LwMenu,
  LwPopover,
  LwSkeleton,
  LwToggleGroup,
} from 'kit/components/primitives';

import { lightwellBeaconPerPageKey } from 'Pages/Lightwell/constants';
import {
  FILTER_STATUSES,
  ON_HOLD_STATUS,
  SEVERITIES,
  SLA_POLICY_HEADER,
  STATUSES,
  STATUS_DESCRIPTIONS,
  UNREMEDIATED_STATUS,
  statusLabel,
} from './constants';
import { SLA_POLICY_ITEMS } from './slaPolicyItems';
import {
  createDefaultPackageColumns,
  getPackageDetailColumns,
  PACKAGE_COLUMNS,
  PACKAGE_VULNERABILITIES_PER_PAGE,
  toPackageItem,
  toPackageVulnerabilityItem,
} from './utils/packageColumns';
import { packageIdentity } from './utils/addressedPackages';
import type { Severity, Status } from './types';
import { useBeaconExport } from './hooks/useBeaconExport';
import { useBeaconData } from './hooks/useBeaconData';
import {
  type BeaconVulnerabilityFilters,
  type BeaconVulnerabilityFlag,
} from 'services/Lightwell/BeaconApi';
import {
  useBeaconStatusQuery,
  useBeaconPackagesQuery,
  useBeaconPackageVulnerabilitiesQuery,
  useLtwlsuptTicketIdsQuery,
} from 'services/Lightwell/BeaconQueries';
import { useCustomerIdsQuery } from 'services/Lightwell/CustomerQueries';
import { formatEcosystem } from 'Pages/Lightwell/utils/ecosystem';
import {
  createDefaultVulnerabilityColumns,
  getVisibleVulnerabilityColumns,
  toVulnerabilityItem,
} from './utils/vulnerabilityTableColumns';

import '../../../../styles/lightwell-beacon.scss';

// Fixed ring size (px) for the status summary donut. No measuring: the donut slot never
// needs the ring to scale.
const SUMMARY_DONUT_SIZE = 220;

const DROP_LAST_CHROME_SEGMENT_OPTIONS = { dropLastChromeSegment: true };

const toFilterOption = (value: string) => ({ value, label: value });

/** The filter panel's values as the API's filters; `undefined` when nothing is selected. */
function buildBeaconFilters(
  values: LwDataViewFilterValues,
): BeaconVulnerabilityFilters | undefined {
  const filters: BeaconVulnerabilityFilters = {
    severities: values.severity?.length ? (values.severity as Severity[]) : undefined,
    statuses: values.status?.length ? (values.status as Status[]) : undefined,
    ltwlsuptTicketIds: values.ticket?.length ? values.ticket : undefined,
    flags: values.flag?.length ? (values.flag as BeaconVulnerabilityFlag[]) : undefined,
  };
  return Object.values(filters).some(Boolean) ? filters : undefined;
}

const Beacon = () => {
  const rootPath = useLightwellRootPath();
  const appBreadcrumbsEnabled = useFlag('platform.chrome.app-breadcrumbs');
  const breadcrumbs = useMemo(
    () => [{ pathname: `${rootPath}/beacon`, title: 'Lightwell Beacon' }],
    [rootPath],
  );

  useRemoteHook({
    scope: 'chrome',
    module: './breadcrumbs/useReplaceBreadcrumbs',
    args: appBreadcrumbsEnabled ? [breadcrumbs, DROP_LAST_CHROME_SEGMENT_OPTIONS] : [[]],
  });

  const [selectedCustomerId, setSelectedCustomerId] = useState<string>();
  const [selectedPackageId, setSelectedPackageId] = useState<string>();
  const [detailPage, setDetailPage] = useState(1);
  const [detailPerPage, setDetailPerPage] = useState(PACKAGE_VULNERABILITIES_PER_PAGE);
  const [view, setView] = useState<'vulnerabilities' | 'packages'>('vulnerabilities');
  const isPackageView = view === 'packages';
  const [filterValues, setFilterValues] = useState<LwDataViewFilterValues>({});
  // "All addressed" filters whole packages, so it only applies in the package view.
  const filterAddressed = isPackageView && Boolean(filterValues.addressed?.length);
  const { page, perPage, onSetPage, onPerPageSelect, setPage } = usePaginationLocalStorage({
    key: lightwellBeaconPerPageKey,
  });
  const paginationProps = { page, perPage, onSetPage, onPerPageSelect };
  const [searchQuery, setSearchQuery] = useState('');
  const [columns, setColumns] = useState(createDefaultVulnerabilityColumns);
  const [packageColumns, setPackageColumns] = useState(createDefaultPackageColumns);

  const apiFilters = useMemo(() => buildBeaconFilters(filterValues), [filterValues]);

  const queryFilters = useMemo((): BeaconVulnerabilityFilters | undefined => {
    const search = searchQuery.trim();
    return apiFilters || search ? { ...apiFilters, search: search || undefined } : undefined;
  }, [apiFilters, searchQuery]);

  const pagination = useMemo(
    () => ({
      limit: perPage,
      offset: (page - 1) * perPage,
    }),
    [page, perPage],
  );

  useEffect(() => {
    setPage(1);
  }, [selectedCustomerId, queryFilters, view, filterAddressed]);

  const resetFilters = useCallback(() => {
    setFilterValues({});
    setSearchQuery('');
    setPage(1);
  }, []);

  // Filters belong to the customer they were applied to; a stale severity/status filter would
  // make an empty new customer look "filtered to zero" instead of truly empty.
  const handleCustomerIdChange = useCallback(
    (customerId: string) => {
      if (customerId === selectedCustomerId) {
        return;
      }

      resetFilters();
      setSelectedPackageId(undefined);
      setSelectedCustomerId(customerId);
    },
    [selectedCustomerId, resetFilters],
  );

  const { data: customerIds, isLoading: isLoadingCustomers } = useCustomerIdsQuery();

  useEffect(() => {
    if (!selectedCustomerId && customerIds?.length === 1) {
      handleCustomerIdChange(customerIds[0]);
    }
  }, [selectedCustomerId, customerIds, handleCustomerIdChange]);

  const customerIdMenuItems = (customerIds ?? []).map((customerId) => ({
    id: customerId,
    children: customerId,
    onSelect: () => handleCustomerIdChange(customerId),
  }));

  // TODO: pass sort params to the API query when backend supports it.
  // Wire `onSortChange` on LwDataView when that work begins.

  const vulnerabilityQuery = useBeaconData(
    isPackageView ? undefined : selectedCustomerId,
    queryFilters,
    pagination,
  );
  const packageQuery = useBeaconPackagesQuery(
    isPackageView ? selectedCustomerId : undefined,
    queryFilters,
    pagination,
    filterAddressed,
  );
  const displayQuery = isPackageView ? packageQuery : vulnerabilityQuery;
  const { isLoading, isPlaceholderData, isError, error } = displayQuery;
  const { data: ltwlsuptTicketIds = [] } = useLtwlsuptTicketIdsQuery(selectedCustomerId);
  const { data: lastUpdated } = useBeaconStatusQuery();

  const filteredVulns = vulnerabilityQuery.data?.vulnerabilities ?? [];
  const displayMeta = isPackageView ? packageQuery.data?.summary : vulnerabilityQuery.data?.meta;
  const summaryTotal = displayMeta?.count ?? 0;
  const statusCounts = displayMeta?.statusCounts ?? {};
  const onHoldCount = statusCounts[ON_HOLD_STATUS] ?? 0;
  const unremediatedCount = statusCounts[UNREMEDIATED_STATUS] ?? 0;

  const { isBusy: isExportBusy, items: exportItems } = useBeaconExport({
    customerId: selectedCustomerId,
    filters: queryFilters,
    visibleColumns: getVisibleVulnerabilityColumns(columns),
    itemCount: isPackageView ? 0 : (displayMeta?.count ?? 0),
    lastUpdated: lastUpdated ?? undefined,
  });

  const filterGroups: LwDataViewFilterGroup[] = [
    { id: 'severity', label: 'Severity', options: SEVERITIES.map(toFilterOption) },
    {
      id: 'status',
      label: 'Status',
      options: FILTER_STATUSES.map((status) => ({ value: status, label: statusLabel(status) })),
    },
    // Unlabelled: it filters whole packages rather than narrowing to a status.
    ...(isPackageView
      ? [{ id: 'addressed', options: [{ value: 'all', label: 'All addressed' }] }]
      : []),
    ...(ltwlsuptTicketIds.length > 0
      ? [{ id: 'ticket', label: 'Support ticket', options: ltwlsuptTicketIds.map(toFilterOption) }]
      : []),
    { id: 'flag', label: 'Flags', options: [{ value: 'duplicate', label: 'Duplicates' }] },
  ];

  const itemCount = displayMeta?.count ?? 0;
  // Keep the disabled export control visible in package view. In vulnerability view,
  // show it while loading or when there are rows to export.
  const showExport = isPackageView || isLoading || itemCount > 0;

  const packages = useMemo(() => packageQuery.data?.packages ?? [], [packageQuery.data]);
  const listedPackage = packages.find((pkg) => packageIdentity(pkg) === selectedPackageId);
  const detailQuery = useBeaconPackageVulnerabilitiesQuery(selectedCustomerId, listedPackage, {
    limit: detailPerPage,
    offset: (detailPage - 1) * detailPerPage,
  });
  const detailSummary = detailQuery.data?.summary;
  const selectedPackage =
    listedPackage && detailSummary ? { ...listedPackage, ...detailSummary } : listedPackage;
  const selectedPackageItem = selectedPackage && toPackageItem(selectedPackage);
  const hasPublishedVersion = Boolean(selectedPackage?.highestPublishedVersion);
  const packageDetailColumns = useMemo(
    () => getPackageDetailColumns(hasPublishedVersion),
    [hasPublishedVersion],
  );
  const packageDetailCount = detailQuery.data?.count ?? selectedPackage?.vulnerabilityCount ?? 0;
  const closePackageDetails = useCallback(() => setSelectedPackageId(undefined), []);

  useEffect(() => {
    if (selectedPackageId && !listedPackage && !packageQuery.isFetching) {
      setSelectedPackageId(undefined);
    }
  }, [selectedPackageId, listedPackage, packageQuery.isFetching]);

  const packageSeverity = selectedPackage?.highestSeverity;

  /**
   * Everything the two views disagree on, resolved once. Keeps the return a
   * single configured table rather than one interleaved by ternary per prop.
   * Each catalog feeds both `columns` (hidden entries skipped) and Manage columns.
   */
  const tableView = isPackageView
    ? {
        ariaLabel: 'Package tracking table',
        columns: packageColumns,
        items: packages.map(toPackageItem),
        itemCount: packageQuery.data?.count ?? 0,
        manageColumns: {
          columns: packageColumns,
          onApply: setPackageColumns,
          onReset: () => setPackageColumns(createDefaultPackageColumns()),
        },
      }
    : {
        ariaLabel: 'Vulnerability tracking table',
        columns,
        items: filteredVulns.map(toVulnerabilityItem),
        itemCount: displayMeta?.count ?? 0,
        manageColumns: {
          columns,
          onApply: setColumns,
          onReset: () => setColumns(createDefaultVulnerabilityColumns()),
        },
      };

  const isPipelineHydrated = Boolean(selectedCustomerId && !isLoading);

  const showCustomerEmpty = !selectedCustomerId && !isLoadingCustomers;
  const slaPolicyBody = <LwList items={SLA_POLICY_ITEMS} />;

  if (isError) throw error;

  return (
    <>
      <LwPageHeader hero bodyWidth='100%' bodyMaxWidth='100%'>
        <PageChromeSlots>
          <PageChromeSlot>
            <PageTitleStack
              title='Beacon'
              titleAction={
                <LwPopover
                  hasHeader={SLA_POLICY_HEADER}
                  hasBody={slaPolicyBody}
                  hasTrigger={
                    <LwButton isCircle variant='plain' aria-label='SLA help'>
                      <HelpIcon />
                    </LwButton>
                  }
                />
              }
              description={
                <>
                  Track your Lightwell submissions from initial review to fix availability.
                  {lastUpdated ? (
                    <>
                      <br />
                      Last updated: {lastUpdated}
                    </>
                  ) : null}
                </>
              }
              ouiaId='lightwell-beacon-header'
            />
          </PageChromeSlot>
          {showCustomerEmpty ? (
            <PageChromeSlot>
              <LwEmptyState
                headingLevel='h2'
                icon={UserIcon}
                titleText='Which customer would you like to view?'
                variant={EmptyStateVariant.sm}
              >
                <EmptyStateFooter>
                  <EmptyStateActions>
                    <LwMenu
                      label={selectedCustomerId ?? 'Select customer ID'}
                      toggleProps={{
                        ouiaId: 'customer-id-select-toggle',
                        size: 'lg',
                        variant: 'primary',
                      }}
                      isDisabled={customerIdMenuItems.length === 0}
                      items={customerIdMenuItems}
                    />
                  </EmptyStateActions>
                </EmptyStateFooter>
                <EmptyStateBody>
                  Select a customer ID to view their Lightwell submissions.
                </EmptyStateBody>
              </LwEmptyState>
            </PageChromeSlot>
          ) : null}
        </PageChromeSlots>
        {selectedCustomerId ? (
          <PageChromeSlots>
            {/* TODO(LWLP-5615): replace inline slot sizing (flex, alignItems stretch so the
                unhydrated stepper spans its slot) and the donut's end margin with an explicit
                PageChromeSlot prop. The margin adds one extra chrome gap, standing in for the
                stepper's trailing step margin that no longer pads the donut-to-stepper gap. */}
            <PageChromeSlot
              style={{ flex: 'none', marginInlineEnd: 'var(--lw-space--page-chrome-gap)' }}
            >
              <LwLoaded
                isLoaded={!isLoading}
                fallback={
                  <LwSkeleton
                    width={`${SUMMARY_DONUT_SIZE}px`}
                    height={`${SUMMARY_DONUT_SIZE}px`}
                    screenreaderText='Loading status summary'
                  />
                }
              >
                <LwMetricsDonutChart
                  data={[
                    { status: ON_HOLD_STATUS, value: onHoldCount },
                    { status: UNREMEDIATED_STATUS, value: unremediatedCount },
                    { status: 'inPipeline', value: summaryTotal - onHoldCount - unremediatedCount },
                  ]}
                  width={SUMMARY_DONUT_SIZE}
                  height={SUMMARY_DONUT_SIZE}
                  title={String(summaryTotal)}
                  subTitle='Total'
                  ariaDesc='Donut chart of vulnerabilities by status'
                  legendAriaLabel='Vulnerability status summary'
                  showLegend
                  legendPosition='responsive'
                />
              </LwLoaded>
            </PageChromeSlot>
            <PageChromeSlot style={{ flex: 1, alignItems: 'stretch', justifyContent: 'center' }}>
              <LwMetricsStepper
                isHorizontal
                aria-label='Submission pipeline metrics'
                isHydrated={isPipelineHydrated}
                steps={STATUSES.map((status) => ({
                  status,
                  value: statusCounts[status] ?? 0,
                  tooltip: STATUS_DESCRIPTIONS[status],
                }))}
              />
            </PageChromeSlot>
          </PageChromeSlots>
        ) : null}
      </LwPageHeader>
      <PageSection data-ouia-component-id='lightwell-beacon-controls'>
        {selectedCustomerId ? (
          <Flex
            justifyContent={{ default: 'justifyContentSpaceBetween' }}
            alignItems={{ default: 'alignItemsFlexEnd' }}
          >
            <LwButtonGroup>
              <LwMenu
                fieldLabel='Customer ID'
                label={selectedCustomerId}
                toggleProps={{ variant: 'primary', ouiaId: 'customer-id-select-toggle' }}
                isDisabled={customerIdMenuItems.length === 0}
                items={customerIdMenuItems}
              />
              {showExport ? (
                <LwMenu
                  label='Export'
                  isDisabled={isPackageView}
                  busyLabel='Exporting'
                  isBusy={isExportBusy}
                  toggleProps={{ variant: 'secondary', ouiaId: 'lightwell-beacon-export-toggle' }}
                  popperProps={{ position: 'right' }}
                  items={exportItems}
                />
              ) : null}
            </LwButtonGroup>
            <LwToggleGroup
              aria-label='Table view'
              items={[
                { value: 'vulnerabilities', label: 'Vulnerabilities' },
                { value: 'packages', label: 'Packages' },
              ]}
              value={view}
              onChange={(next) => {
                closePackageDetails();
                setView(next as 'vulnerabilities' | 'packages');
              }}
            />
          </Flex>
        ) : null}
      </PageSection>
      <PageSection
        data-ouia-component-id='lightwell-beacon-page'
        padding={{ default: 'noPadding' }}
      >
        {selectedCustomerId ? (
          <LwDataView
            aria-label={tableView.ariaLabel}
            columns={tableView.columns}
            items={tableView.items}
            manageColumns={tableView.manageColumns}
            onItemSelect={(item) => {
              setDetailPage(1);
              setDetailPerPage(PACKAGE_VULNERABILITIES_PER_PAGE);
              setSelectedPackageId(item.id);
            }}
            selectedItemId={selectedPackageId}
            indexBy='id'
            isResident={false}
            isLoading={isLoading}
            isPlaceholderData={isPlaceholderData}
            emptyState={{
              titleText: 'No results match the current filters',
              bodyText: 'Reset filters to show more results.',
              noData: {
                titleText: 'No submissions yet',
                bodyText: 'Vulnerabilities will appear here once this customer has submissions.',
              },
            }}
            search={{
              value: searchQuery,
              onChange: setSearchQuery,
              // The API ignores searches shorter than two characters.
              minLength: 2,
              placeholder: 'Filter by ID, key, package, or title',
              ariaLabel: 'Filter vulnerabilities by ID, key, package, or title',
            }}
            pagination={{ ...paginationProps, itemCount: tableView.itemCount }}
            filters={{ groups: filterGroups, values: filterValues, onChange: setFilterValues }}
          />
        ) : null}
      </PageSection>
      <LwDrawer
        panelScope='page'
        isExpanded={Boolean(selectedPackage)}
        onPanelClose={closePackageDetails}
        panelCloseAriaLabel='Close package details'
        panelProps={{
          id: 'beacon-package-drawer',
          resizeAriaLabel: 'Resize package details drawer',
        }}
        panelTitle={selectedPackage?.componentName}
        panelLabels={
          packageSeverity ? (
            <LwLabel status={packageSeverity} aria-label={`Highest severity: ${packageSeverity}`} />
          ) : null
        }
        panelDescription={
          selectedPackage && (
            <>
              Version <strong>{selectedPackage.componentVersion || '—'}</strong> in{' '}
              <strong>{formatEcosystem(selectedPackage.ecosystem)}</strong> with{' '}
              <strong>{selectedPackage.vulnerabilityCount}</strong>{' '}
              {selectedPackage.vulnerabilityCount === 1 ? 'vulnerability' : 'vulnerabilities'}
            </>
          )
        }
        panelDetails={
          selectedPackageItem && detailSummary
            ? PACKAGE_COLUMNS.filter(
                ({ key }) =>
                  key === 'statuses' || (key === 'publishedVersions' && hasPublishedVersion),
              ).map(({ key, cell, type }) => ({
                id: key,
                term: cell,
                description: (
                  <LwValue
                    type={type === 'link' ? undefined : type}
                    value={selectedPackageItem[key]}
                  />
                ),
              }))
            : undefined
        }
        panelContent={
          selectedPackageItem &&
          (detailQuery.isError && !detailQuery.data ? (
            <LwAlert isInline variant='danger' title='Unable to load package vulnerabilities' />
          ) : (
            <LwDataView
              key={selectedPackageItem.id}
              title={`Vulnerabilities (${packageDetailCount})`}
              wrapperClassName='beacon-package-status-table'
              isCardless
              isCompact
              isResident={false}
              isLoading={detailQuery.isLoading}
              isPlaceholderData={detailQuery.isPlaceholderData}
              showBottomPagination={false}
              pagination={
                packageDetailCount > PACKAGE_VULNERABILITIES_PER_PAGE
                  ? {
                      widgetId: 'beacon-package-vulnerabilities',
                      itemCount: detailQuery.data?.count ?? 0,
                      page: detailPage,
                      perPage: detailPerPage,
                      onSetPage: (_event, nextPage) => setDetailPage(nextPage),
                      onPerPageSelect: (_event, nextPerPage, nextPage) => {
                        setDetailPerPage(nextPerPage);
                        setDetailPage(nextPage);
                      },
                    }
                  : undefined
              }
              aria-label={`Vulnerabilities for ${selectedPackage.componentName} ${selectedPackage.componentVersion}`}
              columns={packageDetailColumns}
              items={(detailQuery.data?.vulnerabilities ?? []).map(toPackageVulnerabilityItem)}
            />
          ))
        }
      />
    </>
  );
};

export default Beacon;
