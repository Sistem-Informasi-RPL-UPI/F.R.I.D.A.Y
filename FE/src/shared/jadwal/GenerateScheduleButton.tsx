import { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { LoadingState } from '../components/loading-state/LoadingState';
import { Dialog, DialogContent, DialogTitle } from '../ui';
import { useJadwalCourses, useJadwalGenerator } from './state/context';

interface GenerateScheduleButtonProps {
  className: string;
  onGenerated?: () => void;
}

export function GenerateScheduleButton({
  className,
  onGenerated,
}: GenerateScheduleButtonProps) {
  const { readyCourses } = useJadwalCourses();
  const { generateScheduleAsync } = useJadwalGenerator();
  const [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function run() {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    try {
      const audit = await generateScheduleAsync(controller.signal);
      if (controller.signal.aborted) return;
      onGenerated?.();
      toast.success('Generate Jadwal Selesai', {
        description: `${audit.scheduled_count} MK terjadwal otomatis, ${audit.parked_count} MK diparkir, ${audit.conflicts_count} bentrok.`,
      });
    } catch (error) {
      if (!controller.signal.aborted) {
        toast.error(
          error instanceof Error ? error.message : 'Gagal menyusun jadwal.',
        );
      }
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={run}
        aria-busy={busy}
        disabled={busy || readyCourses.length === 0}
      >
        <Sparkles size={15} strokeWidth={2} aria-hidden="true" />
        <span>{busy ? 'Menyusun jadwal…' : 'Generate Jadwal Otomatis'}</span>
      </button>
      {busy && (
        <Dialog open>
          <DialogContent
            showCloseButton={false}
            className="max-w-sm transition-none"
          >
            <DialogTitle className="sr-only">
              Generate Jadwal Otomatis
            </DialogTitle>
            <LoadingState
              variant="spinner"
              label="Sedang menyusun jadwal perkuliahan…"
              className="border-0 p-1"
            />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
