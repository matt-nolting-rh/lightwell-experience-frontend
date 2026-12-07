import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { LwDataView } from 'kit/components/assemblies';
import {
  Alert,
  AlertActionLink,
  Bullseye,
  ButtonVariant,
  Divider,
  Flex,
  FlexItem,
  Icon,
  Label,
  Skeleton,
  Spinner,
  Stack,
  StackItem,
  Tab,
  Tabs,
  TabTitleText,
} from '@patternfly/react-core';
import { WarningModal } from '@patternfly/react-component-groups';
import { CheckCircleIcon, DownloadIcon, PlusCircleIcon, TrashIcon } from '@patternfly/react-icons';
import { createUseStyles } from 'react-jss';
import { capitalize } from 'lodash';

import { LwButton, LwContent } from 'kit/components/primitives';
import type {
  ClearinghouseSubmissionFile,
  SubmissionStatus,
} from 'services/Lightwell/ClearinghouseApi';

import { formatDateDDMMMYYYY } from '../../../../helpers';
import { useSubmissionDetail } from '../hooks/useSubmissionDetail';
import { useCurrentUsername } from '../hooks/useCurrentUsername';
import type { SubmissionDrawerTab } from '../hooks/useSubmissionDrawerParams';
import { usePendingReproducers } from './PendingReproducersContext';
import SubmissionEcosystemChart from './SubmissionEcosystemChart';
import SubmissionPackageSummary, { pluralizePackages } from './SubmissionPackageSummary';
import { useSubmissionPackagesTable } from '../hooks/useSubmissionPackagesTable';
import {
  SUBMISSION_PACKAGE_COLUMNS,
  toSubmissionPackageItem,
} from '../utils/submissionPackageColumns';
import SubmissionFindingsSummary from './SubmissionFindingsSummary';
import ReproducerScanStatus from './ReproducerScanStatus';

export type SubmissionDetailsProps = {
  /** The submission to render; the component fetches it itself. */
  uuid: string;
  /** Fired after the whole submission is deleted (collapse / close the drawer). */
  onDeleted?: () => void;
  /** Fired after the submission is submitted for validation (close the drawer). */
  onSubmitted?: () => void;
  /** Fired with the replacement's uuid, and the uuid it replaces, after a resend. */
  onResent?: (newUuid: string, replacedUuid: string) => void;
  /** Controlled active tab (the drawer keeps it in the URL); falls back to local state. */
  activeTab?: SubmissionDrawerTab;
  onTabChange?: (tab: SubmissionDrawerTab) => void;
};

type ConfirmState = {
  title: string;
  body: string;
  confirmLabel: string;
  confirmVariant?: ButtonVariant;
  action: () => void;
};

const statusColor: Record<SubmissionStatus, 'blue' | 'green' | 'grey'> = {
  pending: 'blue',
  submitted: 'green',
  processed: 'grey',
};

const useStyles = createUseStyles({
  tabBody: {
    paddingTop: 'var(--pf-t--global--spacer--md)',
  },
  packagesTabBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--pf-t--global--spacer--md)',
    paddingTop: 'var(--pf-t--global--spacer--md)',
  },
});

/**
 * Drawer body and footer for a single clearinghouse submission, returned as
 * `LwDrawer` slots (`panelContent` / `panelFooter`) so they share one state. The
 * drawer's own head holds the static "Submission details" title; the body has a
 * header block (filename — downloadable on its own — status and a one-line
 * package summary, plus a "Download all" archive action), then two tabs:
 * Reproducers (default; the reproducer files with an "Add more reproducers"
 * control) and Packages (a per-ecosystem chart and a filterable package table),
 * above the footer. Submissions created before package parsing have no
 * package summary, so they show the reproducers without tabs. The footer offers
 * delete-all / submit / download-all / "Mark as processed", each shown only when
 * the backend's permission flag for it is set, and is hidden entirely when no
 * action is available. Per-file controls follow each file's own
 * `can_download` / `can_delete` flags.
 *
 * When the report has invalid packageurls and no reproducers yet, a warning
 * alert above the tabs explains the problem and offers to resend a corrected
 * report (which replaces this submission) or jump to the invalid packages.
 *
 * On mount it also consumes any reproducer files handed over from the Submissions hero
 * (via PendingReproducersContext) and uploads them, showing skeleton rows.
 */
export const useSubmissionDetailsView = ({
  uuid,
  onDeleted,
  onSubmitted,
  onResent,
  activeTab,
  onTabChange,
}: SubmissionDetailsProps): { body: ReactNode; footer: ReactNode } => {
  const {
    submission,
    isLoading,
    isError,
    canAddReproducers,
    canDelete,
    canSubmit,
    canProcess,
    canDownload,
    canResend,
    invalidPackageCount,
    mainFile,
    reproducerFiles,
    addFiles,
    deleteFile,
    deleteWholeSubmission,
    submit,
    process,
    resend,
    download,
    downloadArchive,
    isAddingFiles,
    addingCount,
    isMutating,
    isSubmitting,
    isProcessing,
    isDownloadingArchive,
    isResending,
  } = useSubmissionDetail({ uuid, onDeleted, onSubmitted, onResent });

  const { takePending } = usePendingReproducers();
  const currentUsername = useCurrentUsername();
  const classes = useStyles();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resendInputRef = useRef<HTMLInputElement>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [localTab, setLocalTab] = useState<SubmissionDrawerTab>('reproducers');
  // The drawer swaps uuids in place (a resend opens the replacement), so start fresh.
  const [stateUuid, setStateUuid] = useState(uuid);
  if (stateUuid !== uuid) {
    setStateUuid(uuid);
    setConfirm(null);
    setLocalTab('reproducers');
  }
  const currentTab = activeTab ?? localTab;
  const handleTabSelect = (tab: SubmissionDrawerTab) => {
    setLocalTab(tab);
    onTabChange?.(tab);
  };

  // Upload any reproducer files handed over from the hero when this drawer opens.
  // `takePending` consumes (clears) the files, so a repeated effect run is a no-op.
  // `addFiles`/`takePending` are stable enough and `takePending` self-clears, so
  // keying this to the uuid is intentional (a re-run would consume nothing).
  useEffect(() => {
    const pending = takePending(uuid);
    if (pending?.length) addFiles(pending);
  }, [uuid]);

  const packageEcosystems = useMemo(
    () => submission?.package_summary?.ecosystems.map(({ ecosystem }) => ecosystem) ?? [],
    [submission?.package_summary],
  );
  const packagesTable = useSubmissionPackagesTable(
    uuid,
    packageEcosystems,
    currentTab === 'packages',
  );

  if (isLoading) {
    return {
      body: (
        <Bullseye>
          <Spinner aria-label='Loading submission' />
        </Bullseye>
      ),
      footer: null,
    };
  }

  if (isError || !mainFile || !submission) {
    return {
      body: <Alert variant='danger' isInline isPlain title='Could not load the submission' />,
      footer: null,
    };
  }

  const handleUploadClick = () => fileInputRef.current?.click();

  const handleFilesSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (selected.length) addFiles(selected);
  };

  const handleResendFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const [file] = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!file) return;
    setConfirm({
      title: 'Replace submission?',
      body: `"${file.name}" will be uploaded as a new submission and this one will be permanently deleted.`,
      confirmLabel: 'Resend',
      confirmVariant: ButtonVariant.danger,
      action: () => resend(file),
    });
  };

  const showInvalidPackages = () => {
    packagesTable.showInvalid();
    handleTabSelect('packages');
  };

  const confirmDeleteFile = (filename: string) =>
    setConfirm({
      title: 'Delete file?',
      body: `"${filename}" will be permanently removed from this submission.`,
      confirmLabel: 'Delete',
      confirmVariant: ButtonVariant.danger,
      action: () => deleteFile(filename),
    });

  const confirmDeleteAll = () =>
    setConfirm({
      title: 'Delete submission?',
      body: 'This permanently deletes the submission and all of its files. This cannot be undone.',
      confirmLabel: 'Delete all',
      confirmVariant: ButtonVariant.danger,
      action: deleteWholeSubmission,
    });

  const confirmSubmit = () =>
    setConfirm({
      title: 'Submit for structural validation?',
      body: 'After submitting you can no longer add or remove files for this submission.',
      confirmLabel: 'Submit',
      action: submit,
    });

  const confirmProcess = () =>
    setConfirm({
      title: 'Mark as processed?',
      body: 'This marks the submission as processed and records you as the processor.',
      confirmLabel: 'Mark as processed',
      action: process,
    });

  const renderReproducerRow = (file: ClearinghouseSubmissionFile) => {
    let uploadedLabel = 'Successfully uploaded';
    // Don't say "by me": only credit an uploader when it isn't the current user.
    if (file.username && file.username !== currentUsername) uploadedLabel += ` by ${file.username}`;
    if (file.created_at) uploadedLabel += ` at ${formatDateDDMMMYYYY(file.created_at)}`;

    return (
      <Flex
        alignItems={{ default: 'alignItemsCenter' }}
        gap={{ default: 'gapSm' }}
        flexWrap={{ default: 'nowrap' }}
      >
        {canAddReproducers ? (
          <FlexItem>
            <Icon status='success'>
              <CheckCircleIcon />
            </Icon>
          </FlexItem>
        ) : null}
        <FlexItem grow={{ default: 'grow' }}>
          <Stack>
            <StackItem>
              <LwContent component='p'>
                <code>{file.filename}</code>
              </LwContent>
            </StackItem>
            <StackItem>
              <LwContent component='small'>{uploadedLabel}</LwContent>
            </StackItem>
            {file.scan_status ? (
              <StackItem>
                <ReproducerScanStatus file={file} />
              </StackItem>
            ) : null}
          </Stack>
        </FlexItem>
        {file.can_download ? (
          <FlexItem>
            <LwButton
              variant='plain'
              isCircle
              aria-label={`Download ${file.filename}`}
              onClick={() => download(file.filename)}
            >
              <DownloadIcon />
            </LwButton>
          </FlexItem>
        ) : null}
        {file.can_delete ? (
          <FlexItem>
            <LwButton
              variant='plain'
              isCircle
              aria-label={`Delete ${file.filename}`}
              isDisabled={isMutating}
              onClick={() => confirmDeleteFile(file.filename)}
            >
              <TrashIcon />
            </LwButton>
          </FlexItem>
        ) : null}
      </Flex>
    );
  };

  const showFooter = canDelete || canSubmit || canProcess || canDownload;
  const packageSummary = submission.package_summary;

  const reproducersSection = (
    <>
      {canAddReproducers ? (
        <StackItem>
          <input
            ref={fileInputRef}
            type='file'
            multiple
            hidden
            data-ouia-component-id='add-reproducer-file-input'
            onChange={handleFilesSelected}
          />
          <LwButton
            variant='link'
            isInline
            icon={<PlusCircleIcon />}
            isDisabled={isMutating}
            onClick={handleUploadClick}
            ouiaId='add-more-reproducers'
          >
            Add more reproducers
          </LwButton>
        </StackItem>
      ) : null}

      {reproducerFiles.length ? (
        reproducerFiles.map((file) => (
          <StackItem key={file.uuid}>{renderReproducerRow(file)}</StackItem>
        ))
      ) : isAddingFiles ? null : (
        <StackItem>
          <LwContent component='small' data-ouia-component-id='submission-details-empty'>
            No reproducer files have been added to this submission.
          </LwContent>
        </StackItem>
      )}

      {isAddingFiles
        ? Array.from({ length: Math.max(addingCount, 1) }).map((_, index) => (
            <StackItem key={`uploading-${index}`}>
              <Skeleton width='70%' screenreaderText='Uploading reproducer file' />
            </StackItem>
          ))
        : null}
    </>
  );

  return {
    body: (
      <>
        <Stack hasGutter data-ouia-component-id='submission-details'>
          <StackItem>
            <LwContent component='small'>Filename</LwContent>
          </StackItem>
          <StackItem>
            <Flex
              alignItems={{ default: 'alignItemsCenter' }}
              gap={{ default: 'gapSm' }}
              flexWrap={{ default: 'nowrap' }}
              justifyContent={{ default: 'justifyContentSpaceBetween' }}
            >
              <FlexItem>
                <code>{mainFile.can_download ? mainFile.filename : submission.name}</code>
              </FlexItem>
              {mainFile.can_download ? (
                <FlexItem>
                  <LwButton
                    variant='plain'
                    isCircle
                    aria-label={`Download ${mainFile.filename}`}
                    onClick={() => download(mainFile.filename)}
                  >
                    <DownloadIcon />
                  </LwButton>
                </FlexItem>
              ) : null}
            </Flex>
          </StackItem>
          <StackItem>
            <Flex gap={{ default: 'gapSm' }} alignItems={{ default: 'alignItemsCenter' }}>
              <FlexItem>
                <LwContent component='small'>Status:</LwContent>
              </FlexItem>
              <FlexItem>
                <Label isCompact color={statusColor[submission.status]}>
                  {capitalize(submission.status)}
                </Label>
              </FlexItem>
              {packageSummary ? (
                <FlexItem>
                  <SubmissionPackageSummary summary={packageSummary} />
                </FlexItem>
              ) : null}
            </Flex>
          </StackItem>

          {submission.findings_summary?.total ? (
            <StackItem>
              <SubmissionFindingsSummary summary={submission.findings_summary} />
            </StackItem>
          ) : null}

          {canResend ? (
            <StackItem>
              <input
                ref={resendInputRef}
                type='file'
                accept='.json,application/json'
                hidden
                data-ouia-component-id='resend-report-file-input'
                onChange={handleResendFileSelected}
              />
              <Alert
                variant='warning'
                isInline
                title={`${pluralizePackages(invalidPackageCount)} ${invalidPackageCount === 1 ? 'has an invalid package URL' : 'have invalid package URLs'}`}
                actionLinks={
                  <>
                    <AlertActionLink
                      isLoading={isResending}
                      isDisabled={isMutating}
                      onClick={() => resendInputRef.current?.click()}
                      ouiaId='resend-report'
                    >
                      Resend corrected report
                    </AlertActionLink>
                    <AlertActionLink onClick={showInvalidPackages} ouiaId='view-invalid-packages'>
                      View invalid packages
                    </AlertActionLink>
                  </>
                }
                ouiaId='submission-invalid-packages-alert'
              >
                Fix the report and resend it. The corrected file replaces this submission. Resend is
                available only until you add reproducers.
              </Alert>
            </StackItem>
          ) : null}

          <StackItem>
            <Divider />
          </StackItem>

          {packageSummary ? (
            <StackItem>
              <Tabs
                activeKey={currentTab}
                onSelect={(_event, key) => handleTabSelect(key as SubmissionDrawerTab)}
                mountOnEnter
                aria-label='Submission details tabs'
                ouiaId='submission-details-tabs'
              >
                <Tab
                  eventKey='reproducers'
                  title={<TabTitleText>Reproducers ({reproducerFiles.length})</TabTitleText>}
                  ouiaId='submission-details-tab-reproducers'
                >
                  <Stack hasGutter className={classes.tabBody}>
                    {reproducersSection}
                  </Stack>
                </Tab>
                <Tab
                  eventKey='packages'
                  title={<TabTitleText>Packages ({packageSummary.total})</TabTitleText>}
                  ouiaId='submission-details-tab-packages'
                >
                  <div className={classes.packagesTabBody}>
                    {packageSummary.ecosystems.length ? (
                      <SubmissionEcosystemChart ecosystems={packageSummary.ecosystems} />
                    ) : null}
                    <LwDataView
                      aria-label='Submission packages table'
                      containerOuiaId='submission-packages'
                      // The drawer tab is already the container chrome; compact density
                      // is the kit's opt-in for drawers/modals.
                      isCardless
                      isCompact
                      columns={SUBMISSION_PACKAGE_COLUMNS}
                      items={packagesTable.packages.map((pkg, index) =>
                        toSubmissionPackageItem(
                          pkg,
                          (packagesTable.pagination.page - 1) * packagesTable.pagination.perPage +
                            index,
                        ),
                      )}
                      isResident={false}
                      isLoading={packagesTable.isLoading}
                      isPlaceholderData={packagesTable.isPlaceholderData}
                      isError={packagesTable.isError}
                      errorState={{ titleText: 'Unable to load packages' }}
                      emptyState={{
                        titleText: 'No packages match the current filters',
                        bodyText: 'Reset filters to show more results.',
                        noData: { titleText: 'No packages found in this submission' },
                      }}
                      filters={{
                        groups: packagesTable.filterGroups,
                        values: packagesTable.filterValues,
                        onChange: packagesTable.onFilterChange,
                      }}
                      pagination={packagesTable.pagination}
                    />
                  </div>
                </Tab>
              </Tabs>
            </StackItem>
          ) : (
            <>
              <StackItem>
                <LwContent component='h4'>Reproducers ({reproducerFiles.length})</LwContent>
              </StackItem>
              {reproducersSection}
            </>
          )}
        </Stack>
        {confirm ? (
          <WarningModal
            isOpen
            title={confirm.title}
            withCheckbox={false}
            confirmButtonLabel={confirm.confirmLabel}
            confirmButtonVariant={confirm.confirmVariant ?? ButtonVariant.primary}
            onConfirm={() => {
              confirm.action();
              setConfirm(null);
            }}
            onClose={() => setConfirm(null)}
            ouiaId='submission-details-confirm'
          >
            {confirm.body}
          </WarningModal>
        ) : null}
      </>
    ),
    footer: showFooter ? (
      <>
        {canDelete ? (
          <LwButton
            variant='danger'
            isDisabled={isMutating}
            onClick={confirmDeleteAll}
            ouiaId='delete-all'
          >
            Delete all
          </LwButton>
        ) : null}
        {canSubmit ? (
          <LwButton
            variant='primary'
            isLoading={isSubmitting}
            isDisabled={isMutating}
            onClick={confirmSubmit}
            ouiaId='submit-for-validation'
          >
            Submit
          </LwButton>
        ) : null}
        {canDownload ? (
          <LwButton
            variant='secondary'
            icon={isDownloadingArchive ? undefined : <DownloadIcon />}
            isLoading={isDownloadingArchive}
            isDisabled={isDownloadingArchive}
            onClick={downloadArchive}
            ouiaId='download-archive'
          >
            Download all
          </LwButton>
        ) : null}
        {canProcess ? (
          <LwButton
            variant='primary'
            isLoading={isProcessing}
            isDisabled={isMutating}
            onClick={confirmProcess}
            ouiaId='mark-processed'
          >
            Mark as processed
          </LwButton>
        ) : null}
      </>
    ) : null,
  };
};
