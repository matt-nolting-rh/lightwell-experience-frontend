import { Flex, Tab, Tabs, TabTitleText } from '@patternfly/react-core';
import { useLayoutEffect, useState, PropsWithChildren } from 'react';

import LightwellEmptyState from '../components/LightwellEmptyState';
import type { AdvisoryDetails, PreferredAdvisoryRecord } from './types';
import { useAdvisoryDetails } from './hooks/useAdvisoryDetails';

import { LwDrawer, LwLabel, LwTitle } from 'kit/components/primitives';
import AdvisoryDetailsSkeleton from './components/AdvisoryDetailsSkeleton';
import { pluralize } from './utils/format';
import AdvisoryOSVTab from './tabs/AdvisoryOSVTab';
import AdvisoryOverviewTab from './tabs/AdvisoryOverviewTab';
import AdvisoryRemediationsTab from './tabs/AdvisoryRemediationsTab';
import { useAdvisoryDrawerParams } from './hooks/useAdvisoryDrawerParams';

const AdvisoryDetailTab = {
  OVERVIEW: 'overview',
  REMEDIATIONS: 'remediations',
  OSV: 'osv',
} as const;

type AdvisoryDetailTab = (typeof AdvisoryDetailTab)[keyof typeof AdvisoryDetailTab];

type AdvisoryDetailsDrawerProps = PropsWithChildren<{
  preferredRecord: PreferredAdvisoryRecord;
}>;

const getTabContent = (details: AdvisoryDetails | undefined, isDetailsUnavailable: boolean) => {
  if (isDetailsUnavailable) {
    return {
      overview: (
        <LightwellEmptyState
          variant='empty'
          titleText='No vulnerability details found'
          bodyText='No details are available for this vulnerability.'
        />
      ),
      remediations: null,
      osv: null,
    };
  }

  if (!details) {
    return null;
  }

  return {
    overview: (
      <AdvisoryOverviewTab advisoryName={details.advisoryName} overview={details.overview} />
    ),
    remediations: (
      <AdvisoryRemediationsTab
        advisoryName={details.advisoryName}
        remediations={details.remediations}
      />
    ),
    osv: <AdvisoryOSVTab advisoryName={details.advisoryName} osv={details.osv} />,
  };
};

const AdvisoryDetailsDrawer = ({ children, preferredRecord }: AdvisoryDetailsDrawerProps) => {
  const { advisoryName, isDrawerExpanded, closeDrawer } = useAdvisoryDrawerParams();

  const {
    data: details,
    isLoading,
    isError,
    isSuccess,
  } = useAdvisoryDetails(advisoryName, {
    enabled: isDrawerExpanded && Boolean(advisoryName),
    // A CVE can span ecosystems, so prefer the record for the package and version being viewed
    preferredRecord,
  });

  // A refetch can set isError while cached details remain, so show unavailable only when details is absent
  const isDetailsUnavailable = !details && (isError || (isSuccess && isDrawerExpanded));

  const [activeTabKey, setActiveTabKey] = useState<AdvisoryDetailTab>(AdvisoryDetailTab.OVERVIEW);

  useLayoutEffect(() => {
    setActiveTabKey(AdvisoryDetailTab.OVERVIEW);
  }, [
    advisoryName,
    isDetailsUnavailable,
    preferredRecord.repository,
    preferredRecord.packageName,
    preferredRecord.packageVersion,
  ]);

  // Remount the tabs when the advisory context changes to reset state inside each tab
  const detailKey = JSON.stringify([
    advisoryName,
    preferredRecord.repository,
    preferredRecord.packageName,
    preferredRecord.packageVersion,
  ]);

  const tabContent = getTabContent(details, isDetailsUnavailable);

  const displayDetails = isDetailsUnavailable ? undefined : details;
  const severity = displayDetails?.overview.severity;
  const counts = displayDetails?.counts ?? { packages: 0, upstreamVersions: 0, ecosystems: 0 };

  const panelContent =
    isLoading || tabContent ? (
      <Tabs
        key={detailKey}
        activeKey={isLoading || isDetailsUnavailable ? AdvisoryDetailTab.OVERVIEW : activeTabKey}
        onSelect={(_, eventKey) => setActiveTabKey(eventKey as AdvisoryDetailTab)}
        aria-label='Vulnerability details tabs'
        ouiaId='lightwell-vulnerability-details-tabs'
      >
        <Tab
          eventKey={AdvisoryDetailTab.OVERVIEW}
          title={<TabTitleText>Overview</TabTitleText>}
          aria-label='Vulnerability overview tab'
          ouiaId='lightwell-vulnerability-overview-tab'
        >
          {isLoading ? (
            <AdvisoryDetailsSkeleton advisoryName={advisoryName} />
          ) : (
            tabContent?.overview
          )}
        </Tab>
        <Tab
          eventKey={AdvisoryDetailTab.REMEDIATIONS}
          title={<TabTitleText>Remediations</TabTitleText>}
          aria-label='Vulnerability remediations tab'
          ouiaId='lightwell-vulnerability-remediations-tab'
          isDisabled={isLoading || isDetailsUnavailable}
        >
          {tabContent?.remediations}
        </Tab>
        <Tab
          eventKey={AdvisoryDetailTab.OSV}
          title={<TabTitleText>OSV</TabTitleText>}
          aria-label='Vulnerability OSV tab'
          ouiaId='lightwell-vulnerability-osv-tab'
          isDisabled={isLoading || isDetailsUnavailable}
        >
          {tabContent?.osv}
        </Tab>
      </Tabs>
    ) : null;

  return (
    <LwDrawer
      panelScope='page'
      isExpanded={isDrawerExpanded}
      onPanelClose={closeDrawer}
      panelProps={{
        id: 'lightwell-vulnerability-details-panel',
        resizeAriaLabel: 'Resize vulnerability details drawer',
      }}
      panelHead={
        <Flex
          spaceItems={{ default: 'spaceItemsSm' }}
          alignItems={{ default: 'alignItemsCenter' }}
          flexWrap={{ default: 'wrap' }}
        >
          <LwTitle headingLevel='h2' size='lg'>
            {displayDetails?.advisoryName ?? advisoryName}
          </LwTitle>
          {severity ? <LwLabel status={severity} /> : null}
        </Flex>
      }
      panelDescription={
        <>
          Remediated across <strong>{counts.packages}</strong>{' '}
          {pluralize(counts.packages, 'package')}, <strong>{counts.upstreamVersions}</strong>{' '}
          upstream {pluralize(counts.upstreamVersions, 'version')}, in{' '}
          <strong>{counts.ecosystems}</strong> {pluralize(counts.ecosystems, 'ecosystem')}
        </>
      }
      panelContent={panelContent}
    >
      {children}
    </LwDrawer>
  );
};

export default AdvisoryDetailsDrawer;
