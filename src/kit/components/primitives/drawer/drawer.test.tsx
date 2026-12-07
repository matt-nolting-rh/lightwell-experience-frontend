import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { LwDrawer } from './drawer';

// ─── Core rendering ──────────────────────────────────────────────────────────

it('renders main content in DrawerContentBody', () => {
  render(
    <LwDrawer overlay={false} isExpanded panelContent={<div>Panel</div>}>
      <div>Main content</div>
    </LwDrawer>,
  );

  expect(screen.getByText('Main content')).toBeInTheDocument();
});

it('renders panel content in DrawerPanelBody', () => {
  render(
    <LwDrawer overlay={false} isExpanded panelContent={<div>Filter form</div>}>
      <div>Table</div>
    </LwDrawer>,
  );

  expect(screen.getByText('Filter form')).toBeInTheDocument();
});

it('renders DrawerHead with panelHead content', () => {
  render(
    <LwDrawer
      overlay={false}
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
    <LwDrawer overlay={false} isExpanded panelContent={<div>Body</div>} onPanelClose={() => {}}>
      <div>Main</div>
    </LwDrawer>,
  );

  expect(screen.getByRole('button', { name: 'Close drawer panel' })).toBeInTheDocument();
});

it('calls onPanelClose when close button is clicked', async () => {
  const user = userEvent.setup();
  const handleClose = jest.fn();

  render(
    <LwDrawer overlay={false} isExpanded panelContent={<div>Body</div>} onPanelClose={handleClose}>
      <div>Main</div>
    </LwDrawer>,
  );

  await user.click(screen.getByRole('button', { name: 'Close drawer panel' }));
  expect(handleClose).toHaveBeenCalledTimes(1);
});

it('uses custom panelCloseAriaLabel', () => {
  render(
    <LwDrawer
      overlay={false}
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
    <LwDrawer overlay={false} isExpanded panelContent={<div>Body</div>}>
      <div>Main</div>
    </LwDrawer>,
  );

  expect(container.querySelector('.pf-v6-c-drawer__head')).not.toBeInTheDocument();
});

// ─── Class & passthrough ─────────────────────────────────────────────────────

it('renders lw-c-drawer class on the Drawer root', () => {
  const { container } = render(
    <LwDrawer overlay={false} isExpanded panelContent={<div>Body</div>}>
      <div>Main</div>
    </LwDrawer>,
  );

  expect(container.querySelector('.lw-c-drawer')).toBeInTheDocument();
});

it('merges call-site className', () => {
  const { container } = render(
    <LwDrawer overlay={false} isExpanded panelContent={<div>Body</div>} className='custom-drawer'>
      <div>Main</div>
    </LwDrawer>,
  );

  const drawer = container.querySelector('.lw-c-drawer');
  expect(drawer).toHaveClass('custom-drawer');
});

it('forwards PF Drawer props (isInline, position)', () => {
  const { container } = render(
    <LwDrawer overlay={false} isExpanded isInline position='start' panelContent={<div>Panel</div>}>
      <div>Main</div>
    </LwDrawer>,
  );

  const drawer = container.querySelector('.pf-v6-c-drawer');
  expect(drawer).toHaveClass('pf-m-inline');
  expect(drawer).toHaveClass('pf-m-panel-left');
});

it('renders collapsed when isExpanded is false', () => {
  const { container } = render(
    <LwDrawer overlay={false} isExpanded={false} panelContent={<div>Panel</div>}>
      <div>Main</div>
    </LwDrawer>,
  );

  const drawer = container.querySelector('.pf-v6-c-drawer');
  expect(drawer).not.toHaveClass('pf-m-expanded');
});

it('renders expanded when isExpanded is true', () => {
  const { container } = render(
    <LwDrawer overlay={false} isExpanded panelContent={<div>Panel</div>}>
      <div>Main</div>
    </LwDrawer>,
  );

  const drawer = container.querySelector('.pf-v6-c-drawer');
  expect(drawer).toHaveClass('pf-m-expanded');
});

// ─── Config defaults ─────────────────────────────────────────────────────────

it('applies isPill config default (pf-m-pill class)', () => {
  const { container } = render(
    <LwDrawer overlay={false} isExpanded panelContent={<div>Body</div>}>
      <div>Main</div>
    </LwDrawer>,
  );

  const drawer = container.querySelector('.pf-v6-c-drawer');
  expect(drawer).toHaveClass('pf-m-pill');
});

it('applies isResizable default on DrawerPanelContent', () => {
  const { container } = render(
    <LwDrawer overlay={false} isExpanded panelContent={<div>Body</div>}>
      <div>Main</div>
    </LwDrawer>,
  );

  expect(container.querySelector('.pf-v6-c-drawer__splitter')).toBeInTheDocument();
});

it('allows call-site panelProps to disable isResizable', () => {
  const { container } = render(
    <LwDrawer
      overlay={false}
      isExpanded
      panelContent={<div>Body</div>}
      panelProps={{ isResizable: false }}
    >
      <div>Main</div>
    </LwDrawer>,
  );

  expect(container.querySelector('.pf-v6-c-drawer__splitter')).not.toBeInTheDocument();
});

// ─── Responsive behavior ─────────────────────────────────────────────────────
// JSDOM has no matchMedia → useLwBreakpoint returns 'lg' (desktop fallback).
// Default inline breakpoint is '2xl', so at lg the drawer is overlay, not inline.

it('responsive: overlay (not inline) at lg viewport with default config', () => {
  const { container } = render(
    <LwDrawer overlay={false} isExpanded responsive={{}} panelContent={<div>Panel</div>}>
      <div>Main</div>
    </LwDrawer>,
  );

  const drawer = container.querySelector('.pf-v6-c-drawer');
  expect(drawer).not.toHaveClass('pf-m-inline');
  expect(drawer).toHaveClass('pf-m-expanded');
});

it('responsive: inline when inline breakpoint is explicitly set to lg', () => {
  const { container } = render(
    <LwDrawer
      overlay={false}
      isExpanded
      responsive={{ inline: 'lg' }}
      panelContent={<div>Panel</div>}
    >
      <div>Main</div>
    </LwDrawer>,
  );

  const drawer = container.querySelector('.pf-v6-c-drawer');
  expect(drawer).toHaveClass('pf-m-inline');
  expect(drawer).toHaveClass('pf-m-expanded');
});

it('responsive: overrides call-site isInline when responsive is active', () => {
  const { container } = render(
    <LwDrawer
      overlay={false}
      isExpanded
      isInline={true}
      responsive={{}}
      panelContent={<div>Panel</div>}
    >
      <div>Main</div>
    </LwDrawer>,
  );

  const drawer = container.querySelector('.pf-v6-c-drawer');
  // Call-site says isInline=true, but responsive overrides to false at lg < 2xl
  expect(drawer).not.toHaveClass('pf-m-inline');
});

it('responsive: respects isExpanded=false at lg viewport', () => {
  const { container } = render(
    <LwDrawer overlay={false} isExpanded={false} responsive={{}} panelContent={<div>Panel</div>}>
      <div>Main</div>
    </LwDrawer>,
  );

  const drawer = container.querySelector('.pf-v6-c-drawer');
  expect(drawer).not.toHaveClass('pf-m-expanded');
  expect(drawer).not.toHaveClass('pf-m-inline');
});

it('responsive: custom inline breakpoint above lg forces non-inline at lg viewport', () => {
  const { container } = render(
    <LwDrawer
      overlay={false}
      isExpanded
      responsive={{ inline: 'xl' }}
      panelContent={<div>Panel</div>}
    >
      <div>Main</div>
    </LwDrawer>,
  );

  const drawer = container.querySelector('.pf-v6-c-drawer');
  expect(drawer).not.toHaveClass('pf-m-inline');
  expect(drawer).toHaveClass('pf-m-expanded');
});

it('responsive: panel stays reachable (overlay, not forced closed) below every breakpoint', () => {
  // No breakpoint matches — simulates a viewport narrower than `sm` (36rem).
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn(() => ({
      matches: false,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    })),
  });

  const { container } = render(
    <LwDrawer overlay={false} isExpanded responsive={{}} panelContent={<div>Panel</div>}>
      <div>Main</div>
    </LwDrawer>,
  );

  const drawer = container.querySelector('.pf-v6-c-drawer');
  // Overlay (not inline) — but still expanded. There is no breakpoint that
  // forces the panel closed; `isExpanded` from the call site always wins.
  expect(drawer).toHaveClass('pf-m-expanded');
  expect(drawer).not.toHaveClass('pf-m-inline');
});

// ─── Overlay (default) ───────────────────────────────────────────────────────

describe('overlay (default)', () => {
  it('renders children in place, without a drawer around them', () => {
    const { container } = render(
      <LwDrawer isExpanded={false} panelContent={<div>Panel</div>}>
        <div>Main content</div>
      </LwDrawer>,
    );

    expect(screen.getByText('Main content')).toBeInTheDocument();
    expect(container.querySelector('.pf-v6-c-drawer')).toBeNull();
    expect(screen.queryByText('Panel')).not.toBeInTheDocument();
  });

  it('portals the open panel to document.body on a backdrop', async () => {
    const { container } = render(
      <LwDrawer isExpanded panelContent={<div>Panel</div>} onPanelClose={() => {}}>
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
      <LwDrawer isExpanded panelContent={<div>Panel</div>} onPanelClose={handleClose}>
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
      <LwDrawer isExpanded panelContent={<div>Panel</div>} panelFooter={<button>Save</button>}>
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
      <LwDrawer isExpanded panelContent={<div>Panel</div>} onPanelClose={() => {}}>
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
      <LwDrawer isExpanded panelContent={<div>Panel</div>} onPanelClose={handleClose}>
        <div>Main content</div>
      </LwDrawer>,
    );

    await user.click(await screen.findByText('Panel'));
    expect(handleClose).not.toHaveBeenCalled();
  });

  it('keeps the last panel content while closing', async () => {
    const { rerender } = render(
      <LwDrawer isExpanded panelContent={<div>Package A</div>}>
        <div>Main</div>
      </LwDrawer>,
    );
    await screen.findByText('Package A');

    rerender(
      <LwDrawer isExpanded={false} panelContent={null}>
        <div>Main</div>
      </LwDrawer>,
    );

    expect(screen.getByText('Package A')).toBeInTheDocument();
  });

  it('is a dialog labelled by the head, which is the initial focus target', async () => {
    render(
      <LwDrawer isExpanded panelHead={<h2>Package A</h2>} panelContent={<div>Panel</div>}>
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
      <LwDrawer isExpanded panelLabel='Package details' panelContent={<div>Panel</div>}>
        <div>Main</div>
      </LwDrawer>,
    );

    expect(await screen.findByRole('dialog', { name: 'Package details' })).toBeInTheDocument();
  });

  it('lets panelProps.focusTrap override the defaults', async () => {
    render(
      <LwDrawer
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
      <LwDrawer isExpanded panelContent={<div>Panel</div>}>
        <div>Main</div>
      </LwDrawer>,
    );
    const panel = await screen.findByText('Panel');
    const portalNode = [...document.body.children].find((el) => el.contains(panel)) as HTMLElement;

    expect(container.inert).toBe(true);
    expect(outside.inert).toBe(true);
    expect(portalNode.inert).toBeFalsy();

    rerender(
      <LwDrawer isExpanded={false} panelContent={<div>Panel</div>}>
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
      <LwDrawer isExpanded={isExpanded} panelContent={<div>Panel</div>}>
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
