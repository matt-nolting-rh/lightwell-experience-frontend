import {
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  type DescriptionListProps,
} from '@patternfly/react-core';
import type { ReactNode } from 'react';

import {
  getLwDescriptionListDefaults,
  mergeClassNames,
  mergeComponentProps,
} from 'kit/components/components.config';

/** One term / description pair when using slot-build `items`. */
export type LwDescriptionListItem = {
  id?: string;
  term: ReactNode;
  description: ReactNode;
};

type LwDescriptionListOwnedProps = {
  /** Slot build: term / description pairs → PF groups. Ignored when `children` is provided. */
  items?: LwDescriptionListItem[];
  /** Passthrough: caller owns the interior. Wins over `items`. */
  children?: ReactNode;
};

/** Owned slots + PF `DescriptionList` passthrough. */
export type LwDescriptionListProps = LwDescriptionListOwnedProps &
  Omit<DescriptionListProps, 'children'>;

/**
 * Kit **primitive** — configured PF
 * [`DescriptionList`](https://www.patternfly.org/components/description-list).
 *
 * Cascade for interior:
 *   1. `children` → passthrough
 *   2. `items` → `DescriptionListGroup` / `Term` / `Description` per item
 *   3. neither → empty list shell
 *
 * Defaults live in `components.config.ts` → `componentsConfig.descriptionList`.
 */
export function LwDescriptionList({ items, children, className, ...rest }: LwDescriptionListProps) {
  const listProps = mergeComponentProps(getLwDescriptionListDefaults(), {
    ...rest,
    className: mergeClassNames('lw-c-description-list', className),
  });

  const content =
    children ??
    items?.map(({ id, term, description }, index) => (
      <DescriptionListGroup key={id ?? index}>
        <DescriptionListTerm>{term}</DescriptionListTerm>
        <DescriptionListDescription>{description}</DescriptionListDescription>
      </DescriptionListGroup>
    ));

  return <DescriptionList {...listProps}>{content}</DescriptionList>;
}

export default LwDescriptionList;
