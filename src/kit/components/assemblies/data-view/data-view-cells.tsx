/**
 * `LwDataView` record items (D31): builds each cell from `item[column.key]` by the
 * column's `type`. Internal to the data-view unit — pages pass `items` + `columns`.
 */
import { LabelGroup } from '@patternfly/react-core';
import type { TdProps, ThProps } from '@patternfly/react-table';
import type { ReactNode } from 'react';

import {
  componentsConfig,
  getLwDataViewDefaults,
  getLwStatus,
  toLwStatus,
} from 'kit/components/components.config';
import { LwButton } from 'kit/components/primitives/button/button';
import { LwIcon } from 'kit/components/primitives/icon/icon';
import { LwLabel } from 'kit/components/primitives/label/label';
import { LwPopover } from 'kit/components/primitives/popover/popover';
import { LwTooltip } from 'kit/components/primitives/tooltip/tooltip';

export type LwDataViewCellType =
  'text' | 'longText' | 'statusLabel' | 'statusIcon' | 'statusCounts' | 'labels' | 'link';

/** A record: display values keyed by column `key`, plus a stable `id`. */
export type LwDataViewItem = { id: string } & Record<string, unknown>;

/** Column fields the cell builder reads (a subset of `LwDataViewTh`). */
export type LwDataViewCellColumn = {
  cell: ReactNode;
  key?: string;
  type?: LwDataViewCellType;
  detail?: string;
  label?: string;
  status?: string;
  isSticky?: boolean;
  isShown?: boolean;
  props?: ThProps & { isSortable?: boolean };
};

export type LwDataViewItemSelect<T extends LwDataViewItem> = {
  onItemSelect?: (item: T) => void;
  isItemSelectable?: (item: T) => boolean;
  selectedItemId?: string;
};

const EMPTY = '—';
const STATUS_ORDER = Object.keys(componentsConfig.status);

const isEmpty = (value: unknown): boolean =>
  value == null || value === '' || (Array.isArray(value) && value.length === 0);

const text = (value: unknown): string => (isEmpty(value) ? EMPTY : String(value));

const statusRank = (value: unknown): number => {
  const status = typeof value === 'string' ? toLwStatus(value) : undefined;
  return status ? STATUS_ORDER.indexOf(status) : STATUS_ORDER.length;
};

/** Secondary line under a value: clamped, full text in a tooltip. */
const withDetail = (main: ReactNode, detail: unknown): ReactNode =>
  isEmpty(detail) ? (
    main
  ) : (
    <span className='lw-c-data-view__cell-stack'>
      {main}
      <LwTooltip content={String(detail)}>
        <span className='lw-c-data-view__detail' tabIndex={0}>
          {String(detail)}
        </span>
      </LwTooltip>
    </span>
  );

const renderLabels = (values: string[]): ReactNode => {
  const [first, ...rest] = values;
  return (
    <LabelGroup
      aria-label='Values'
      isCompact
      numLabels={1}
      addLabelControl={
        rest.length > 0 ? (
          <LwPopover
            hasHeader='More'
            hasBody={
              <LabelGroup isCompact numLabels={rest.length} aria-label='More values'>
                {rest.map((value) => (
                  <LwLabel key={value} isCompact>
                    {value}
                  </LwLabel>
                ))}
              </LabelGroup>
            }
            hasTrigger={
              <LwLabel variant='overflow' isCompact aria-label={`Show ${rest.length} more`}>
                +{rest.length} more
              </LwLabel>
            }
          />
        ) : undefined
      }
    >
      <LwLabel isCompact textMaxWidth='220px'>
        {first}
      </LwLabel>
    </LabelGroup>
  );
};

/** One value rendered by its cell type (everything but `link`, which needs a record). */
function renderValue(
  type: LwDataViewCellType | undefined,
  value: unknown,
  detail?: unknown,
  status?: unknown,
): ReactNode {
  switch (type) {
    case 'longText':
      return isEmpty(value) ? (
        EMPTY
      ) : (
        <LwTooltip content={String(value)}>
          <span className='lw-c-data-view__long-text' tabIndex={0}>
            {String(value)}
          </span>
        </LwTooltip>
      );
    case 'statusLabel':
      return isEmpty(value) ? EMPTY : withDetail(<LwLabel status={String(value)} />, detail);
    case 'statusIcon': {
      if (isEmpty(value)) return EMPTY;
      const status = String(value);
      if (isEmpty(detail)) {
        return <LwIcon status={status} size='sm' tooltip className='lw-c-data-view__status-icon' />;
      }
      const label = getLwStatus(status).label ?? status;
      return (
        <LwPopover
          hasHeader={label}
          hasBody={String(detail)}
          hasTrigger={
            <LwButton variant='link' isInline aria-label={label}>
              <span className='lw-c-data-view__status-reason'>
                <LwIcon status={status} size='sm' aria-hidden='true' />
              </span>
            </LwButton>
          }
        />
      );
    }
    case 'statusCounts': {
      // Registry order, so a page passes counts as its data has them.
      const counts = Object.entries((value ?? {}) as Record<string, number>).sort(
        ([a], [b]) => statusRank(a) - statusRank(b),
      );
      return counts.length === 0 ? (
        EMPTY
      ) : (
        <span className='lw-c-data-view__status-counts'>
          {counts.map(([status, count]) => (
            <span key={status} className='lw-c-data-view__status-count'>
              <LwIcon status={status} size='sm' tooltip />
              {count}
            </span>
          ))}
        </span>
      );
    }
    case 'labels':
      return isEmpty(value) ? EMPTY : renderLabels((value as unknown[]).map(String));
    default:
      return withDetail(
        isEmpty(status) ? (
          text(value)
        ) : (
          <span className='lw-c-data-view__cell-inline'>
            {text(value)}
            <LwLabel status={String(status)} />
          </span>
        ),
        detail,
      );
  }
}

export type LwValueProps = {
  type?: Exclude<LwDataViewCellType, 'link'>;
  value: unknown;
  detail?: unknown;
};

/**
 * A typed value outside a table — e.g. an `LwDescriptionList` description that
 * shows the same status counts or labels as the matching `LwDataView` column.
 */
export function LwValue({ type, value, detail }: LwValueProps) {
  return <>{renderValue(type, value, detail)}</>;
}

function renderCell<T extends LwDataViewItem>(
  column: LwDataViewCellColumn,
  item: T,
  select: LwDataViewItemSelect<T>,
): ReactNode {
  const value = column.key != null ? item[column.key] : undefined;
  const detail = column.detail != null ? item[column.detail] : undefined;
  const label = column.label != null ? item[column.label] : undefined;
  const status = column.status != null ? item[column.status] : undefined;
  if (column.type !== 'link') return renderValue(column.type, value, detail, status);
  return select.onItemSelect && (select.isItemSelectable?.(item) ?? true) ? (
    <LwButton
      variant='link'
      isInline
      aria-label={isEmpty(label) ? undefined : String(label)}
      aria-expanded={select.selectedItemId === item.id}
      onClick={() => select.onItemSelect?.(item)}
    >
      {text(value)}
    </LwButton>
  ) : (
    text(value)
  );
}

function sortValueOf(column: LwDataViewCellColumn, item: LwDataViewItem): string | number {
  const value = column.key != null ? item[column.key] : undefined;
  if (column.type === 'statusLabel' || column.type === 'statusIcon') return statusRank(value);
  if (column.type === 'statusCounts') {
    return Object.values((value ?? {}) as Record<string, number>).reduce((a, b) => a + b, 0);
  }
  if (typeof value === 'number') return value;
  if (Array.isArray(value)) return String(value[0] ?? '');
  return isEmpty(value) ? '' : String(value);
}

/** PF wrap modifier by type: values that can run long wrap, the rest stay one line. */
const modifierOf = (column: LwDataViewCellColumn): TdProps['modifier'] =>
  column.type === 'longText' || column.type === 'labels' || column.detail != null
    ? 'wrap'
    : 'nowrap';

type StickyProps = Pick<
  ThProps,
  'isStickyColumn' | 'stickyMinWidth' | 'stickyLeftOffset' | 'hasRightBorder'
>;

/**
 * Visible columns (`isShown !== false`) with sticky props resolved: each sticky column
 * is offset by the widths of the sticky columns before it; the last one gets the border.
 * Returns the per-column sticky props too, for the matching cells.
 */
export function resolveColumns<C extends LwDataViewCellColumn>(
  columns: C[],
): { columns: C[]; sticky: (StickyProps | undefined)[] } {
  const visible = columns.filter((column) => column.isShown !== false);
  const defaultWidth = getLwDataViewDefaults().stickyMinWidth ?? '220px';
  const lastSticky = visible.map((column) => column.isSticky === true).lastIndexOf(true);
  const offsets: string[] = [];
  const sticky = visible.map((column, index) => {
    if (column.isSticky !== true) return undefined;
    const width = (column.props?.stickyMinWidth as string | undefined) ?? defaultWidth;
    const props: StickyProps = {
      isStickyColumn: true,
      stickyMinWidth: width,
      stickyLeftOffset: offsets.length > 0 ? `calc(${offsets.join(' + ')})` : undefined,
      hasRightBorder: index === lastSticky,
    };
    offsets.push(width);
    return props;
  });
  return {
    columns: visible.map((column, index) =>
      sticky[index] ? { ...column, props: { ...column.props, ...sticky[index] } } : column,
    ),
    sticky,
  };
}

/** Rows (`LwDataViewTr` shape) from records × resolved columns. */
export function buildItemRows<T extends LwDataViewItem>(
  items: T[],
  columns: LwDataViewCellColumn[],
  sticky: (StickyProps | undefined)[],
  select: LwDataViewItemSelect<T>,
) {
  return items.map((item) => ({
    id: item.id,
    row: columns.map((column, index) => ({
      cell: renderCell(column, item, select),
      props: {
        dataLabel: typeof column.cell === 'string' ? column.cell : undefined,
        modifier: modifierOf(column),
        sortValue: sortValueOf(column, item),
        ...sticky[index],
      },
    })),
  }));
}
