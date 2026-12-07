import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type TransitionEvent,
} from 'react';
import { createPortal } from 'react-dom';
import {
  Backdrop,
  Drawer,
  DrawerActions,
  DrawerCloseButton,
  DrawerContent,
  DrawerContentBody,
  DrawerHead,
  DrawerPanelBody,
  DrawerPanelContent,
  DrawerPanelDescription,
  type DrawerProps,
  type DrawerPanelContentProps,
} from '@patternfly/react-core';

import {
  getLwDrawerDefaults,
  getLwDrawerPanelDefaults,
  isBreakpointAtLeast,
  mergeClassNames,
  mergeComponentProps,
  type LwBreakpointKey,
} from 'kit/components/components.config';
import { useLwBreakpoint } from 'kit/hooks/useLwBreakpoint';
import {
  LwDescriptionList,
  type LwDescriptionListItem,
} from '../description-list/description-list';
import { LwTitle } from '../title/title';
import { useLwDrawerOverlay } from './useLwDrawerOverlay';
import './drawer.css';

/** Where a panel may sit inline. Breakpoints come from `lwBreakpoints` in `components.config.ts`. */
export type LwDrawerResponsiveConfig = {
  /** At and above this breakpoint the panel sits inline beside `children` (pushes
   * content). Below it, the panel overlays (see `panelScope`). Default: `'2xl'`. */
  inline?: LwBreakpointKey;
};

/** What the panel is for — picks its standard size from `drawerPanel` in `components.config.ts`. */
export type LwDrawerPanelRole = 'detail' | 'filter';

/** A panel scoped to the page — the page overlay. Unset, the panel stays with its content. */
export type LwDrawerPanelScope = 'page';

type LwDrawerOwnedProps = {
  /** `'page'`: when it overlays, the panel covers the page (viewport, backdrop, modal).
   * Unset: PF's in-place drawer — it overlays only its own `children`. */
  panelScope?: LwDrawerPanelScope;
  /** Panel role: `'detail'` (default) or `'filter'`. Sizes key on it, not on mode. */
  panelRole?: LwDrawerPanelRole;
  /** Slot: the record's details — an `LwDescriptionList` in the first body section. */
  panelDetails?: LwDescriptionListItem[];
  /** Panel body content (e.g. filter form, a table), in a body section after `panelDetails`. */
  panelContent?: ReactNode;
  /** Slot: panel heading — an h2 `LwTitle` in the `DrawerHead`. As a page overlay, the head
   * always renders: it is the dialog's label and initial focus target. */
  panelTitle?: ReactNode;
  /** Slot: labels after the heading (e.g. `LwLabel` status), wrapping beside it. */
  panelLabels?: ReactNode;
  /** Passthrough: custom head content. Wins over `panelTitle` / `panelLabels`. */
  panelHead?: ReactNode;
  /** Optional PF `DrawerPanelDescription` between the head and the body. */
  panelDescription?: ReactNode;
  /** Actions pinned to the bottom of the panel (e.g. `LwButton`s), laid out as a row at the end. */
  panelFooter?: ReactNode;
  /** Screen-reader dialog label for the page overlay when there is no title or head.
   * Default: `'Details'`. */
  panelLabel?: string;
  /** Close handler — renders `DrawerCloseButton` in `DrawerHead` when provided. */
  onPanelClose?: () => void;
  /** Aria label for the close button. Default: `'Close drawer panel'` (PF default). */
  panelCloseAriaLabel?: string;
  /** PF `DrawerPanelContent` passthrough. Defaults (glass, resizable, sizes) come per
   * `panelRole` from `drawerPanel` in `components.config.ts`; overriding them breaks the
   * standard Lightwell drawer, so pass domain props (`id`, `resizeAriaLabel`) only.
   * As a page overlay, `focusTrap` defaults to enabled, focusing and labelled by the head;
   * fields passed here override those defaults. */
  panelProps?: Omit<DrawerPanelContentProps, 'children'>;
  /** Main content: as-is beside the page overlay; otherwise in `DrawerContentBody`. */
  children?: ReactNode;
  /** Let the panel sit inline at wide viewports (see `LwDrawerResponsiveConfig`). Without
   * it the panel always overlays. `isExpanded` from the call site is always respected. */
  responsive?: LwDrawerResponsiveConfig;
};

/** Owned slots + PF `Drawer` passthrough (isExpanded, isPill, position, etc.). Mode is owned. */
export type LwDrawerProps = LwDrawerOwnedProps & Omit<DrawerProps, 'children' | 'isInline'>;

/**
 * Kit **primitive** — configured PF `Drawer`.
 *
 * Root = PF `Drawer`. Secondary PF pieces (`DrawerContent`, `DrawerPanelContent`,
 * `DrawerHead`, `DrawerActions`, `DrawerCloseButton`, `DrawerPanelBody`,
 * `DrawerContentBody`) stay inside the harness — not separate primitives.
 *
 * Defaults (config cascade, `components.config.ts`):
 *   - `drawer` → `isPill`
 *   - `drawerPanel.detail` / `drawerPanel.filter` (by `panelRole`) → glass, resizable, sizes
 *   - circle close button (`isCircle`)
 *
 * Overlay scope (`panelScope`) — what a panel covers when it does not sit inline:
 *   - unset → PF's in-place drawer: the panel overlays its own `children` (e.g. the
 *     `LwDataView` filter panel over its table, inside the card). No portal, no backdrop.
 *   - `'page'` → the page overlay: PF viewport drawer + sibling `Backdrop`, portaled to a node in the page's scroll
 *     container (clear of ancestors whose transform / filter would trap `position: fixed`).
 *     Modal: the rest of `body` is `inert` while open, the panel traps focus (starting on
 *     the head), and focus returns to the trigger once the panel is gone. Escape, the close
 *     button, and a click on the page behind call `onPanelClose`; the wheel reaches the page.
 *   - `responsive` decides when the panel sits inline instead (at and above
 *     `responsive.inline`), for either scope: the panel shares an in-place `Drawer` with
 *     `children`.
 *
 * Composition:
 *   - `children` → main content (as-is beside the page overlay; `DrawerContentBody` otherwise)
 *   - `panelDetails` → `LwDescriptionList` in its own `DrawerPanelBody` (PF spaces the sections)
 *   - `panelContent` → panel body (`DrawerPanelBody`)
 *   - `panelTitle` + `panelLabels` (or `panelHead` passthrough) / `onPanelClose` → panel
 *     header (`DrawerHead` + `DrawerCloseButton`)
 *   - `panelDescription` → `DrawerPanelDescription` under the head
 *   - `panelFooter` → actions row pinned to the bottom of the panel
 */
const noop = () => undefined;

/** Panel heading size — owned here, like the page title's icon size. */
const DRAWER_TITLE_SIZE = 'lg' as const;

/** `useId` output (`:r1:`) is not a valid bare CSS selector; PF resolves
 * `elementToFocusOnExpand` strings with `querySelector`. */
const toSelectorSafeId = (id: string) => `lw-drawer-head-${id.replace(/[^\w-]/g, '')}`;

/** The page's scroll container: the outermost ancestor that scrolls vertically (skips
 * table / card scrollers, which may sit under a `backdrop-filter` that traps
 * `position: fixed`). `body` when there is none. */
function getScrollContainer(from: Element | null): HTMLElement {
  let container: HTMLElement = document.body;
  for (let el = from; el && el !== document.body; el = el.parentElement) {
    if (
      el instanceof HTMLElement &&
      /(auto|scroll)/.test(getComputedStyle(el).overflowY) &&
      el.scrollHeight > el.clientHeight
    ) {
      container = el;
    }
  }
  return container;
}

/**
 * Overlay modality. While `isExpanded`:
 * - The overlay renders into a node inside the page's scroll container (found from the
 *   trigger), so the page keeps scrolling behind it: a wheel over the backdrop scrolls
 *   the page, a wheel over the panel scrolls the panel (`overscroll-behavior` stops it
 *   chaining). No scroll lock. The backdrop only dims (`pointer-events: none`).
 * - A click on the page behind the panel closes it: over the inert page the click lands
 *   on an ancestor of the overlay node (the scroll container), never inside the panel or
 *   a popup portaled elsewhere.
 * - Everything beside the path from that node up to `body` is `inert` — the page and
 *   chrome can't be reached, but the scroll container (an ancestor) still scrolls. Only
 *   nodes this set are restored. DOM property: React 18 has no `inert` prop.
 * Focus returns to the trigger after unmount, once PF's trap
 * (`returnFocusOnDeactivate: false`) has let go.
 */
function useOverlayModality(
  enabled: boolean,
  isExpanded: boolean,
  isMounted: boolean,
  onClose: () => void,
) {
  const [portalNode] = useState(() =>
    typeof document === 'undefined' ? null : document.createElement('div'),
  );
  const trigger = useRef<HTMLElement | null>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useLayoutEffect(() => {
    if (!enabled || !portalNode) {
      return undefined;
    }
    return () => portalNode.remove();
  }, [enabled, portalNode]);

  useLayoutEffect(() => {
    if (!enabled || !isExpanded || !portalNode) {
      return undefined;
    }
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body && !portalNode.contains(active)) {
      trigger.current = active;
    }
    // No focused trigger (Safari / Firefox don't focus a clicked button): start from the
    // page content under the viewport center instead.
    getScrollContainer(
      // `elementFromPoint` is absent outside a laid-out page (jsdom) → `document.body`.
      trigger.current ?? document.elementFromPoint?.(innerWidth / 2, innerHeight / 2) ?? null,
    ).appendChild(portalNode);

    const madeInert: HTMLElement[] = [];
    for (
      let el: Element = portalNode;
      el.parentElement && el !== document.body;
      el = el.parentElement
    ) {
      for (const sibling of Array.from(el.parentElement.children)) {
        if (sibling !== el && sibling instanceof HTMLElement && !sibling.inert) {
          sibling.inert = true;
          madeInert.push(sibling);
        }
      }
    }

    const onPageClick = (event: MouseEvent) => {
      if (event.target instanceof Node && event.target.contains(portalNode)) {
        close.current();
      }
    };
    document.addEventListener('click', onPageClick);

    return () => {
      document.removeEventListener('click', onPageClick);
      madeInert.forEach((el) => (el.inert = false));
    };
  }, [enabled, isExpanded, portalNode]);

  useEffect(() => {
    if (isMounted) {
      return;
    }
    const el = trigger.current;
    trigger.current = null;
    if (el?.isConnected) {
      el.focus();
    }
  }, [isMounted]);

  return portalNode;
}

export function LwDrawer({
  panelScope,
  panelRole = 'detail',
  panelContent,
  panelTitle,
  panelLabels,
  panelHead,
  panelDescription,
  panelDetails,
  panelFooter,
  panelLabel = 'Details',
  onPanelClose,
  panelCloseAriaLabel,
  panelProps,
  children,
  className,
  responsive,
  isExpanded,
  onTransitionEnd,
  ...rest
}: LwDrawerProps) {
  const bp = useLwBreakpoint();
  const inline = Boolean(responsive && isBreakpointAtLeast(bp, responsive.inline ?? '2xl'));
  const pageOverlay = panelScope === 'page' && !inline;
  const overlayState = useLwDrawerOverlay({
    isExpanded: pageOverlay && Boolean(isExpanded),
    onClose: onPanelClose ?? noop,
  });
  const portalNode = useOverlayModality(
    pageOverlay,
    Boolean(isExpanded),
    overlayState.isOverlayMounted,
    onPanelClose ?? noop,
  );
  const headId = toSelectorSafeId(useId());

  // Overlay: keep the last open panel on screen while it slides out, so callers can
  // clear their selection on close without the panel emptying mid-transition.
  const builtHead =
    panelHead ??
    (panelTitle != null ? (
      <div className='lw-c-drawer__title'>
        <LwTitle headingLevel='h2' size={DRAWER_TITLE_SIZE}>
          {panelTitle}
        </LwTitle>
        {panelLabels}
      </div>
    ) : null);
  const openPanel = {
    panelHead: builtHead,
    panelDescription,
    panelDetails,
    panelContent,
    panelFooter,
  };
  const lastOpenPanel = useRef(openPanel);
  if (isExpanded) {
    lastOpenPanel.current = openPanel;
  }
  const shownPanel = pageOverlay && !isExpanded ? lastOpenPanel.current : openPanel;

  const drawerProps = mergeComponentProps(getLwDrawerDefaults(), {
    ...rest,
    isExpanded: pageOverlay ? overlayState.isOverlayExpanded : isExpanded,
    isInline: inline,
    className: mergeClassNames('lw-c-drawer', className),
  });

  const headNode =
    pageOverlay || shownPanel.panelHead != null || onPanelClose ? (
      <DrawerHead>
        {pageOverlay ? (
          // Dialog label + initial focus target (focusable, not in the tab order).
          <div id={headId} tabIndex={-1}>
            {shownPanel.panelHead ?? <span className='pf-v6-screen-reader'>{panelLabel}</span>}
          </div>
        ) : (
          shownPanel.panelHead
        )}
        {onPanelClose ? (
          <DrawerActions>
            <DrawerCloseButton
              onClose={onPanelClose}
              // Lightwell icon-button dialect; chrome's plain-button radius token is 6px.
              buttonProps={{ isCircle: true }}
              {...(panelCloseAriaLabel ? { 'aria-label': panelCloseAriaLabel } : {})}
            />
          </DrawerActions>
        ) : null}
      </DrawerHead>
    ) : null;

  const { focusTrap: callSiteFocusTrap, ...restPanelProps } = panelProps ?? {};
  const focusTrap = pageOverlay
    ? {
        enabled: true,
        elementToFocusOnExpand: `#${headId}`,
        'aria-labelledby': headId,
        ...callSiteFocusTrap,
      }
    : callSiteFocusTrap;

  const panel = (
    <DrawerPanelContent
      {...mergeComponentProps(getLwDrawerPanelDefaults(panelRole), {
        ...restPanelProps,
        focusTrap,
      })}
    >
      {headNode}
      {shownPanel.panelDescription != null ? (
        <DrawerPanelDescription>{shownPanel.panelDescription}</DrawerPanelDescription>
      ) : null}
      {shownPanel.panelDetails?.length ? (
        <DrawerPanelBody>
          <LwDescriptionList items={shownPanel.panelDetails} />
        </DrawerPanelBody>
      ) : null}
      {shownPanel.panelContent != null ? (
        <DrawerPanelBody>{shownPanel.panelContent}</DrawerPanelBody>
      ) : null}
      {shownPanel.panelFooter != null ? (
        <div className='lw-c-drawer__footer'>{shownPanel.panelFooter}</div>
      ) : null}
    </DrawerPanelContent>
  );

  if (pageOverlay) {
    const handleTransitionEnd = (event: TransitionEvent<HTMLDivElement>) => {
      overlayState.onOverlayTransitionEnd(event);
      onTransitionEnd?.(event);
    };

    return (
      <>
        {children}
        {overlayState.isOverlayMounted && portalNode
          ? createPortal(
              <>
                {/* Fades with the slide: stays mounted (isVisible false) until the panel is out. */}
                <Backdrop
                  className='lw-c-drawer__backdrop'
                  isVisible={overlayState.isOverlayExpanded}
                />
                <Drawer {...drawerProps} isViewport onTransitionEnd={handleTransitionEnd}>
                  <DrawerContent panelContent={panel} />
                </Drawer>
              </>,
              portalNode,
            )
          : null}
      </>
    );
  }

  return (
    <Drawer {...drawerProps} onTransitionEnd={onTransitionEnd}>
      <DrawerContent panelContent={panel}>
        <DrawerContentBody>{children}</DrawerContentBody>
      </DrawerContent>
    </Drawer>
  );
}

export default LwDrawer;
