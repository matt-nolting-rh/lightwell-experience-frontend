import type { CSSProperties, ReactNode } from 'react';
import { Icon, type IconComponentProps } from '@patternfly/react-core';

import {
  getLwIconDefaults,
  getLwStatus,
  mergeClassNames,
  mergeComponentProps,
  toLwStatus,
  type LwStatusValue,
} from 'kit/components/components.config';
import { LwTooltip } from '../tooltip/tooltip';
import './icon.css';

/**
 * `status` takes a Lightwell status (`'critical'`, `'None'`) → the status glyph and its
 * color from `status` in `components.config.ts`; PF's own `success` / `warning` / … pass through.
 * Other props pass through to PF `Icon`.
 */
export type LwIconProps = {
  status?: LwStatusValue | IconComponentProps['status'];
  /**
   * Tooltip on the glyph. `true` → the status's registry label. The icon becomes
   * focusable and takes the tooltip text as its accessible name (unless `aria-label` is set).
   */
  tooltip?: ReactNode | boolean;
} & Omit<IconComponentProps, 'status'>;

/**
 * Kit **primitive** — configured PF `Icon`.
 * Logic harness, not a DOM wrap: root = `Icon` (also the tooltip trigger).
 * Defaults live in `components.config.ts` → `componentsConfig.icon`.
 * Page-title sizing is a page-assembly concern (`PageTitleStack` passes `size`).
 */
export function LwIcon({ status, tooltip, className, style, children, ...rest }: LwIconProps) {
  const lwStatus = status ? toLwStatus(status) : undefined;
  const { icon: Glyph, paint, label } = lwStatus ? getLwStatus(lwStatus) : {};
  const tooltipContent = tooltip === true ? label : tooltip === false ? undefined : tooltip;
  const hasTooltip = tooltipContent != null;

  const iconProps = mergeComponentProps(getLwIconDefaults(), {
    ...(hasTooltip
      ? {
          tabIndex: 0,
          role: 'img',
          'aria-label': typeof tooltipContent === 'string' ? tooltipContent : undefined,
        }
      : {}),
    ...rest,
    ...(lwStatus ? {} : { status: status as IconComponentProps['status'] }),
    className: mergeClassNames('lw-c-icon', className),
    style: paint
      ? ({ '--pf-v6-c-icon__content--Color': paint.var, ...style } as CSSProperties)
      : style,
  });
  const icon = <Icon {...iconProps}>{children ?? (Glyph ? <Glyph /> : null)}</Icon>;

  return hasTooltip ? <LwTooltip content={tooltipContent}>{icon}</LwTooltip> : icon;
}

export default LwIcon;
