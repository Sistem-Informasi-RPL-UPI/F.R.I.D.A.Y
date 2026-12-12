import clsx from 'clsx';
import { Check, ClipboardList, CalendarDays } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '../../../shared/ui';

export interface OrgWorkflowBannerProps {
  activePhase: 'booking' | 'tracking';
  bookingStep?: 1 | 2 | 3;
  pendingActionCount?: number;
}

interface StageDef {
  key: string;
  num: number;
  label: string;
}

const WORKFLOW_STAGES: readonly StageDef[] = [
  { key: 'calendar', num: 1, label: 'Cek Kalender' },
  { key: 'facilities', num: 2, label: 'Pilih Fasilitas' },
  { key: 'manual_docs', num: 3, label: 'Dokumen & Cap Manual' },
  { key: 'upload_final', num: 4, label: 'Upload Dokumen Final' },
  { key: 'archive_verify', num: 5, label: 'Verifikasi Arsip' },
  { key: 'done', num: 6, label: 'Selesai' },
];

export function OrgWorkflowBanner({
  activePhase,
  bookingStep = 1,
  pendingActionCount = 0,
}: OrgWorkflowBannerProps) {
  function getStageState(stageNum: number): 'done' | 'active' | 'upcoming' {
    if (activePhase === 'booking') {
      if (stageNum === 1) {
        return bookingStep > 1 ? 'done' : 'active';
      }
      if (stageNum === 2) {
        return bookingStep === 3 ? 'done' : bookingStep === 2 ? 'active' : 'upcoming';
      }
      return 'upcoming';
    }

    if (stageNum <= 2) return 'done';
    if (stageNum === 3 || stageNum === 4) return 'active';
    return 'upcoming';
  }

  return (
    <section
      className="org-workflow-banner"
      aria-label="Alur Peminjaman Ormawa"
    >
      <div className="org-workflow-banner__head">
        <div>
          <span className="org-workflow-banner__eyebrow">
            Alur Layanan Ormawa
          </span>
          <h2 className="org-workflow-banner__title">
            {activePhase === 'booking'
              ? 'Satu Alur Pengajuan Ruangan & Barang'
              : 'Lanjutkan Proses Dokumen Manual hingga Arsip'}
          </h2>
        </div>

        <div className="org-workflow-banner__nav">
          <Link
            to="/organisasi"
            className={clsx(
              'org-workflow-nav-pill',
              activePhase === 'booking' && 'org-workflow-nav-pill--active',
            )}
          >
            <CalendarDays size={14} aria-hidden="true" />
            <span>Ajukan Peminjaman</span>
          </Link>
          <Link
            to="/organisasi/pengajuan"
            className={clsx(
              'org-workflow-nav-pill',
              activePhase === 'tracking' && 'org-workflow-nav-pill--active',
            )}
          >
            <ClipboardList size={14} aria-hidden="true" />
            <span>Status &amp; Dokumen Final</span>
            {pendingActionCount > 0 && (
              <Badge tone="warning">{pendingActionCount}</Badge>
            )}
          </Link>
        </div>
      </div>

      <ol className="org-workflow-banner__steps">
        {WORKFLOW_STAGES.map((stage) => {
          const state = getStageState(stage.num);
          return (
            <li
              key={stage.key}
              className={clsx(
                'org-workflow-step',
                `org-workflow-step--${state}`,
              )}
            >
              <span className="org-workflow-step__num" aria-hidden="true">
                {state === 'done' ? <Check size={13} strokeWidth={2.6} /> : stage.num}
              </span>
              <span className="org-workflow-step__label">{stage.label}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
