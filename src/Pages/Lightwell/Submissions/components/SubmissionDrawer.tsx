import { useRef, type PropsWithChildren } from 'react';

import { LwDrawer, LwTitle } from 'kit/components/primitives';

import { useSubmissionDetailsView } from './SubmissionDetails';
import { useSubmissionDrawerParams } from '../hooks/useSubmissionDrawerParams';

type SubmissionDrawerProps = PropsWithChildren;

/**
 * Overlay drawer for a single clearinghouse submission. Open state lives in the
 * `?submission=<uuid>` URL param. Destructive/terminal actions close the drawer (the
 * table refetches via the mutations themselves); resending a corrected report swaps
 * the drawer to the replacement submission.
 */
const SubmissionDrawer = ({ children }: SubmissionDrawerProps) => {
  const { openUuid, isDrawerExpanded, closeDrawer, openTab, setOpenTab, openSubmission } =
    useSubmissionDrawerParams();
  const openUuidRef = useRef(openUuid);
  openUuidRef.current = openUuid;

  const details = useSubmissionDetailsView({
    uuid: openUuid ?? '',
    onDeleted: closeDrawer,
    onSubmitted: closeDrawer,
    // Only follow the resend if the drawer still shows the submission it replaced.
    // Replace history: the old submission no longer exists to go back to.
    onResent: (newUuid, replacedUuid) => {
      if (openUuidRef.current === replacedUuid) {
        openSubmission(newUuid, 'reproducers', { replace: true });
      }
    },
    activeTab: openTab,
    onTabChange: setOpenTab,
  });

  return (
    <LwDrawer
      isExpanded={isDrawerExpanded}
      onPanelClose={closeDrawer}
      panelProps={{
        id: 'lightwell-submission-details-panel',
        resizeAriaLabel: 'Resize submission details drawer',
      }}
      panelHead={
        <LwTitle headingLevel='h2' size='lg'>
          Submission details
        </LwTitle>
      }
      panelContent={openUuid ? details.body : null}
      panelFooter={openUuid ? details.footer : null}
    >
      {children}
    </LwDrawer>
  );
};

export default SubmissionDrawer;
