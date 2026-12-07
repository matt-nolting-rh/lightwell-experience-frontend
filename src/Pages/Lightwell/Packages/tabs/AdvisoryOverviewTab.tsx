import { Button, Content, Flex, Title } from '@patternfly/react-core';
import spacing from '@patternfly/react-styles/css/utilities/Spacing/spacing';
import { useState } from 'react';

import type { AdvisoryDetails } from '../types';
import { LwDescriptionList, LwLabel } from 'kit/components/primitives';

type AdvisoryOverviewTabProps = {
  advisoryName: string;
  overview: AdvisoryDetails['overview'];
};

const DETAILS_PREVIEW_LENGTH = 260;

const AdvisoryOverviewTab = ({ advisoryName, overview }: AdvisoryOverviewTabProps) => {
  const [showFullDetails, setShowFullDetails] = useState(false);
  const hasLongDetails = overview.details.length > DETAILS_PREVIEW_LENGTH;

  return (
    <div className={spacing.ptLg}>
      <Title headingLevel='h3' size='lg' className={spacing.mbMd}>
        Details
      </Title>
      <LwDescriptionList
        className={spacing.mbLg}
        items={[
          { term: 'Vulnerability ID', description: advisoryName },
          {
            term: 'Severity',
            description: (
              <Flex gap={{ default: 'gapSm' }}>
                <LwLabel status={overview.severity} />
                <LwLabel>{overview.cvssScore}</LwLabel>
              </Flex>
            ),
          },
          { term: 'Released', description: overview.released },
          { term: 'Last updated', description: overview.lastUpdated },
        ]}
      />

      <Title headingLevel='h3' size='lg' className={spacing.mbMd}>
        Summary
      </Title>
      <Content component='p' className={spacing.mbMd}>
        {overview.summary || '—'}
      </Content>
      {overview.details && (
        <>
          <Content component='p'>
            {hasLongDetails && !showFullDetails
              ? `${overview.details.slice(0, DETAILS_PREVIEW_LENGTH).trimEnd()}…`
              : overview.details}
          </Content>
          {hasLongDetails && (
            <Button variant='link' isInline onClick={() => setShowFullDetails((open) => !open)}>
              {showFullDetails ? 'Show less' : 'Show more'}
            </Button>
          )}
        </>
      )}
    </div>
  );
};

export default AdvisoryOverviewTab;
