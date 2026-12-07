import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { LwDrawer } from './drawer';

// JSDOM has no matchMedia → useLwBreakpoint returns 'lg' (desktop fallback), so
// `responsive={{ inline: 'lg' }}` puts the panel inline: the in-place drawer.
const INLINE = { inline: 'lg' } as const;

// ─── Core rendering (inline) ─────────────────────────────────────────────────

it('renders main content in DrawerContentBody', () => {
  render(
    <LwDrawer responsive={INLINE} isExpanded panelContent={<div>Panel</div>}>
      <div>Main content</div>
    </LwDrawer>,
  );

  expect(screen.getByText('Main content')).toBeInTheDocument();
});

it('renders panel content in DrawerPanelBody', () => {
  render(
    <LwDrawer responsive={INLINE} isExpanded panelContent={<div>Filter form</div>}>
      <div>Table</div>
    </LwDrawer>,
  );

  expect(screen.getByText('Filter form')).toBeInTheDocument();
});

it('renders DrawerHead with panelHead content', () => {
  render(
    <LwDrawer
      responsive={INLINE}
      isExpanded
      panelContent={<div>Body</div>}
      panelHead={<span>Filters</span>}
    >
      <div>Main</div>
    </LwDrawer>,
  );

  expect(screen.getByText('Filters')).toBeInTheDocument();
});

it('renders DrawerCloseButton when onPanelClose is provided', () => {
  render(
    <LwDrawer responsive={INLINE} isExpanded panelContent={<div>Body</div>} onPanelClose={() => {}}>
      <div>Main</div>
    </LwDrawer>,
  );

  expect(screen.getByRole('button', { name: 'Close drawer panel' })).toBeInTheDocument();
});

it('calls onPanelClose when close button is clicked', async () => {
  const user = userEvent.setup();
  const handleClose = jest.fn();

  render(
    <LwDrawer
      responsive={INLINE}
      isExpanded
      panelContent={<div>Body</div>}
      onPanelClose={handleClose}
    >
      <div>Main</div>
    </LwDrawer>,
  );

  await user.click(screen.getByRole('button', { name: 'Close drawer panel' }));
  expect(handleClose).toHaveBeenCalledTimes(1);
});

it('uses custom panelCloseAriaLabel', () => {
  render(
    <LwDrawer
      responsive={INLINE}
      isExpanded
      panelContent={<div>Body</div>}
      onPanelClose={() => {}}
      panelCloseAriaLabel='Close filters'
    >
      <div>Main</div>
    </LwDrawer>,
  );

  expect(screen.getByRole('button', { name: 'Close filters' })).toBeInTheDocument();
});

it('does not render DrawerHead when neither panelHead nor onPanelClose is set', () => {
  const { container } = render(
    <LwDrawer responsive={INLINE} isExpanded panelContent={<div>Body</div>}>
      <div>Main</div>
    </LwDrawer>,
  );

  expect(container.querySelector('.pf-v6-c-drawer__head')).not.toBeInTheDocument();
});

it('renders panelDetails as a description list in its own body section, before panelContent', () => {
  const { container } = render(
    <LwDrawer
      responsive={INLINE}
      isExpanded
      panelDetails={[{ term: 'Your version', description: '1.2.3' }]}
      panelContent={<div>Table</div>}
    >
      <div>Main</div>
    </LwDrawer>,
  );

  const bodies = container.querySelectorAll('.pf-v6-c-drawer__panel .pf-v6-c-drawer__body');
  expect(bodies[0].querySelector('.pf-v6-c-description-list')).toHaveTextContent(
    'Your version1.2.3',
  );
  expect(bodies[1]).toHaveTextContent('Table');
});

it('renders no body section for an absent panelContent', () => {
  const { container } = render(
    <LwDrawer responsive={INLINE} isExpanded panelDetails={[{ term: 'Term', description: 'x' }]}>
      <div>Main</div>
    </LwDrawer>,
  );

  expect(container.querySelectorAll('.pf-v6-c-drawer__panel .pf-v6-c-drawer__body')).toHaveLength(
    1,
  );
});

// ─── Class & passthrough ─────────────────────────────────────────────────────

it('renders lw-c-drawer class on the Drawer root', () => {
  const { container } = render(
    <LwDrawer responsive={INLINE} isExpanded panelContent={<div>Body</div>}>
      <div>Main</div>
    </LwDrawer>,
  );

  expect(container.querySelector('.lw-c-drawer')).toBeInTheDocument();
});

it('merges call-site className', () => {
  const { container } = render(
    <LwDrawer
      responsive={INLINE}
      isExpanded
      panelContent={<div>Body</div>}
      className='custom-drawer'
    >
      <div>Main</div>
    </LwDrawer>,
  );

  const drawer = container.querySelector('.lw-c-drawer');
  expect(drawer).toHaveClass('custom-drawer');
});

it('sits inline at responsive.inline and forwards PF Drawer props (position)', () => {
  const { container } = render(
    <LwDrawer responsive={INLINE} isExpanded position='start' panelContent={<div>Panel</div>}>
      <div>Main</div>
    </LwDrawer>,
  );

  const drawer = container.querySelector('.pf-v6-c-drawer');
  expect(drawer).toHaveClass('pf-m-inline');
  expect(drawer).toHaveClass('pf-m-panel-left');
});

it('renders collapsed when isExpanded is false', () => {
  const { container } = render(
    <LwDrawer responsive={INLINE} isExpanded={false} panelContent={<div>Panel</div>}>
      <div>Main</div>
    </LwDrawer>,
  );

  const drawer = container.querySelector('.pf-v6-c-drawer');
  expect(drawer).not.toHaveClass('pf-m-expanded');
});

it('renders expanded when isExpanded is true', () => {
  const { container } = render(
    <LwDrawer responsive={INLINE} isExpanded panelContent={<div>Panel</div>}>
      <div>Main</div>
    </LwDrawer>,
  );

  const drawer = container.querySelector('.pf-v6-c-drawer');
  expect(drawer).toHaveClass('pf-m-expanded');
});

// ─── Config defaults ─────────────────────────────────────────────────────────

it('applies isPill config default (pf-m-pill class)', () => {
  const { container } = render(
    <LwDrawer responsive={INLINE} isExpanded panelContent={<div>Body</div>}>
      <div>Main</div>
    </LwDrawer>,
  );

  const drawer = container.querySelector('.pf-v6-c-drawer');
  expect(drawer).toHaveClass('pf-m-pill');
});

it('applies isResizable default on DrawerPanelContent', () => {
  const { container } = render(
    <LwDrawer responsive={INLINE} isExpanded panelContent={<div>Body</div>}>
      <div>Main</div>
    </LwDrawer>,
  );

  expect(container.querySelector('.pf-v6-c-drawer__splitter')).toBeInTheDocument();
});

it('allows call-site panelProps to disable isResizable', () => {
  const { container } = render(
    <LwDrawer
      responsive={INLINE}
      isExpanded
      panelContent={<div>Body</div>}
      panelProps={{ isResizable: false }}
    >
      <div>Main</div>
    </LwDrawer>,
  );

  expect(container.querySelector('.pf-v6-c-drawer__splitter')).not.toBeInTheDocument();
});

// ─── Overlay scope ───────────────────────────────────────────────────────────
// Below `responsive.inline` a panel overlays. Unset scope: PF's in-place drawer over
// its own children. `panelScope='page'`: the page overlay.

it('overlays its own children in place when panelScope is unset', async () => {
  const { container } = render(
    <LwDrawer isExpanded responsive={{}} panelContent={<div>Panel</div>} onPanelClose={() => {}}>
      <div>Main</div>
    </LwDrawer>,
  );

  const drawer = container.querySelector('.pf-v6-c-drawer');
  expect(drawer).not.toBeNull();
  expect(drawer).not.toHaveClass('pf-m-viewport');
  expect(drawer).not.toHaveClass('pf-m-inline');
  expect(drawer).toHaveClass('pf-m-expanded');
  expect(container).toContainElement(screen.getByText('Panel'));
  expect(container).toContainElement(screen.getByText('Main'));
  expect(document.querySelector('.pf-v6-c-backdrop')).toBeNull();
  expect(screen.getByText('Main').closest('[inert]')).toBeNull();
});

it('sits inline at responsive.inline when panelScope is unset', () => {
  const { container } = render(
    <LwDrawer isExpanded responsive={INLINE} panelContent={<div>Panel</div>}>
      <div>Main</div>
    </LwDrawer>,
  );

  expect(container.querySelector('.pf-v6-c-drawer')).toHaveClass('pf-m-inline');
});

const expectOverlay = async (container: HTMLElement) => {
  const panel = await screen.findByText('Panel');
  expect(container.contains(panel)).toBe(false);
  expect(panel.closest('.pf-v6-c-drawer')).toHaveClass('pf-m-viewport');
  expect(container.querySelector('.pf-v6-c-drawer')).toBeNull();
};

it('overlays below responsive.inline (default 2xl, at an lg viewport)', async () => {
  const { container } = render(
    <LwDrawer panelScope='page' isExpanded responsive={{}} panelContent={<div>Panel</div>}>
      <div>Main</div>
    </LwDrawer>,
  );

  await expectOverlay(container);
});

it('overlays below a custom inline breakpoint', async () => {
  const { container } = render(
    <LwDrawer
      panelScope='page'
      isExpanded
      responsive={{ inline: 'xl' }}
      panelContent={<div>Panel</div>}
    >
      <div>Main</div>
    </LwDrawer>,
  );

  await expectOverlay(container);
});

it('stays reachable as an overlay below every breakpoint', async () => {
  // No breakpoint matches — a viewport narrower than `sm` (36rem).
  const matchMedia = window.matchMedia;
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn(() => ({
      matches: false,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    })),
  });

  const { container } = render(
    <LwDrawer panelScope='page' isExpanded responsive={{}} panelContent={<div>Panel</div>}>
      <div>Main</div>
    </LwDrawer>,
  );

  // There is no breakpoint that forces the panel closed; `isExpanded` always wins.
  await expectOverlay(container);
  Object.defineProperty(window, 'matchMedia', { writable: true, value: matchMedia });
});

it('sizes the panel by panelRole, not by mode', async () => {
  const { container } = render(
    <LwDrawer responsive={INLINE} panelRole='filter' isExpanded panelContent={<div>Panel</div>}>
      <div>Main</div>
    </LwDrawer>,
  );
  const inline = container.querySelector<HTMLElement>('.pf-v6-c-drawer__panel');
  expect(inline?.getAttribute('style')).toContain('260px');

  render(
    <LwDrawer
      panelScope='page'
      panelRole='filter'
      isExpanded
      panelContent={<div>Overlay panel</div>}
    >
      <div>Main</div>
    </LwDrawer>,
  );
  const overlay = (await screen.findByText('Overlay panel')).closest<HTMLElement>(
    '.pf-v6-c-drawer__panel',
  );
  expect(overlay?.getAttribute('style')).toContain('260px');
});

// ─── Overlay ─────────────────────────────────────────────────────────────────

describe('page overlay (panelScope="page")', () => {
  it('renders children in place, without a drawer around them', () => {
    const { container } = render(
      <LwDrawer panelScope='page' isExpanded={false} panelContent={<div>Panel</div>}>
        <div>Main content</div>
      </LwDrawer>,
    );

    expect(screen.getByText('Main content')).toBeInTheDocument();
    expect(container.querySelector('.pf-v6-c-drawer')).toBeNull();
    expect(screen.queryByText('Panel')).not.toBeInTheDocument();
  });

  it('portals the open panel to document.body on a backdrop', async () => {
    const { container } = render(
      <LwDrawer
        panelScope='page'
        isExpanded
        panelContent={<div>Panel</div>}
        onPanelClose={() => {}}
      >
        <div>Main content</div>
      </LwDrawer>,
    );

    const panel = await screen.findByText('Panel');
    expect(container.contains(panel)).toBe(false);
    // PF viewport drawer: the backdrop is a sibling, not a wrapper.
    const drawer = panel.closest('.pf-v6-c-drawer');
    expect(drawer).toHaveClass('pf-m-viewport');
    expect(panel.closest('.pf-v6-c-backdrop')).toBeNull();
    expect(drawer?.previousElementSibling).toHaveClass('pf-v6-c-backdrop');
  });

  it('closes on backdrop click, Escape, and the close button', async () => {
    const user = userEvent.setup();
    const handleClose = jest.fn();
    render(
      <LwDrawer
        panelScope='page'
        isExpanded
        panelContent={<div>Panel</div>}
        onPanelClose={handleClose}
      >
        <div>Main content</div>
      </LwDrawer>,
    );

    await screen.findByText('Panel');
    await user.click(document.querySelector('.pf-v6-c-backdrop') as HTMLElement);
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Close drawer panel' }));

    expect(handleClose).toHaveBeenCalledTimes(3);
  });

  it('renders panelDescription between the head and the body', async () => {
    render(
      <LwDrawer
        panelScope='page'
        isExpanded
        panelHead={<h2>Head</h2>}
        panelDescription='Summary'
        panelContent={<div>Panel</div>}
      >
        <div>Main</div>
      </LwDrawer>,
    );

    const description = (await screen.findByText('Summary')).closest(
      '.pf-v6-c-drawer__description',
    );
    expect(description?.previousElementSibling).toHaveClass('pf-v6-c-drawer__head');
    expect(description?.nextElementSibling).toHaveClass('pf-v6-c-drawer__body');
  });

  it('applies the standard overlay panel (glass, resizable) and renders panelFooter last', async () => {
    render(
      <LwDrawer
        panelScope='page'
        isExpanded
        panelContent={<div>Panel</div>}
        panelFooter={<button>Save</button>}
      >
        <div>Main</div>
      </LwDrawer>,
    );

    const footer = (await screen.findByRole('button', { name: 'Save' })).parentElement;
    expect(footer).toHaveClass('lw-c-drawer__footer');
    expect(footer?.previousElementSibling).toHaveClass('pf-v6-c-drawer__body');
    const panel = footer?.closest('.pf-v6-c-drawer__panel');
    expect(panel).toHaveClass('pf-m-glass');
    expect(panel).toHaveClass('pf-m-resizable');
  });

  it('renders a circle close button', async () => {
    render(
      <LwDrawer
        panelScope='page'
        isExpanded
        panelContent={<div>Panel</div>}
        onPanelClose={() => {}}
      >
        <div>Main</div>
      </LwDrawer>,
    );

    expect(await screen.findByRole('button', { name: 'Close drawer panel' })).toHaveClass(
      'pf-m-circle',
    );
  });

  it('does not close when clicking inside the panel', async () => {
    const user = userEvent.setup();
    const handleClose = jest.fn();
    render(
      <LwDrawer
        panelScope='page'
        isExpanded
        panelContent={<div>Panel</div>}
        onPanelClose={handleClose}
      >
        <div>Main content</div>
      </LwDrawer>,
    );

    await user.click(await screen.findByText('Panel'));
    expect(handleClose).not.toHaveBeenCalled();
  });

  it('keeps the last panel content while closing', async () => {
    const { rerender } = render(
      <LwDrawer panelScope='page' isExpanded panelContent={<div>Package A</div>}>
        <div>Main</div>
      </LwDrawer>,
    );
    await screen.findByText('Package A');

    rerender(
      <LwDrawer panelScope='page' isExpanded={false} panelContent={null}>
        <div>Main</div>
      </LwDrawer>,
    );

    expect(screen.getByText('Package A')).toBeInTheDocument();
  });

  it('is a dialog labelled by the head, which is the initial focus target', async () => {
    render(
      <LwDrawer
        panelScope='page'
        isExpanded
        panelHead={<h2>Package A</h2>}
        panelContent={<div>Panel</div>}
      >
        <div>Main</div>
      </LwDrawer>,
    );

    const dialog = await screen.findByRole('dialog', { name: 'Package A' });
    const head = screen.getByText('Package A').parentElement as HTMLElement;
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-labelledby', head.id);
    expect(head).toHaveAttribute('tabindex', '-1');
    expect(document.querySelector(`#${head.id}`)).toBe(head);
  });

  it('labels the dialog with panelLabel when there is no head', async () => {
    render(
      <LwDrawer
        panelScope='page'
        isExpanded
        panelLabel='Package details'
        panelContent={<div>Panel</div>}
      >
        <div>Main</div>
      </LwDrawer>,
    );

    expect(await screen.findByRole('dialog', { name: 'Package details' })).toBeInTheDocument();
  });

  it('lets panelProps.focusTrap override the defaults', async () => {
    render(
      <LwDrawer
        panelScope='page'
        isExpanded
        panelContent={<div>Panel</div>}
        panelProps={{ focusTrap: { enabled: false } }}
      >
        <div>Main</div>
      </LwDrawer>,
    );

    await screen.findByText('Panel');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('makes the rest of body inert while open, and only what it changed', async () => {
    const outside = document.body.appendChild(document.createElement('div'));
    const alreadyInert = document.body.appendChild(document.createElement('div'));
    alreadyInert.inert = true;

    const { container, rerender } = render(
      <LwDrawer panelScope='page' isExpanded panelContent={<div>Panel</div>}>
        <div>Main</div>
      </LwDrawer>,
    );
    const panel = await screen.findByText('Panel');
    const portalNode = [...document.body.children].find((el) => el.contains(panel)) as HTMLElement;

    expect(container.inert).toBe(true);
    expect(outside.inert).toBe(true);
    expect(portalNode.inert).toBeFalsy();

    rerender(
      <LwDrawer panelScope='page' isExpanded={false} panelContent={<div>Panel</div>}>
        <div>Main</div>
      </LwDrawer>,
    );

    expect(container.inert).toBe(false);
    expect(outside.inert).toBe(false);
    expect(alreadyInert.inert).toBe(true);
    outside.remove();
    alreadyInert.remove();
  });

  it('returns focus to the trigger once the panel is gone', async () => {
    const Harness = ({ isExpanded }: { isExpanded: boolean }) => (
      <LwDrawer panelScope='page' isExpanded={isExpanded} panelContent={<div>Panel</div>}>
        <button>Open</button>
      </LwDrawer>
    );
    const { rerender } = render(<Harness isExpanded={false} />);
    const trigger = screen.getByRole('button', { name: 'Open' });
    trigger.focus();

    rerender(<Harness isExpanded />);
    (await screen.findByText('Panel')).closest<HTMLElement>('[tabindex]')?.focus();
    rerender(<Harness isExpanded={false} />);

    await waitFor(() => expect(screen.queryByText('Panel')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });
});
