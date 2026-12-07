import { Content, Flex, Title } from '@patternfly/react-core';
import spacing from '@patternfly/react-styles/css/utilities/Spacing/spacing';

import { LwIcon } from 'kit/components/primitives';
import type { AdvisorySeverityCounts } from '../hooks/useLatestReleaseFixes';
import type { AdvisorySeverity } from '../utils/severity';

type FixBySeverityStatProps = {
  severity: AdvisorySeverity;
  counts: AdvisorySeverityCounts;
};

const FixBySeverityStat = ({ severity, counts }: FixBySeverityStatProps) => (
  <Flex
    direction={{ default: 'column' }}
    gap={{ default: 'gapXs' }}
    alignItems={{ default: 'alignItemsCenter' }}
    justifyContent={{ default: 'justifyContentCenter' }}
  >
    <Title headingLevel='h4' size='3xl' className={spacing.pxXl}>
      {counts[severity]}
    </Title>
    <Flex
      alignItems={{ default: 'alignItemsCenter' }}
      justifyContent={{ default: 'justifyContentCenter' }}
      gap={{ default: 'gapSm' }}
    >
      <LwIcon status={severity} size='sm' />
      <Content>{severity}</Content>
    </Flex>
  </Flex>
);

export default FixBySeverityStat;
