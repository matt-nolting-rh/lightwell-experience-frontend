import { Flex, FlexItem, Icon } from '@patternfly/react-core';
import { LwContent, LwTitle } from 'kit/components/primitives';
import { RhUiSecuredIcon } from '@patternfly/react-icons';

import { LwMetricsCard } from 'kit/components/assemblies';
import { lightwellConfig } from 'kit/lightwell.config';
import type { AdvisorySeverityCounts } from '../hooks/useLatestReleaseFixes';
import { pluralize } from '../utils/format';

type LatestReleaseFixesProps = {
  total: number;
  counts: AdvisorySeverityCounts;
};

const LatestReleaseFixes = ({ total, counts }: LatestReleaseFixesProps) => {
  const fixesTotal = total - counts.None;

  return (
    <Flex direction={{ default: 'column' }} gap={{ default: 'gapMd' }}>
      <FlexItem>
        <Flex
          alignItems={{ default: 'alignItemsCenter' }}
          gap={{ default: 'gapSm' }}
          height='fit-content'
        >
          {fixesTotal > 0 ? (
            <Icon size='xl' status='success'>
              <RhUiSecuredIcon />
            </Icon>
          ) : null}
          <LwTitle headingLevel='h3' size='lg'>
            {fixesTotal > 0
              ? `${fixesTotal} new backported ${pluralize(fixesTotal, 'fix', 'fixes')} in this release`
              : 'No new backported fixes in this release'}
          </LwTitle>
        </Flex>
      </FlexItem>
      {fixesTotal !== 0 ? (
        <LwMetricsCard
          ouiaId='lightwell-fixes-card'
          items={lightwellConfig.vulnerabilitySeverity.scale.map((severity) => ({
            status: severity,
            value: counts[severity],
          }))}
        />
      ) : null}
      {fixesTotal === 0 ? (
        <FlexItem>
          <LwContent component='p'>
            Released to support a dependency update with no new fixes included.
          </LwContent>
        </FlexItem>
      ) : null}
    </Flex>
  );
};

export default LatestReleaseFixes;
