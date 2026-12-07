/**
 * `LwDataView` filters (D32) and debounced search (D33). Internal to the data-view
 * unit — pages pass `filters={{ groups, values, onChange }}` and `search`.
 */
import { FormGroup } from '@patternfly/react-core';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';

import { LwButton } from 'kit/components/primitives/button/button';
import { LwCheckbox } from 'kit/components/primitives/checkbox/checkbox';
import { LwForm } from 'kit/components/primitives/form/form';
import type { LwDataViewSearchProps } from './data-view-toolbar/data-view-toolbar';

/** One checkbox group in the filter panel. Omit `label` for a group that needs no heading. */
export type LwDataViewFilterGroup = {
  id: string;
  label?: ReactNode;
  options: { value: string; label: ReactNode }[];
};

/** Selected option values by group `id`. */
export type LwDataViewFilterValues = Record<string, string[]>;

export type LwDataViewFilters = {
  groups: LwDataViewFilterGroup[];
  values: LwDataViewFilterValues;
  /** Receives the whole next record. */
  onChange: (values: LwDataViewFilterValues) => void;
};

/** Selected values across the groups on show — a value kept for a hidden group doesn't count. */
export const countFilterValues = (filters: LwDataViewFilters | undefined): number =>
  (filters?.groups ?? []).reduce(
    (count, group) => count + (filters?.values[group.id]?.length ?? 0),
    0,
  );

/** Panel body: a checkbox group per filter, then Reset while anything is active. */
export function LwDataViewFilterForm({
  filters,
  onReset,
}: {
  filters: LwDataViewFilters;
  onReset?: () => void;
}) {
  const id = useId();
  const { groups, values, onChange } = filters;
  const toggle = (groupId: string, value: string) => {
    const selected = values[groupId] ?? [];
    onChange({
      ...values,
      [groupId]: selected.includes(value)
        ? selected.filter((entry) => entry !== value)
        : [...selected, value],
    });
  };

  return (
    <>
      <LwForm aria-label='Filter categories'>
        {groups.map((group) => (
          <FormGroup key={group.id} label={group.label}>
            {group.options.map((option) => (
              <LwCheckbox
                key={option.value}
                id={`${id}-${group.id}-${option.value}`}
                label={option.label}
                isChecked={values[group.id]?.includes(option.value) ?? false}
                onChange={() => toggle(group.id, option.value)}
              />
            ))}
          </FormGroup>
        ))}
      </LwForm>
      {onReset ? (
        <LwButton variant='secondary' size='sm' onClick={onReset}>
          Reset
        </LwButton>
      ) : null}
    </>
  );
}

/**
 * The kit holds the typed text; `search.onChange` gets it after `delay` ms (clearing is
 * immediate), so the call site's `search.value` is always the applied search. Text shorter
 * than `search.minLength` applies as `''`. A value the call site sets itself (e.g. a reset)
 * replaces the typed text. `clear` empties both at once.
 */
export function useDebouncedSearch(
  search: LwDataViewSearchProps | undefined,
  delay: number,
): { search: LwDataViewSearchProps | undefined; clear: () => void } {
  const applied = search?.value ?? '';
  const minLength = search?.minLength ?? 1;
  const [text, setText] = useState(applied);
  const sentRef = useRef(applied);
  const onChangeRef = useRef(search?.onChange);
  onChangeRef.current = search?.onChange;

  useEffect(() => {
    if (applied !== sentRef.current) {
      sentRef.current = applied;
      setText(applied);
    }
  }, [applied]);

  useEffect(() => {
    const next = text.trim().length >= minLength ? text : '';
    if (next === sentRef.current) return;
    const send = () => {
      sentRef.current = next;
      onChangeRef.current?.(next);
    };
    if (next === '' || delay <= 0) {
      send();
      return;
    }
    const timer = setTimeout(send, delay);
    return () => clearTimeout(timer);
  }, [text, delay, minLength]);

  const clear = useCallback(() => {
    setText('');
    if (sentRef.current !== '') {
      sentRef.current = '';
      onChangeRef.current?.('');
    }
  }, []);

  return {
    search: search
      ? {
          ...search,
          value: text,
          onChange: setText,
          onClear: search.onClear
            ? () => {
                setText('');
                search.onClear?.();
              }
            : undefined,
        }
      : undefined,
    clear,
  };
}
