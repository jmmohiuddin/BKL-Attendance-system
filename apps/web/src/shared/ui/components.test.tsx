import { useState } from 'react';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderUi } from '../../test/helpers.tsx';
import {
  Badge,
  Banner,
  Button,
  Checkbox,
  ConfirmDialog,
  DateInput,
  Dialog,
  EmptyState,
  ErrorBoundary,
  FreshnessBanner,
  FreshnessIndicator,
  IconButton,
  Pagination,
  RadioGroup,
  Select,
  SidePanel,
  Table,
  Tabs,
  TextField,
  useToast,
  type SortState,
} from './index.ts';

describe('Button and IconButton (DOC-010 §9, WCAG 4.1.2)', () => {
  it('busy buttons announce busy and ignore clicks', async () => {
    const onClick = vi.fn();
    renderUi(
      <Button variant="primary" busy onClick={onClick}>
        Save correction
      </Button>,
    );
    const button = screen.getByRole('button', { name: /Save correction/ });
    expect(button).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('icon buttons require and expose an accessible name', () => {
    renderUi(<IconButton icon="close" label="Close panel" />);
    expect(screen.getByRole('button', { name: 'Close panel' })).toBeInTheDocument();
  });
});

describe('form fields (DOC-010 §10)', () => {
  it('labels inputs, marks required with words and links errors', () => {
    renderUi(
      <TextField label="Display name" required error="Enter a name" hint="As on the register" />,
    );
    const input = screen.getByRole('textbox', { name: /Display name/ });
    expect(screen.getByText('(required)')).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(/As on the register.*Enter a name/);
  });

  it('select, checkbox, radio group and date input are labelled', async () => {
    const onRadio = vi.fn();
    const onDate = vi.fn();
    renderUi(
      <>
        <Select label="Program" placeholder options={[{ value: 'm', label: 'Math' }]} />
        <Checkbox label="Show inactive" />
        <RadioGroup
          legend="Reason"
          name="reason"
          value="missed"
          onChange={onRadio}
          options={[
            { value: 'missed', label: 'Missed scan' },
            { value: 'other', label: 'Other' },
          ]}
        />
        <DateInput label="From" value="2026-12-01" onChange={onDate} />
      </>,
    );
    expect(screen.getByRole('combobox', { name: 'Program' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Show inactive' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Reason' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Missed scan' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Other' }));
    expect(onRadio).toHaveBeenCalledWith('other');
    expect(screen.getByLabelText(/From/)).toHaveValue('2026-12-01');
  });
});

describe('Dialog (focus trap) and ConfirmDialog', () => {
  function Harness({ onClose }: { onClose: () => void }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Open
        </button>
        <Dialog
          open={open}
          title="Void this visit?"
          onClose={() => {
            onClose();
            setOpen(false);
          }}
          footer={<button type="button">Confirm void</button>}
        >
          <p>This cannot be undone.</p>
        </Dialog>
      </>
    );
  }

  it('is a labelled modal dialog that traps focus, closes on Escape and restores focus', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderUi(<Harness onClose={onClose} />);
    const opener = screen.getByRole('button', { name: 'Open' });
    await user.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'Void this visit?' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription('This cannot be undone.');
    const close = within(dialog).getByRole('button', { name: 'Close dialog' });
    const confirm = within(dialog).getByRole('button', { name: 'Confirm void' });
    expect(close).toHaveFocus();
    await user.tab();
    expect(confirm).toHaveFocus();
    await user.tab();
    expect(close).toHaveFocus(); // wrapped
    await user.tab({ shift: true });
    expect(confirm).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('confirm dialog runs the action, focuses Cancel for destructive actions', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn(async () => undefined);
    const onCancel = vi.fn();
    renderUi(
      <ConfirmDialog
        open
        title="Deactivate user?"
        confirmLabel="Deactivate"
        tone="danger"
        onConfirm={onConfirm}
        onCancel={onCancel}
      >
        They will be signed out within a minute.
      </ConfirmDialog>,
    );
    const dialog = screen.getByRole('alertdialog', { name: 'Deactivate user?' });
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('side panel is a labelled non-modal dialog that closes on Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderUi(
      <SidePanel open title="Correct visit" onClose={onClose}>
        <TextField label="Departure time" />
      </SidePanel>,
    );
    const panel = screen.getByRole('dialog', { name: 'Correct visit' });
    expect(panel).toHaveAttribute('aria-modal', 'false');
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });

  it('TC-ACC-003 WCAG 2.4.11: Escape closes a side panel while focus is on the page behind it, and focus stays there', async () => {
    const user = userEvent.setup();
    function Page() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Add student
          </button>
          <button type="button">Sign out</button>
          {open ? (
            <SidePanel open title="Add a student" onClose={() => setOpen(false)}>
              <TextField label="Full name" />
            </SidePanel>
          ) : null}
        </>
      );
    }
    renderUi(<Page />);
    await user.click(screen.getByRole('button', { name: 'Add student' }));
    expect(screen.getByRole('dialog', { name: 'Add a student' })).toContainElement(
      document.activeElement as HTMLElement,
    );
    // Keyboard focus moves on to a control the panel may cover (non-modal panel).
    act(() => screen.getByRole('button', { name: 'Sign out' }).focus());
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Add a student' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Sign out' })).toHaveFocus();
  });

  it('TC-ACC-003 Escape meant for another control behind a side panel does not close the panel', async () => {
    // Review fix: the page-level Escape added for WCAG 2.4.11 also closed the panel (and dropped
    // its edits) when Escape was clearing a search field, closing a menu or another dialog.
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderUi(
      <>
        <input type="search" aria-label="Search students" defaultValue="Rahim" />
        <button type="button" aria-expanded="true" aria-haspopup="menu">
          Center
        </button>
        <div role="dialog" aria-label="Other dialog">
          <button type="button">Inside other dialog</button>
        </div>
        <SidePanel open title="Correct visit" onClose={onClose}>
          <TextField label="Departure time" />
        </SidePanel>
      </>,
    );
    act(() => screen.getByRole('searchbox', { name: 'Search students' }).focus());
    await user.keyboard('{Escape}');
    act(() => screen.getByRole('button', { name: 'Center' }).focus());
    await user.keyboard('{Escape}');
    act(() => screen.getByRole('button', { name: 'Inside other dialog' }).focus());
    await user.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
    // An IME composition's Escape is not a close request either.
    act(() => {
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true }),
      );
    });
    expect(onClose).not.toHaveBeenCalled();
    // A plain Escape on the page still closes it (WCAG 2.4.11).
    act(() => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('TC-ACC-003 closing a side panel from inside returns focus to the opener', async () => {
    const user = userEvent.setup();
    function Page() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Add student
          </button>
          {open ? (
            <SidePanel open title="Add a student" onClose={() => setOpen(false)}>
              <TextField label="Full name" />
            </SidePanel>
          ) : null}
        </>
      );
    }
    renderUi(<Page />);
    await user.click(screen.getByRole('button', { name: 'Add student' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Add student' })).toHaveFocus();
  });
});

describe('Table (DOC-010 §11)', () => {
  interface Row {
    id: string;
    name: string;
    minutes: number;
  }
  const rows: Row[] = [
    { id: '1', name: 'Ayesha', minutes: 67 },
    { id: '2', name: 'Bilal', minutes: 12 },
  ];
  const columns = [
    { key: 'name', header: 'Name', cell: (r: Row) => r.name, sortable: true },
    {
      key: 'minutes',
      header: 'Time so far',
      cell: (r: Row) => `${r.minutes} min`,
      sortable: true,
      align: 'end' as const,
    },
  ];

  it('has a caption, row headers and announces sort state', async () => {
    const user = userEvent.setup();
    const onSortChange = vi.fn<(s: SortState) => void>();
    renderUi(
      <Table
        caption="In the center now"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        sort={{ key: 'name', direction: 'ascending' }}
        onSortChange={onSortChange}
      />,
    );
    const table = screen.getByRole('table', { name: 'In the center now' });
    expect(within(table).getByRole('rowheader', { name: 'Ayesha' })).toBeInTheDocument();
    const nameHeader = within(table).getByRole('columnheader', { name: /Name/ });
    expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');
    expect(within(table).getByRole('columnheader', { name: /Time so far/ })).toHaveAttribute(
      'aria-sort',
      'none',
    );
    await user.click(within(nameHeader).getByRole('button'));
    expect(onSortChange).toHaveBeenCalledWith({ key: 'name', direction: 'descending' });
  });

  it('shows empty, loading and error states', async () => {
    const onRetry = vi.fn();
    const { rerender } = renderUi(
      <Table
        caption="Students"
        columns={columns}
        rows={[]}
        rowKey={(r) => r.id}
        emptyText="No students match."
      />,
    );
    expect(screen.getByText('No students match.')).toBeInTheDocument();
    rerender(
      <Table
        caption="Students"
        columns={columns}
        rows={[]}
        rowKey={(r) => r.id}
        status="loading"
      />,
    );
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
    rerender(
      <Table
        caption="Students"
        columns={columns}
        rows={[]}
        rowKey={(r) => r.id}
        status="error"
        onRetry={onRetry}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('This list could not be loaded.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });
});

describe('status is never colour alone (UX-018)', () => {
  it('badges carry words', () => {
    renderUi(<Badge tone="attention">Needs review</Badge>);
    expect(screen.getByText('Needs review')).toBeInTheDocument();
  });

  it('freshness indicator and banners use words (Bangla UI too)', () => {
    const { rerender } = renderUi(
      <FreshnessIndicator state="delayed" updatedAt={Date.UTC(2026, 11, 1, 10, 35)} />,
    );
    expect(screen.getAllByRole('status').some((el) => el.textContent === 'Delayed')).toBe(true);
    expect(screen.getByText('Updating…')).toBeInTheDocument();
    rerender(<FreshnessBanner state="stale" updatedAt={Date.UTC(2026, 11, 1, 10, 35)} />);
    expect(
      screen.getByText('Not updated since 4:35 PM. The present list may be wrong.'),
    ).toBeInTheDocument();
    rerender(<FreshnessBanner state="offline" updatedAt={null} />);
    expect(screen.getByText('Offline - scans are being saved on the station')).toBeInTheDocument();
    rerender(<FreshnessBanner state="live" updatedAt={null} />);
    expect(screen.queryByText(/Offline/)).not.toBeInTheDocument();
  });

  it('renders Bangla freshness wording in the Bangla UI', () => {
    renderUi(<FreshnessIndicator state="offline" updatedAt={null} />, { locale: 'bn' });
    expect(screen.getAllByRole('status').some((el) => el.textContent === 'অফলাইন')).toBe(true);
  });

  it('banners are polite status messages', () => {
    renderUi(
      <Banner tone="attention" title="Provisional">
        This month is not locked yet.
      </Banner>,
    );
    const banner = screen.getAllByRole('status').find((el) => el.classList.contains('bkl-banner'));
    expect(banner).toHaveTextContent('Provisional');
  });
});

describe('Tabs keyboard support', () => {
  it('moves selection with arrow keys (roving tabindex)', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [sel, setSel] = useState('visits');
      return (
        <Tabs
          label="History"
          selectedId={sel}
          onSelect={setSel}
          items={[
            { id: 'visits', label: 'Visits', panel: <p>Visits panel</p> },
            { id: 'corrections', label: 'Corrections', panel: <p>Corrections panel</p> },
          ]}
        />
      );
    }
    renderUi(<Harness />);
    const visits = screen.getByRole('tab', { name: 'Visits' });
    expect(visits).toHaveAttribute('aria-selected', 'true');
    visits.focus();
    await user.keyboard('{ArrowRight}');
    const corrections = screen.getByRole('tab', { name: 'Corrections' });
    expect(corrections).toHaveAttribute('aria-selected', 'true');
    expect(corrections).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: 'Corrections' })).toHaveTextContent(
      'Corrections panel',
    );
  });
});

describe('Toast with 10-second undo (UX-022)', () => {
  it('offers Undo, runs it and confirms politely', async () => {
    const user = userEvent.setup();
    const undo = vi.fn(async () => undefined);
    function Harness() {
      const toast = useToast();
      return (
        <button type="button" onClick={() => toast.show({ message: 'Departure added', undo })}>
          Save
        </button>
      );
    }
    renderUi(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Departure added')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Undo \(10 s\)/ }));
    expect(undo).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Change undone')).toBeInTheDocument();
    expect(screen.queryByText('Departure added')).not.toBeInTheDocument();
  });

  it('expires after the undo window', () => {
    vi.useFakeTimers();
    try {
      function Harness() {
        const toast = useToast();
        return (
          <button
            type="button"
            onClick={() => toast.show({ message: 'Saved', undo: () => undefined })}
          >
            Save
          </button>
        );
      }
      renderUi(<Harness />);
      act(() => screen.getByRole('button', { name: 'Save' }).click());
      expect(screen.getByText('Saved')).toBeInTheDocument();
      act(() => {
        vi.advanceTimersByTime(10_001);
      });
      expect(screen.queryByText('Saved')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('Pagination, empty state and error boundary', () => {
  it('cursor pagination exposes Previous/Next in a labelled nav', async () => {
    const onNext = vi.fn();
    renderUi(
      <Pagination page={2} hasPrevious hasNext onPrevious={() => undefined} onNext={onNext} />,
    );
    const nav = screen.getByRole('navigation', { name: 'Pages' });
    expect(within(nav).getByText('Page 2')).toBeInTheDocument();
    await userEvent.click(within(nav).getByRole('button', { name: /Next page/ }));
    expect(onNext).toHaveBeenCalled();
  });

  it('empty state has a heading', () => {
    renderUi(<EmptyState title="Nothing to show yet" body="Nothing here." />);
    expect(screen.getByRole('heading', { name: 'Nothing to show yet' })).toBeInTheDocument();
  });

  it('error boundary shows a friendly page instead of crashing', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    function Boom(): never {
      throw new Error('render failed');
    }
    renderUi(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload the page' })).toBeInTheDocument();
    spy.mockRestore();
  });
});
