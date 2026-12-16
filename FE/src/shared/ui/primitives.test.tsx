import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  AlertTitle,
  Button,
  Checkbox,
  DatePicker,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Label,
  RadioGroup,
  RadioGroupItem,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from './index';

describe('FRIDAY UI Primitives (Base UI + Tailwind)', () => {
  it('supports Button variants, default type="button", and isLoading state', () => {
    render(
      <div>
        <Button variant="primary">Simpan</Button>
        <Button variant="destructive" isLoading>
          Memproses
        </Button>
      </div>,
    );

    const saveBtn = screen.getByRole('button', { name: 'Simpan' });
    expect(saveBtn.getAttribute('type')).toBe('button');

    const loadingBtn = screen.getByRole('button', { name: 'Memproses' });
    expect((loadingBtn as HTMLButtonElement).disabled).toBe(true);
    expect(loadingBtn.getAttribute('aria-busy')).toBe('true');
  });

  it('toggles Base UI Checkbox, Switch, and RadioGroup interactively', () => {
    render(
      <div>
        <div className="flex items-center gap-2">
          <Checkbox id="test-check" defaultChecked={false} />
          <Label htmlFor="test-check">Setuju</Label>
        </div>

        <div className="flex items-center gap-2">
          <Switch id="test-switch" defaultChecked={false} />
          <Label htmlFor="test-switch">Notifikasi</Label>
        </div>

        <RadioGroup defaultValue="a" aria-label="Pilihan ruang">
          <div className="flex items-center gap-2">
            <RadioGroupItem id="radio-a" value="a" />
            <Label htmlFor="radio-a">Ruang A</Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem id="radio-b" value="b" />
            <Label htmlFor="radio-b">Ruang B</Label>
          </div>
        </RadioGroup>
      </div>,
    );

    const checkbox = screen.getByRole('checkbox', { name: 'Setuju' });
    expect(checkbox.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(checkbox);
    expect(checkbox.getAttribute('aria-checked')).toBe('true');

    const switchEl = screen.getByRole('switch', { name: 'Notifikasi' });
    expect(switchEl.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(switchEl);
    expect(switchEl.getAttribute('aria-checked')).toBe('true');

    const radioB = screen.getByRole('radio', { name: 'Ruang B' });
    expect(radioB.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(radioB);
    expect(radioB.getAttribute('aria-checked')).toBe('true');
  });

  it('switches Base UI Tabs and toggles Accordion panels', () => {
    render(
      <div>
        <Tabs defaultValue="tab-1">
          <TabsList>
            <TabsTrigger value="tab-1">Tab Satu</TabsTrigger>
            <TabsTrigger value="tab-2">Tab Dua</TabsTrigger>
          </TabsList>
          <TabsContent value="tab-1">Konten Satu</TabsContent>
          <TabsContent value="tab-2">Konten Dua</TabsContent>
        </Tabs>

        <Accordion>
          <AccordionItem value="acc-1">
            <AccordionTrigger>Pertanyaan Pertama</AccordionTrigger>
            <AccordionContent>Jawaban Pertama</AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>,
    );

    expect(screen.getByText('Konten Satu')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Tab Dua' }));
    expect(screen.getByText('Konten Dua')).toBeTruthy();

    const trigger = screen.getByRole('button', { name: 'Pertanyaan Pertama' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Jawaban Pertama')).toBeTruthy();
  });

  it('opens and closes Base UI Dialog and AlertDialog', () => {
    render(
      <div>
        <Dialog>
          <DialogTrigger render={<Button variant="primary" />}>
            Buka Modal
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Judul Dialog</DialogTitle>
              <DialogDescription>Deskripsi Dialog</DialogDescription>
            </DialogHeader>
          </DialogContent>
        </Dialog>

        <AlertDialog>
          <AlertDialogTrigger render={<Button variant="destructive" />}>
            Hapus Data
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Konfirmasi Hapus</AlertDialogTitle>
              <AlertDialogDescription>
                Data akan dihapus permanen.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction variant="destructive">Hapus</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Buka Modal' }));
    expect(screen.getByRole('heading', { name: 'Judul Dialog' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tutup dialog' }));
    expect(screen.queryByRole('heading', { name: 'Judul Dialog' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Hapus Data' }));
    expect(
      screen.getByRole('heading', { name: 'Konfirmasi Hapus' }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
    expect(
      screen.queryByRole('heading', { name: 'Konfirmasi Hapus' }),
    ).toBeNull();
  });

  it('supports shadcn DatePicker dropdown caption, maxDate bounds, selection, and clearing', async () => {
    function ControlledDatePicker() {
      const [date, setDate] = useState('');
      return (
        <div>
          <Label htmlFor="birth-date-test">Tanggal Lahir</Label>
          <DatePicker
            id="birth-date-test"
            value={date}
            onChange={setDate}
            captionLayout="dropdown"
            fromYear={2000}
            toYear={2026}
            maxDate="2026-05-15"
            clearable
          />
          <span data-testid="selected-iso">{date}</span>
        </div>
      );
    }

    render(<ControlledDatePicker />);

    const trigger = screen.getByLabelText('Tanggal Lahir');
    fireEvent.click(trigger);

    const calendar = await screen.findByRole('dialog', {
      name: 'Pilih tanggal',
    });

    fireEvent.click(
      within(calendar).getByRole('combobox', { name: 'Pilih tahun' }),
    );
    const yearOption = await screen.findByRole('option', { name: '2026' });
    fireEvent.pointerDown(yearOption);
    fireEvent.click(yearOption);

    fireEvent.click(
      within(calendar).getByRole('combobox', { name: 'Pilih bulan' }),
    );
    const monthOption = await screen.findByRole('option', { name: 'Mei' });
    fireEvent.pointerDown(monthOption);
    fireEvent.click(monthOption);

    const disabledFutureDay = within(calendar).getByRole('button', {
      name: '16 Mei 2026',
    }) as HTMLButtonElement;
    expect(disabledFutureDay.disabled).toBe(true);

    fireEvent.click(
      within(calendar).getByRole('button', { name: '10 Mei 2026' }),
    );
    expect(screen.getByTestId('selected-iso').textContent).toBe('2026-05-10');
    expect(screen.queryByRole('dialog', { name: 'Pilih tanggal' })).toBeNull();

    fireEvent.click(trigger);
    const reopened = await screen.findByRole('dialog', {
      name: 'Pilih tanggal',
    });
    fireEvent.click(
      within(reopened).getByRole('button', { name: 'Hapus tanggal' }),
    );
    expect(screen.getByTestId('selected-iso').textContent).toBe('');
    expect(screen.queryByRole('dialog', { name: 'Pilih tanggal' })).toBeNull();
  });

  it('renders shadcn Alert with data-slot, variant/tone styles, and semantic roles', () => {
    render(
      <div>
        <Alert tone="info">
          <AlertTitle>Info Jadwal</AlertTitle>
          <AlertDescription>Detail informasi</AlertDescription>
        </Alert>
        <Alert variant="default">
          <AlertTitle>Catatan Netral</AlertTitle>
          <AlertDescription>Detail default</AlertDescription>
        </Alert>
        <Alert tone="danger">
          <AlertTitle>Konflik</AlertTitle>
          <AlertDescription>Slot terisi</AlertDescription>
        </Alert>
        <Alert variant="destructive" role="status">
          <AlertTitle>Override Role</AlertTitle>
          <AlertDescription>Tetap status</AlertDescription>
        </Alert>
      </div>,
    );

    const statuses = screen.getAllByRole('status');
    expect(statuses).toHaveLength(3);
    expect(statuses[0].getAttribute('data-slot')).toBe('alert');
    expect(statuses[0].textContent).toContain('Info Jadwal');
    expect(statuses[1].textContent).toContain('Catatan Netral');
    expect(statuses[2].textContent).toContain('Override Role');

    const alert = screen.getByRole('alert');
    expect(alert.getAttribute('data-slot')).toBe('alert');
    expect(alert.textContent).toContain('Konflik');
  });
});
