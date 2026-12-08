import { useCallback, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useRemoteHook } from '@scalprum/react-core';
import { useFlag } from '@unleash/proxy-client-react';
import {
  LwButtonGroup,
  LwDataView,
  LwMetricsCard,
  LwPageHeader,
  PageChromeSlot,
  PageChromeSlots,
  PageTitleStack,
} from 'kit/components/assemblies';
// Victory-backed charts imported from unit paths (not the barrel) so victory stays
// on chart routes only — see kit/components/assemblies/index.ts.
import { LwMetricsDonutChart } from 'kit/components/assemblies/metrics/donut/metrics-donut-chart';
import { LwMetricsStackChart } from 'kit/components/assemblies/metrics/stack/metrics-stack-chart';
import { Flex, PageSection, Truncate } from '@patternfly/react-core';
import text from '@patternfly/react-styles/css/utilities/Text/text';
import { PlusIcon } from '@patternfly/react-icons';
import ManifestFormatPopover from './components/ManifestFormatPopover';
import { buildCoveragePdfPayload, COVERAGE_PDF_MAX_PACKAGES } from './pdf/coveragePdf';
import {
  getCoverageReportPackages,
  getTotalCveCount,
  type CoverageReportPackage,
  type CoverageReportPackageFilters,
} from 'services/Lightwell/CoverageReportsApi';
import { useCoverageReport } from './hooks/useCoverageReport';
import { usePackageCoverageTable } from './hooks/usePackageCoverageTable';
import Loader from 'components/Loader';
import LightwellNotFound from '../components/LightwellNotFound';
import type { EcosystemInfo } from 'Pages/Lightwell/utils/ecosystem';
import { getPackageCoverageColumns, toPackageCoverageItem } from './utils/packageCoverageColumns';
import { useLightwellRootPath } from '../../../Hooks/Lightwell/navigation/useLightwellRootPath';
import { useChrome } from '@redhat-cloud-services/frontend-components/useChrome';
import type { PDFRequestPayload } from '@redhat-cloud-services/types';
import useNotification from 'Hooks/useNotification';
import useErrorNotification from 'Hooks/useErrorNotification';
import {
  PDF_GENERATING_NOTIFICATION,
  PDF_READY_NOTIFICATION,
  exportToCsv,
  exportToJson,
  fetchAllPages,
  type ExportFormat,
} from '../utils/exportUtils';
import {
  LwAlert,
  LwButton,
  LwContent,
  LwDrawer,
  LwLabel,
  LwList,
  LwMenu,
  LwModal,
  LwTitle,
} from 'kit/components/primitives';
import {
  MATCH_SEGMENT_DESCRIPTION,
  getCveCounts,
  getMatchCounts,
  getMatchedPackagePercentage,
  getPartialCounts,
} from './utils/matchCounts';
import { getEcosystemSeries } from './utils/ecosystemSeries';

const DROP_LAST_CHROME_SEGMENT_OPTIONS = { dropLastChromeSegment: true };

/** Every package the filters select, page by page — the CSV / JSON export rows. */
const fetchAllCoveragePackages = (
  uuid: string,
  filters?: CoverageReportPackageFilters,
): Promise<CoverageReportPackage[]> =>
  fetchAllPages((pageSize, pageIndex) =>
    getCoverageReportPackages(uuid, pageIndex + 1, pageSize, filters).then(({ data }) => data),
  );

const CoverageReport = () => {
  const { reportUUID } = useParams();
  const { filename, report, isLoading, isError, error, startOver } = useCoverageReport(reportUUID);
  const rootPath = useLightwellRootPath();
  const appBreadcrumbsEnabled = useFlag('platform.chrome.app-breadcrumbs');
  const breadcrumbs = useMemo(
    () => [{ pathname: `${rootPath}/lens`, title: 'Lightwell Lens' }],
    [rootPath],
  );

  useRemoteHook({
    scope: 'chrome',
    module: './breadcrumbs/useReplaceBreadcrumbs',
    args: appBreadcrumbsEnabled ? [breadcrumbs, DROP_LAST_CHROME_SEGMENT_OPTIONS] : [[]],
  });

  const ecosystems: EcosystemInfo[] = useMemo(
    () =>
      report?.ecosystem_coverage_summary.map(({ ecosystem, supported }) => ({
        name: ecosystem,
        supported,
      })) ?? [],
    [report],
  );

  // Lifted so the export reuses whatever filters the table currently has applied.
  const table = usePackageCoverageTable(reportUUID ?? '', ecosystems);
  const ecosystemSupport = useMemo(
    () => new Map(ecosystems.map(({ name, supported }) => [name, supported])),
    [ecosystems],
  );
  const packageItems = useMemo(
    () =>
      table.packages.map((pkg) =>
        toPackageCoverageItem(pkg, ecosystemSupport.get(pkg.ecosystem) ?? false),
      ),
    [table.packages, ecosystemSupport],
  );
  const [selectedPartialId, setSelectedPartialId] = useState<string>();
  const selectedPartial = table.packages.find(
    (_pkg, index) => packageItems[index]?.id === selectedPartialId,
  );
  const closePartialDetails = useCallback(() => setSelectedPartialId(undefined), []);
  // The partial match's version against the catalog.
  const partialVersions = selectedPartial?.lightwell_versions ?? [];
  const partialDetails = selectedPartial && [
    { term: 'Your version', description: selectedPartial.version || 'No version specified' },
    {
      term: 'Nearest higher version in Lightwell',
      description:
        selectedPartial.nearest_higher_version || 'No higher version available in the catalog.',
    },
    {
      term: 'How it compares',
      description: MATCH_SEGMENT_DESCRIPTION[selectedPartial.match_segment ?? 'none'],
    },
    {
      term: 'Available in Lightwell',
      description:
        partialVersions.length > 0 ? (
          <LwList
            isPlain
            items={partialVersions.map((version) => ({ id: version, children: version }))}
          />
        ) : (
          'No catalog versions found for this package.'
        ),
    },
  ];

  const [isExporting, setIsExporting] = useState(false);
  // Holds the report the warning was raised for, not just "is it open". The count
  // request is async, so navigating to another report mid-flight would otherwise
  // leave the old report's warning on screen wired to the new report's export.
  const [pdfLimitReportUuid, setPdfLimitReportUuid] = useState<string | null>(null);
  const { notify } = useNotification();
  const errorNotifier = useErrorNotification();
  const { requestPdf } = useChrome();

  const percentage = report ? getMatchedPackagePercentage(report) : 0;
  const stackSeries = useMemo(() => (report ? getEcosystemSeries(report) : []), [report]);

  const matchCounts = report ? getMatchCounts(report) : [];
  const partialCounts = report ? getPartialCounts(report) : [];
  const cveCounts = report ? getCveCounts(report) : [];

  if (isLoading) return <Loader />;
  if (isError) throw error;
  if (!report) return <LightwellNotFound />;

  // Drives every CVE surface (summary card, table columns, exports): when the
  // net-delta totals are all zero no package has CVE data worth showing.
  const hasCveData = getTotalCveCount(report.cve_summary) > 0;
  const inCatalog = report.exact_matches + report.partial_matches;
  const skippedEntries = report.skipped_entries ?? 0;

  const handleExport = async (format: ExportFormat, overviewOnly = false) => {
    if (isExporting) return;
    setIsExporting(true);
    // Pin the export to the report and filters it started on: both can change
    // under us while the requests below are in flight.
    const exportUuid = report.uuid;
    const exportFilters = table.filters;
    try {
      if (format === 'pdf') {
        let packageCount: number | undefined;
        if (!overviewOnly) {
          // Count against the export's own filters, not the table's loaded page.
          const { meta } = await getCoverageReportPackages(exportUuid, 1, 1, exportFilters);
          if (meta.count > COVERAGE_PDF_MAX_PACKAGES) {
            setPdfLimitReportUuid(exportUuid);
            return;
          }
          packageCount = meta.count;
        }
        notify(PDF_GENERATING_NOTIFICATION);
        const payload = buildCoveragePdfPayload({
          uuid: exportUuid,
          filename,
          filters: exportFilters,
          includeCveData: hasCveData,
          includePackages: !overviewOnly,
          packageCount,
        }) as unknown as PDFRequestPayload;
        await requestPdf({ filename: `lightwell-match-analysis-${exportUuid}.pdf`, payload });
        notify(PDF_READY_NOTIFICATION);
        return;
      }
      const packages = await fetchAllCoveragePackages(exportUuid, exportFilters);
      const rows = hasCveData
        ? packages
        : packages.map(({ cve_count, cve_range, ...rest }) => {
            void cve_count;
            void cve_range;
            return rest;
          });
      if (format === 'csv') {
        exportToCsv(rows, `lightwell-match-analysis-${exportUuid}.csv`);
      } else {
        exportToJson(rows, `lightwell-match-analysis-${exportUuid}.json`);
      }
    } catch (err) {
      errorNotifier(
        'Error exporting report',
        'Unable to export the match analysis report',
        err,
        'coverage-export-error',
      );
    } finally {
      setIsExporting(false);
    }
  };

  const matchAnalysisTitle = filename ? (
    <LwTitle headingLevel='h1' ouiaId='lightwell-coverage-header'>
      Match analysis for{' '}
      <strong>
        <Truncate content={filename} position='middle' maxCharsDisplayed={40} />
      </strong>
    </LwTitle>
  ) : (
    'Match analysis'
  );

  return (
    <>
      <LwPageHeader hero bodyWidth='100%' bodyMaxWidth='100%'>
        <PageChromeSlots>
          <PageChromeSlot>
           <Flex
              gap={{ default: 'gapXl' }}
              justifyContent={{ default: 'justifyContentSpaceBetween' }}
              alignSelf={{ default: 'alignSelfStretch' }}
              style={{ width: '100%' }}
            >
              <PageTitleStack title={matchAnalysisTitle} ouiaId='lightwell-coverage-header' />
              <LwButtonGroup>
                <LwButton
                  variant='secondary'
                  icon={<PlusIcon />}
                  ouiaId='lightwell-new-analysis-button'
                  onClick={startOver}
                >
                  New analysis
                </LwButton>
                <LwMenu
                  label='Export as'
                  busyLabel='Exporting'
                  isBusy={isExporting}
                  isDisabled={!report.uuid}
                  toggleProps={{ variant: 'primary', ouiaId: 'lightwell-coverage-export-toggle' }}
                  items={[
                    { id: 'csv', children: 'CSV', onSelect: () => void handleExport('csv') },
                    { id: 'json', children: 'JSON', onSelect: () => void handleExport('json') },
                    { id: 'pdf', children: 'PDF', onSelect: () => void handleExport('pdf') },
                  ]}
                />
              </LwButtonGroup>
            </Flex>
          </PageChromeSlot>
        </PageChromeSlots>

        <PageChromeSlots>
          <PageChromeSlot size='fit'>
            <LwMetricsDonutChart
              data={matchCounts}
              title={`${percentage}%`}
              subTitle='packages matched'
              ariaDesc='Match summary donut chart'
              innerRing={{
                data: partialCounts,
                under: 'partial',
                ariaDesc: 'Partial match breakdown',
              }}
              outerRing={{
                data: cveCounts,
                under: 'exact',
                ariaDesc: 'Fixed CVE severity breakdown',
              }}
            />
          </PageChromeSlot>
          <PageChromeSlot size='fill'>
            <PageTitleStack
              title={
                <LwTitle headingLevel='h2' size='2xl'>
                  <strong>{percentage}%</strong> of packages match the Lightwell Network catalog
                </LwTitle>
              }
              description={
                <LwContent component='p' className={text.textColorSubtle}>
                  Includes packages from every detected ecosystem, even those the catalog does not
                  support.
                </LwContent>
              }
            />
            <PageChromeSlots>
              <PageChromeSlot size='fit'>
                <LwTitle headingLevel='h3' size='md'>
                  Package match
                </LwTitle>
                <LwMetricsCard items={matchCounts} />
                {partialCounts.length > 0 ? (
                  <>
                    <LwTitle headingLevel='h3' size='md'>
                      Partial match breakdown
                    </LwTitle>
                    <LwMetricsCard items={partialCounts} />
                  </>
                ) : null}
              </PageChromeSlot>
              {hasCveData ? (
                <PageChromeSlot size='fit'>
                  <LwTitle headingLevel='h3' size='md'>
                    Fixed CVEs
                  </LwTitle>
                  <LwMetricsCard items={cveCounts} />
                </PageChromeSlot>
              ) : null}
            </PageChromeSlots>
          </PageChromeSlot>
        </PageChromeSlots>

        <PageChromeSlots>
          <PageChromeSlot size='fill'>
            <PageTitleStack
              headingLevel='h2'
              title='Packages by ecosystem'
              description={
                <LwContent component='p'>
                  <strong>{inCatalog}</strong> of <strong>{report.total}</strong> packages found in
                  the Lightwell Network catalog.
                </LwContent>
              }
            />
            <LwMetricsStackChart series={stackSeries} caption='Package matches by ecosystem' />
            {skippedEntries > 0 ? (
              <LwAlert
                variant='warning'
                isInline
                title={`${skippedEntries} ${skippedEntries === 1 ? 'package' : 'packages'} skipped`}
              >
                {skippedEntries === 1
                  ? "Its entry doesn't match a supported format."
                  : "Their entries don't match a supported format."}{' '}
                <ManifestFormatPopover label='View supported formats' />
              </LwAlert>
            ) : null}
          </PageChromeSlot>
        </PageChromeSlots>
      </LwPageHeader>

      <PageSection aria-label='Match analysis packages' hasBodyWrapper={false}>
        <LwDataView
          aria-label='Package coverage table'
          columns={getPackageCoverageColumns(hasCveData)}
          items={packageItems}
          onItemSelect={(item) => setSelectedPartialId(item.id)}
          isItemSelectable={(item) => item.match === 'partial'}
          selectedItemId={selectedPartialId}
          isResident={false}
          isLoading={table.isLoading}
          isPlaceholderData={table.isPlaceholderData}
          isError={table.isError}
          errorState={{ titleText: 'Unable to load packages' }}
          emptyState={{
            titleText: 'No packages match the filter criteria',
            bodyText: 'Clear all filters to show more results.',
            noData: {
              titleText: 'No packages',
              bodyText: 'No packages were found in this manifest.',
            },
          }}
          search={{
            value: table.search,
            onChange: table.onSearchChange,
            placeholder: 'Search packages...',
            ariaLabel: 'Search packages',
          }}
          filters={{
            groups: table.filterGroups,
            values: table.filterValues,
            onChange: table.onFilterChange,
          }}
          pagination={table.pagination}
        />
      </PageSection>
      <LwDrawer
        panelScope='page'
        isExpanded={selectedPartial != null}
        onPanelClose={closePartialDetails}
        panelCloseAriaLabel='Close partial match details'
        panelTitle={selectedPartial?.name}
        panelLabels={
          selectedPartial ? (
            <>
              <LwLabel>{selectedPartial.ecosystem}</LwLabel>
              <LwLabel status='partial' />
            </>
          ) : null
        }
        panelDetails={partialDetails}
        panelProps={{
          id: 'lightwell-partial-match-details-panel',
          resizeAriaLabel: 'Resize partial match details drawer',
        }}
      />
      <LwModal
        isOpen={pdfLimitReportUuid === report.uuid}
        onClose={() => setPdfLimitReportUuid(null)}
        ouiaId='lightwell-coverage-pdf-too-large'
        hasHeader='Package list exceeds PDF export limit'
        hasBody={
          <>
            <LwContent component='p'>
              This list exceeds the {COVERAGE_PDF_MAX_PACKAGES.toLocaleString()}-package PDF limit.
              You can export the overview as a PDF, or filter the list to{' '}
              {COVERAGE_PDF_MAX_PACKAGES.toLocaleString()} packages or fewer.
            </LwContent>
            <LwContent component='p'>
              To export the current package list, use CSV or JSON.
            </LwContent>
          </>
        }
        hasFooter={
          <>
            <LwButton
              variant='primary'
              ouiaId='lightwell-coverage-pdf-export-overview'
              onClick={() => {
                setPdfLimitReportUuid(null);
                void handleExport('pdf', true);
              }}
            >
              Export overview PDF
            </LwButton>
            <LwButton
              variant='secondary'
              ouiaId='lightwell-coverage-pdf-export-csv'
              onClick={() => {
                setPdfLimitReportUuid(null);
                void handleExport('csv');
              }}
            >
              Export CSV
            </LwButton>
            <LwButton
              variant='secondary'
              ouiaId='lightwell-coverage-pdf-export-json'
              onClick={() => {
                setPdfLimitReportUuid(null);
                void handleExport('json');
              }}
            >
              Export JSON
            </LwButton>
            <LwButton variant='link' onClick={() => setPdfLimitReportUuid(null)}>
              Cancel
            </LwButton>
          </>
        }
      />
    </>
  );
};

export default CoverageReport;
