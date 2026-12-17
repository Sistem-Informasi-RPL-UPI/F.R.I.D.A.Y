import clsx from 'clsx';
import { Check, ClipboardList, CalendarDays } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '../../../shared/ui';
import type { RoomLoanStatus } from '../api/organisasiApi';

export interface OrgWorkflowBannerProps {
  activePhase: 'booking' | 'tracking';
  bookingStep?: 1 | 2 | 3;
  pendingActionCount?: number;
  currentLoanStatus?: RoomLoanStatus | null;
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
  { key: 'archive_verify', num: 5, label: 'Verifikasi ke Admin' },
  { key: 'done', num: 6, label: 'Arsipkan & Selesai' },
];

export function OrgWorkflowBanner({
  activePhase,
  bookingStep = 1,
  pendingActionCount = 0,
  currentLoanStatus = null,
}: OrgWorkflowBannerProps) {
  function getStageState(stageNum: number): 'done' | 'active' | 'upcoming' {
    if (activePhase === 'booking') {
      if (stageNum === 1) {
        return bookingStep > 1 ? 'done' : 'active';
      }
      if (stageNum === 2) {
        return bookingStep === 3
          ? 'done'
          : bookingStep === 2
            ? 'active'
            : 'upcoming';
      }
      return 'upcoming';
    }

    if (currentLoanStatus === 'completed') {
      return 'done';
    }

    if (currentLoanStatus === 'awaiting_item_return') {
      if (stageNum <= 5) return 'done';
      return 'active';
    }

    if (currentLoanStatus === 'pending_archive_verification') {
      if (stageNum <= 4) return 'done';
      if (stageNum === 5) return 'active';
      return 'upcoming';
    }

    if (currentLoanStatus === 'cancelled' || currentLoanStatus === 'expired') {
      if (stageNum <= 2) return 'done';
      return 'upcoming';
    }

    if (stageNum <= 2) return 'done';
    if (stageNum === 3 || stageNum === 4) return 'active';
    return 'upcoming';
  }

  function getTrackingTitle(): string {
    switch (currentLoanStatus) {
      case 'completed':
        return 'Pengajuan Selesai & Tersimpan di Arsip Digital';
      case 'awaiting_item_return':
        return 'Selesaikan Ceklis Pengembalian Barang';
      case 'pending_archive_verification':
        return 'Menunggu Verifikasi Dokumen oleh Bagian Arsip';
      default:
        return 'Lanjutkan Proses Dokumen Manual hingga Arsip';
    }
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
              : getTrackingTitle()}
          </h2>
        </div>

        <div className="org-workflow-banner__nav">
          {activePhase === 'booking' ? (
            <Link to="/organisasi/pengajuan" className="org-workflow-nav-pill">
              <ClipboardList size={14} aria-hidden="true" />
              <span>Status &amp; Dokumen Final</span>
              {pendingActionCount > 0 && (
                <Badge tone="warning">{pendingActionCount}</Badge>
              )}
            </Link>
          ) : (
            <Link to="/organisasi" className="org-workflow-nav-pill">
              <CalendarDays size={14} aria-hidden="true" />
              <span>Ajukan Peminjaman</span>
            </Link>
          )}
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
                {state === 'done' ? (
                  <Check size={13} strokeWidth={2.6} />
                ) : (
                  stage.num
                )}
              </span>
              <span className="org-workflow-step__label">{stage.label}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
