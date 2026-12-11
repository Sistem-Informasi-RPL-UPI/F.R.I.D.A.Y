import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
  Checkbox,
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
});
