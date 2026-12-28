import { Button } from './Button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './Dialog';

export function AcademicHelpDialog({ className }: { className?: string }) {
  return (
    <Dialog>
      <DialogTrigger type="button" className={className}>
        Hubungi Akademik
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Bantuan Akademik</DialogTitle>
          <DialogDescription>
            Silakan datang ke bagian Akademik UPI Kampus Cibiru untuk bantuan
            terkait akun, jadwal, atau peminjaman.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="primary" size="sm" />}>
            Tutup
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
