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
import { useLwDrawerOverlay } from './useLwDrawerOverlay';
import './drawer.css';

/** Responsive drawer behavior — breakpoint-driven panel mode.
 * Breakpoint values come from `lwBreakpoints` in `components.config.ts`. */
export type LwDrawerResponsiveConfig = {
  /** Panel becomes inline (push content) at and above this breakpoint.
   * Below it, the panel overlays — PF's overlay mode floats over content
   * rather than squeezing it, so it works at any viewport width down to
   * phone-narrow; there's no width below which the panel can't render.
   * Default: `'2xl'`. */
  inline?: LwBreakpointKey;
};

type LwDrawerOwnedProps = {
  /**
   * Overlay the page (default). PF viewport drawer: a `Backdrop` and an `isViewport`
   * `Drawer` as siblings, portaled to a node in the page's scroll container (PF places the viewport drawer
   * after `Page`; the portal gets it there from inside a page, clear of ancestors whose
   * transform / filter would trap `position: fixed`). `children` render in place with
   * no drawer around them. Escape, the close button, and a click on the page behind call `onPanelClose`; the wheel passes through to the page. Pass `false` for an in-place drawer — the panel
   * shares a `Drawer` with `children` (inline or PF overlay, see `responsive`).
   */
  overlay?: boolean;
  /** Content for the drawer panel body (e.g. filter form, detail view). */
  panelContent: ReactNode;
  /** Optional content in the drawer panel head (e.g. title, subtitle).
   * When provided (or `onPanelClose` is set), renders a `DrawerHead`. With `overlay`,
   * the head always renders: it is the dialog's label and initial focus target. */
  panelHead?: ReactNode;
  /** Optional PF `DrawerPanelDescription` between the head and the body. */
  panelDescription?: ReactNode;
  /** Optional actions region pinned to the bottom of the panel, below the body. */
  panelFooter?: ReactNode;
  /** Screen-reader dialog label used with `overlay` when there is no `panelHead`.
   * Default: `'Details'`. */
  panelLabel?: string;
  /** Close handler — renders `DrawerCloseButton` in `DrawerHead` when provided. */
  onPanelClose?: () => void;
  /** Aria label for the close button. Default: `'Close drawer panel'` (PF default). */
  panelCloseAriaLabel?: string;
  /** PF `DrawerPanelContent` passthrough. Defaults (glass, resizable, sizes) come per mode
   * from `drawerPanel` in `components.config.ts`; overriding them breaks the standard
   * Lightwell drawer, so pass domain props (`id`, `resizeAriaLabel`) only.
   * With `overlay`, `focusTrap` defaults to enabled, focusing and labelled by the head;
   * fields passed here override those defaults. */
  panelProps?: Omit<DrawerPanelContentProps, 'children'>;
  /** Main content — rendered inside `DrawerContentBody`. */
  children?: ReactNode;
  /**
   * Responsive drawer behavior (in-place drawers only — ignored when `overlay`). When set,
   * the primitive reads the current
   * viewport breakpoint and automatically:
   *   - **Overlays** below `responsive.inline` (default `'2xl'`)
   *   - Goes **inline** at and above `responsive.inline`
   *
   * The panel is reachable at every viewport width — there's no breakpoint
   * where it's hidden or forced closed. `isExpanded` from the call site is
   * always respected. `isInline` from the call site is overridden when
   * responsive is active.
   */
  responsive?: LwDrawerResponsiveConfig;
};

/** Owned slots + PF `Drawer` passthrough (isExpanded, isInline, isPill, position, etc.). */
export type LwDrawerProps = LwDrawerOwnedProps & Omit<DrawerProps, 'children'>;

/**
 * Kit **primitive** — configured PF `Drawer`.
 *
 * Root = PF `Drawer`. Secondary PF pieces (`DrawerContent`, `DrawerPanelContent`,
 * `DrawerHead`, `DrawerActions`, `DrawerCloseButton`, `DrawerPanelBody`,
 * `DrawerContentBody`) stay inside the harness — not separate primitives.
 *
 * Defaults (config cascade, `components.config.ts`):
 *   - `drawer` → `isPill`
 *   - `drawerPanel.overlay` / `drawerPanel.inPlace` → glass, resizable, sizes
 *   - circle close button (`isCircle`)
 *
 * Modes:
 *   - `overlay` (default) → PF viewport drawer + sibling `Backdrop`, portaled into the page's scroll container.
 *     Modal: the rest of `body` is `inert` while open, the panel traps focus (starting
 *     on the head), and focus returns to the trigger once the panel is gone.
 *   - `overlay={false}` → in-place drawer; `responsive` → viewport-driven overlay / inline
 *
 * Composition:
 *   - `children` → main content (`DrawerContentBody` in place; as-is with `overlay`)
 *   - `panelContent` → panel body (`DrawerPanelBody`)
 *   - `panelHead` / `onPanelClose` → panel header (`DrawerHead` + `DrawerCloseButton`)
 *   - `panelDescription` → `DrawerPanelDescription` under the head
 *   - `panelFooter` → actions pinned to the bottom of the panel
 *   - `responsive` → viewport-driven overlay / inline
 */
const noop = () => undefined;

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
      trigger.current ?? document.elementFromPoint(innerWidth / 2, innerHeight / 2),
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
  overlay = true,
  panelContent,
  panelHead,
  panelDescription,
  panelFooter,
  panelLabel = 'Details',
  onPanelClose,
  panelCloseAriaLabel,
  panelProps,
  children,
  className,
  responsive,
  isExpanded,
  isInline,
  onTransitionEnd,
  ...rest
}: LwDrawerProps) {
  const bp = useLwBreakpoint();
  const overlayState = useLwDrawerOverlay({
    isExpanded: overlay && Boolean(isExpanded),
    onClose: onPanelClose ?? noop,
  });
  const portalNode = useOverlayModality(
    overlay,
    Boolean(isExpanded),
    overlayState.isOverlayMounted,
    onPanelClose ?? noop,
  );
  const headId = toSelectorSafeId(useId());

  // Overlay: keep the last open panel on screen while it slides out, so callers can
  // clear their selection on close without the panel emptying mid-transition.
  const openPanel = { panelHead, panelDescription, panelContent, panelFooter };
  const lastOpenPanel = useRef(openPanel);
  if (isExpanded) {
    lastOpenPanel.current = openPanel;
  }
  const shownPanel = overlay && !isExpanded ? lastOpenPanel.current : openPanel;

  const effectiveExpanded = isExpanded;
  let effectiveInline = isInline;

  if (responsive) {
    const inlineAt = responsive.inline ?? '2xl';
    effectiveInline = isBreakpointAtLeast(bp, inlineAt);
  }

  const drawerProps = mergeComponentProps(getLwDrawerDefaults(), {
    ...rest,
    isExpanded: overlay ? overlayState.isOverlayExpanded : effectiveExpanded,
    isInline: overlay ? false : effectiveInline,
    className: mergeClassNames('lw-c-drawer', className),
  });

  const headNode =
    overlay || shownPanel.panelHead != null || onPanelClose ? (
      <DrawerHead>
        {overlay ? (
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
  const focusTrap = overlay
    ? {
        enabled: true,
        elementToFocusOnExpand: `#${headId}`,
        'aria-labelledby': headId,
        ...callSiteFocusTrap,
      }
    : callSiteFocusTrap;

  const panel = (
    <DrawerPanelContent
      {...mergeComponentProps(getLwDrawerPanelDefaults(overlay ? 'overlay' : 'inPlace'), {
        ...restPanelProps,
        focusTrap,
      })}
    >
      {headNode}
      {shownPanel.panelDescription != null ? (
        <DrawerPanelDescription>{shownPanel.panelDescription}</DrawerPanelDescription>
      ) : null}
      <DrawerPanelBody>{shownPanel.panelContent}</DrawerPanelBody>
      {shownPanel.panelFooter != null ? (
        <div className='lw-c-drawer__footer'>{shownPanel.panelFooter}</div>
      ) : null}
    </DrawerPanelContent>
  );

  if (overlay) {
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
