import {
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  type ModalProps,
} from '@patternfly/react-core';
import { useId, type ReactNode } from 'react';

import {
  getLwModalDefaults,
  mergeClassNames,
  mergeComponentProps,
} from 'kit/components/components.config';
import './modal.css';

type LwModalOwnedProps = {
  /** Slot: the heading — `ModalHeader` title. Labels the dialog (`aria-labelledby`). */
  hasHeader?: ReactNode;
  /** Slot: text under the heading — `ModalHeader` description. */
  hasDescription?: ReactNode;
  /** Slot: `ModalBody`. */
  hasBody?: ReactNode;
  /** Slot: actions — `ModalFooter`. */
  hasFooter?: ReactNode;
  /** Passthrough: the caller owns the interior. Wins over the slots. */
  children?: ReactNode;
};

/** Owned slots + PF `Modal` passthrough — `className` / `style` / rest merge onto the host. */
export type LwModalProps = LwModalOwnedProps & Omit<ModalProps, 'children'>;

/** `useId` output (`:r1:`) as an id PF can also resolve as a selector. */
const toLabelId = (id: string) => `lw-modal-title-${id.replace(/[^\w-]/g, '')}`;

/**
 * Kit **primitive** — configured PF `Modal`.
 *
 * Logic harness, not a DOM wrap: root = `Modal`.
 * Composition: `children` (passthrough) → `hasHeader` / `hasDescription` / `hasBody` /
 * `hasFooter` slots build `ModalHeader` / `ModalBody` / `ModalFooter`, and the heading
 * labels the dialog.
 * Defaults (`variant`, `position`) live in `components.config.ts` → `componentsConfig.modal`.
 * Presentational overrides → `modal.css`.
 */
export function LwModal({
  hasHeader,
  hasDescription,
  hasBody,
  hasFooter,
  className,
  children,
  ...rest
}: LwModalProps) {
  const labelId = toLabelId(useId());
  const isSlotBuilt = children == null;
  const modalProps = mergeComponentProps(getLwModalDefaults(), {
    ...(isSlotBuilt && hasHeader != null ? { 'aria-labelledby': labelId } : {}),
    ...rest,
    className: mergeClassNames('lw-c-modal', className),
  });

  return (
    <Modal {...modalProps}>
      {isSlotBuilt ? (
        <>
          {hasHeader != null ? (
            <ModalHeader title={hasHeader} description={hasDescription} labelId={labelId} />
          ) : null}
          {hasBody != null ? <ModalBody>{hasBody}</ModalBody> : null}
          {hasFooter != null ? <ModalFooter>{hasFooter}</ModalFooter> : null}
        </>
      ) : (
        children
      )}
    </Modal>
  );
}

export default LwModal;
