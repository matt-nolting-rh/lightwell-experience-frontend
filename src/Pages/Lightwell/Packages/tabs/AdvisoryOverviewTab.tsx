import { Button, Flex } from '@patternfly/react-core';
import spacing from '@patternfly/react-styles/css/utilities/Spacing/spacing';
import { useState } from 'react';

import type { AdvisoryDetails } from '../types';
import { LwContent, LwDescriptionList, LwLabel, LwTitle } from 'kit/components/primitives';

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
      <LwTitle headingLevel='h3' size='lg' className={spacing.mbMd}>
        Details
      </LwTitle>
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

      <LwTitle headingLevel='h3' size='lg' className={spacing.mbMd}>
        Summary
      </LwTitle>
      <LwContent component='p' className={spacing.mbMd}>
        {overview.summary || '—'}
      </LwContent>
      {overview.details && (
        <>
          <LwContent component='p'>
            {hasLongDetails && !showFullDetails
              ? `${overview.details.slice(0, DETAILS_PREVIEW_LENGTH).trimEnd()}…`
              : overview.details}
          </LwContent>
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
