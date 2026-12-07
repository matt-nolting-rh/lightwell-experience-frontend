import { render, screen } from '@testing-library/react';

import { LwModal } from './modal';

it('builds header, body and footer from the slots, labelled by the heading', () => {
  render(
    <LwModal
      isOpen
      onClose={jest.fn()}
      hasHeader='Notification preferences'
      hasDescription='Receive email alerts.'
      hasBody={<p>Body</p>}
      hasFooter={<button>Save</button>}
    />,
  );

  const dialog = screen.getByRole('dialog', { name: 'Notification preferences' });
  expect(dialog).toHaveClass('lw-c-modal');
  expect(screen.getByText('Receive email alerts.')).toBeInTheDocument();
  expect(screen.getByText('Body').closest('.pf-v6-c-modal-box__body')).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Save' }).closest('.pf-v6-c-modal-box__footer'),
  ).toBeInTheDocument();
});

it('opens at the top, medium, by default; the call site can widen it', () => {
  const { rerender } = render(
    <LwModal isOpen onClose={jest.fn()} hasHeader='Title' hasBody='Body' />,
  );
  expect(screen.getByRole('dialog')).toHaveClass('pf-m-align-top');
  expect(screen.getByRole('dialog')).toHaveClass('pf-m-md');

  rerender(<LwModal isOpen onClose={jest.fn()} variant='large' hasHeader='Title' hasBody='Body' />);
  expect(screen.getByRole('dialog')).toHaveClass('pf-m-lg');
});

it('lets children pass through in place of the slots', () => {
  render(
    <LwModal isOpen onClose={jest.fn()} aria-label='Custom' hasHeader='Ignored'>
      <p>Custom interior</p>
    </LwModal>,
  );

  expect(screen.getByRole('dialog', { name: 'Custom' })).toBeInTheDocument();
  expect(screen.getByText('Custom interior')).toBeInTheDocument();
  expect(screen.queryByText('Ignored')).not.toBeInTheDocument();
});
