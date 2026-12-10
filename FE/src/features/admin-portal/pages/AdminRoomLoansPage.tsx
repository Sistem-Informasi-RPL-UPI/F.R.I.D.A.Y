import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Loader2,
  MapPin,
  RefreshCw,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  Upload,
  Users,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { ApiError } from '../../../shared/api/client';
import {
  RoomMappingBoard,
  formatIsoDateId,
  formatIsoDateTimeId,
} from '../../../shared/campus-map';
import {
  Alert,
  Badge,
  Button,
  Card,
  FormField,
  Input,
} from '../../../shared/ui';
import {
  ORGANISASI_QUERY_KEYS,
  formatFileSize,
  getRoomLoanStatusMeta,
  openRoomLoanDocument,
  validateUploadFile,
  type RoomLoanDocumentItem,
  type RoomLoanItem,
  type RoomLoanStatus,
} from '../../organisasi';
import {
  ADMIN_ROOM_LOANS_QUERY_KEYS,
  fetchAdminRoomLoanSettings,
  fetchAdminRoomLoans,
  updateAdminRoomLoanSettings,
  uploadAdminFinalDocument,
  verifyInitialAdminRoomLoan,
  verifySikAdminRoomLoan,
} from '../api/adminRoomLoansApi';
import {
  adminRoomLoanSettingsSchema,
  type AdminRoomLoanSettingsFormValues,
} from '../schemas/adminRoomLoansSchemas';
import '../styles/adminRoomLoans.css';

type AdminLoanTab =
  | 'initial'
  | 'sik'
  | 'waiting'
  | 'approved'
  | 'history'
  | 'settings'
  | 'mapping';

type DecisionMode = 'approve' | 'needs_revision' | 'reject' | null;

const FILE_ACCEPT = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';

const TAB_CONFIG: ReadonlyArray<{
  key: AdminLoanTab;
  label: string;
  statuses?: ReadonlyArray<RoomLoanStatus>;
}> = [
  {
    key: 'initial',
    label: 'Perlu Verifikasi Awal',
    statuses: ['pending_verification'],
  },
  {
    key: 'sik',
    label: 'Verifikasi SIK',
    statuses: ['verifying_sik'],
  },
  {
    key: 'waiting',
    label: 'Menunggu SIK & Revisi',
    statuses: ['awaiting_sik', 'needs_revision'],
  },
  {
    key: 'approved',
    label: 'Disetujui',
    statuses: ['approved'],
  },
  {
    key: 'history',
    label: 'Riwayat',
    statuses: ['completed', 'rejected', 'cancelled', 'expired'],
  },
  {
    key: 'settings',
    label: 'Pengaturan Batas Hari',
  },
  {
    key: 'mapping',
    label: 'Denah & Okupansi Ruangan',
  },
];

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    return err.message || fallback;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

function FinalArchiveUploadBox({ loan }: { loan: RoomLoanItem }) {
  const queryClient = useQueryClient();
  const [finalFile, setFinalFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const uploadMutation = useMutation({
    mutationFn: () => {
      if (!finalFile) {
        throw new Error('Pilih file dokumen final terlebih dahulu.');
      }
      return uploadAdminFinalDocument(loan.id, finalFile);
    },
    onSuccess: () => {
      setFinalFile(null);
      setFileError(null);
      void queryClient.invalidateQueries({
        queryKey: ADMIN_ROOM_LOANS_QUERY_KEYS.allPrefix,
      });
      void queryClient.invalidateQueries({
        queryKey: ORGANISASI_QUERY_KEYS.myLoans(),
      });
      void queryClient.invalidateQueries({
        queryKey: ['organisasi'],
      });
      toast.success(
        `Dokumen final untuk "${loan.event_name}" berhasil diunggah.`,
      );
    },
    onError: (err) => {
      toast.error(extractErrorMessage(err, 'Gagal mengunggah dokumen final.'));
    },
  });

  const handleSelectFile = (file: File | null) => {
    setFinalFile(file);
    setFileError(file ? validateUploadFile(file, true) : null);
  };

  const handleSubmit = () => {
    const err = validateUploadFile(finalFile, true);
    if (err) {
      setFileError(err);
      return;
    }
    setFileError(null);
    uploadMutation.mutate();
  };

  return (
    <div className="admin-rl-inline-panel">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 'var(--space-2)',
          flexWrap: 'wrap',
        }}
      >
        <p className="admin-rl-inline-panel__title">
          <Archive
            size={15}
            style={{
              display: 'inline',
              verticalAlign: '-2px',
              marginRight: '6px',
            }}
            aria-hidden="true"
          />
          Arsip Dokumen Final
        </p>
        {loan.approval_code && (
          <span className="admin-rl-code-badge">
            Kode Bukti: {loan.approval_code}
          </span>
        )}
      </div>

      <div className="admin-rl-file-row">
        <label
          className="admin-rl-file-label"
          htmlFor={`final-archive-${loan.id}`}
        >
          Unggah / Perbarui Dokumen Final (PDF/JPG/PNG, maks. 10 MB)
        </label>
        <input
          id={`final-archive-${loan.id}`}
          type="file"
          accept={FILE_ACCEPT}
          className="admin-rl-file-input"
          onChange={(event) => {
            handleSelectFile(event.target.files?.[0] ?? null);
          }}
        />
        {finalFile && (
          <span className="admin-rl-file-selected">
            Terpilih: {finalFile.name} ({formatFileSize(finalFile.size)})
          </span>
        )}
        {fileError && (
          <p className="admin-rl-field-error" role="alert">
            {fileError}
          </p>
        )}
      </div>

      <div className="admin-rl-panel-actions">
        <Button
          variant="primary"
          size="sm"
          disabled={uploadMutation.isPending}
          onClick={handleSubmit}
        >
          {uploadMutation.isPending ? (
            <Loader2 size={14} className="admin-rl-spin" aria-hidden="true" />
          ) : (
            <Upload size={14} aria-hidden="true" />
          )}
          <span>Unggah Dokumen Final</span>
        </Button>
      </div>
    </div>
  );
}

function VerificationDecisionBox({
  loan,
  stage,
}: {
  loan: RoomLoanItem;
  stage: 'initial' | 'sik';
}) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<DecisionMode>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [noteText, setNoteText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const isInitial = stage === 'initial';

  const resetPanel = () => {
    setMode(null);
    setSelectedFile(null);
    setNoteText('');
    setFormError(null);
  };

  const initialMutation = useMutation({
    mutationFn: () => {
      if (!mode) {
        throw new Error('Pilih aksi verifikasi.');
      }
      return verifyInitialAdminRoomLoan(loan.id, {
        decision: mode,
        surat_pengantar_file: mode === 'approve' ? selectedFile : null,
        revision_note: mode === 'needs_revision' ? noteText.trim() : undefined,
        rejection_reason: mode === 'reject' ? noteText.trim() : undefined,
      });
    },
    onSuccess: (updated) => {
      resetPanel();
      void queryClient.invalidateQueries({
        queryKey: ADMIN_ROOM_LOANS_QUERY_KEYS.allPrefix,
      });
      void queryClient.invalidateQueries({
        queryKey: ORGANISASI_QUERY_KEYS.myLoans(),
      });
      void queryClient.invalidateQueries({
        queryKey: ['organisasi'],
      });
      if (updated.status === 'awaiting_sik') {
        toast.success(
          `Verifikasi awal "${updated.event_name}" disetujui & Surat Pengantar diterbitkan.`,
        );
      } else if (updated.status === 'needs_revision') {
        toast.success(
          `Permintaan revisi dikirim untuk "${updated.event_name}".`,
        );
      } else {
        toast.success(`Pengajuan "${updated.event_name}" ditolak.`);
      }
    },
    onError: (err) => {
      toast.error(extractErrorMessage(err, 'Gagal memproses verifikasi awal.'));
    },
  });

  const sikMutation = useMutation({
    mutationFn: () => {
      if (!mode) {
        throw new Error('Pilih aksi verifikasi SIK.');
      }
      return verifySikAdminRoomLoan(loan.id, {
        decision: mode,
        final_file: mode === 'approve' ? selectedFile : null,
        revision_note: mode === 'needs_revision' ? noteText.trim() : undefined,
        rejection_reason: mode === 'reject' ? noteText.trim() : undefined,
      });
    },
    onSuccess: (updated) => {
      resetPanel();
      void queryClient.invalidateQueries({
        queryKey: ADMIN_ROOM_LOANS_QUERY_KEYS.allPrefix,
      });
      void queryClient.invalidateQueries({
        queryKey: ORGANISASI_QUERY_KEYS.myLoans(),
      });
      void queryClient.invalidateQueries({
        queryKey: ['organisasi'],
      });
      if (updated.status === 'approved') {
        toast.success(
          `SIK "${updated.event_name}" disetujui! Kode bukti: ${updated.approval_code ?? '-'}`,
        );
      } else if (updated.status === 'needs_revision') {
        toast.success(
          `Permintaan revisi SIK dikirim untuk "${updated.event_name}".`,
        );
      } else {
        toast.success(`Verifikasi SIK "${updated.event_name}" ditolak.`);
      }
    },
    onError: (err) => {
      toast.error(extractErrorMessage(err, 'Gagal memproses verifikasi SIK.'));
    },
  });

  const isPending = initialMutation.isPending || sikMutation.isPending;

  const switchMode = (nextMode: Exclude<DecisionMode, null>) => {
    setMode((prev) => (prev === nextMode ? null : nextMode));
    setSelectedFile(null);
    setNoteText('');
    setFormError(null);
  };

  const handleSubmit = () => {
    if (!mode) return;

    if (mode === 'approve') {
      const fileErr = validateUploadFile(selectedFile, isInitial);
      if (fileErr) {
        setFormError(
          isInitial && !selectedFile
            ? 'Surat Pengantar wajib diunggah saat menyetujui tahap awal.'
            : fileErr,
        );
        return;
      }
    }

    if (mode === 'needs_revision' && !noteText.trim()) {
      setFormError('Catatan revisi wajib diisi.');
      return;
    }

    if (mode === 'reject' && !noteText.trim()) {
      setFormError('Alasan penolakan wajib diisi.');
      return;
    }

    setFormError(null);
    if (isInitial) {
      initialMutation.mutate();
    } else {
      sikMutation.mutate();
    }
  };

  const panelClass =
    mode === 'reject'
      ? 'admin-rl-inline-panel admin-rl-inline-panel--danger'
      : mode === 'needs_revision'
        ? 'admin-rl-inline-panel admin-rl-inline-panel--warning'
        : 'admin-rl-inline-panel';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-3)',
      }}
    >
      <div className="admin-rl-action-bar">
        <Button
          size="sm"
          variant={mode === 'approve' ? 'primary' : 'outline'}
          onClick={() => switchMode('approve')}
        >
          <CheckCircle2 size={14} aria-hidden="true" />
          <span>
            {isInitial
              ? 'Setujui & Unggah Surat Pengantar'
              : 'Setujui SIK & Terbitkan Kode'}
          </span>
        </Button>
        <Button
          size="sm"
          variant={mode === 'needs_revision' ? 'primary' : 'outline'}
          onClick={() => switchMode('needs_revision')}
        >
          <FileText size={14} aria-hidden="true" />
          <span>{isInitial ? 'Minta Revisi' : 'Minta Revisi SIK'}</span>
        </Button>
        <Button
          size="sm"
          variant={mode === 'reject' ? 'danger' : 'outline'}
          onClick={() => switchMode('reject')}
        >
          <XCircle size={14} aria-hidden="true" />
          <span>Tolak</span>
        </Button>
      </div>

      {mode !== null && (
        <div className={panelClass}>
          <p className="admin-rl-inline-panel__title">
            {mode === 'approve'
              ? isInitial
                ? 'Setujui Verifikasi Awal & Terbitkan Surat Pengantar'
                : 'Setujui SIK & Terbitkan Kode Bukti Persetujuan'
              : mode === 'needs_revision'
                ? isInitial
                  ? 'Kembalikan Pengajuan untuk Revisi Awal'
                  : 'Kembalikan Dokumen SIK untuk Revisi'
                : 'Tolak Pengajuan Peminjaman Ruangan'}
          </p>

          {mode === 'approve' ? (
            <div className="admin-rl-file-row">
              <label
                className="admin-rl-file-label"
                htmlFor={`verify-file-${stage}-${loan.id}`}
              >
                {isInitial
                  ? 'File Surat Pengantar (Wajib — PDF/JPG/PNG, maks. 10 MB)'
                  : 'File Dokumen Final / Arsip (Opsional — PDF/JPG/PNG, maks. 10 MB)'}
              </label>
              <input
                id={`verify-file-${stage}-${loan.id}`}
                type="file"
                accept={FILE_ACCEPT}
                className="admin-rl-file-input"
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  setSelectedFile(file);
                  setFormError(
                    file ? validateUploadFile(file, isInitial) : null,
                  );
                }}
              />
              {selectedFile && (
                <span className="admin-rl-file-selected">
                  Terpilih: {selectedFile.name} (
                  {formatFileSize(selectedFile.size)})
                </span>
              )}
            </div>
          ) : (
            <div className="admin-rl-file-row">
              <label
                className="admin-rl-file-label"
                htmlFor={`verify-note-${stage}-${loan.id}`}
              >
                {mode === 'needs_revision'
                  ? 'Catatan Revisi (Wajib diisi)'
                  : 'Alasan Penolakan (Wajib diisi)'}
              </label>
              <textarea
                id={`verify-note-${stage}-${loan.id}`}
                className={`admin-rl-textarea ${formError ? 'admin-rl-textarea--error' : ''}`}
                placeholder={
                  mode === 'needs_revision'
                    ? 'Jelaskan dokumen atau data yang perlu diperbaiki organisasi...'
                    : 'Tuliskan alasan penolakan pengajuan...'
                }
                value={noteText}
                onChange={(event) => {
                  setNoteText(event.target.value);
                  if (formError) setFormError(null);
                }}
              />
            </div>
          )}

          {formError && (
            <p className="admin-rl-field-error" role="alert">
              {formError}
            </p>
          )}

          <div className="admin-rl-panel-actions">
            <Button
              size="sm"
              variant={mode === 'reject' ? 'danger' : 'primary'}
              disabled={isPending}
              onClick={handleSubmit}
            >
              {isPending && (
                <Loader2
                  size={14}
                  className="admin-rl-spin"
                  aria-hidden="true"
                />
              )}
              <span>
                {mode === 'approve'
                  ? isInitial
                    ? 'Kirim Persetujuan Awal'
                    : 'Setujui SIK Sekarang'
                  : mode === 'needs_revision'
                    ? 'Kirim Permintaan Revisi'
                    : 'Konfirmasi Penolakan'}
              </span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={isPending}
              onClick={resetPanel}
            >
              Batal
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminRoomLoanCard({
  loan,
  onOpenDocument,
}: {
  loan: RoomLoanItem;
  onOpenDocument: (doc: RoomLoanDocumentItem, preview: boolean) => void;
}) {
  const statusMeta = getRoomLoanStatusMeta(loan.status);

  return (
    <article
      className="admin-rl-card"
      data-testid={`admin-room-loan-card-${loan.id}`}
    >
      <div className="admin-rl-card__top">
        <div>
          <h3 className="admin-rl-card__title">{loan.event_name}</h3>
          <p className="admin-rl-card__subtitle">
            {loan.organization_name}
            {loan.pic_name ? ` • PIC: ${loan.pic_name}` : ''}
            {loan.pic_phone ? ` (${loan.pic_phone})` : ''}
          </p>
        </div>

        <div className="admin-rl-card__badges">
          <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
          {loan.approval_code && (
            <span className="admin-rl-code-badge">
              <ShieldCheck size={13} aria-hidden="true" />
              {loan.approval_code}
            </span>
          )}
        </div>
      </div>

      <div className="admin-rl-meta-grid">
        <div className="admin-rl-meta-item">
          <span className="admin-rl-meta-item__label">Ruangan</span>
          <span className="admin-rl-meta-item__value">
            <MapPin
              size={13}
              style={{ display: 'inline', marginRight: '4px' }}
              aria-hidden="true"
            />
            {loan.room
              ? `${loan.room.code} — ${loan.room.name} (${loan.room.building_name}, Lt. ${loan.room.floor})`
              : `Ruang #${loan.room_id}`}
          </span>
        </div>

        <div className="admin-rl-meta-item">
          <span className="admin-rl-meta-item__label">Jadwal Acara</span>
          <span className="admin-rl-meta-item__value">
            <Calendar
              size={13}
              style={{ display: 'inline', marginRight: '4px' }}
              aria-hidden="true"
            />
            {formatIsoDateId(loan.booking_date)} • {loan.start_time ?? '-'}–
            {loan.end_time ?? '-'}
          </span>
        </div>

        <div className="admin-rl-meta-item">
          <span className="admin-rl-meta-item__label">Peserta / Kapasitas</span>
          <span className="admin-rl-meta-item__value">
            <Users
              size={13}
              style={{ display: 'inline', marginRight: '4px' }}
              aria-hidden="true"
            />
            {loan.attendee_count} orang
            {loan.room?.capacity ? ` / maks. ${loan.room.capacity}` : ''}
          </span>
        </div>

        {(loan.expires_at || loan.sik_deadline_at) && (
          <div className="admin-rl-meta-item">
            <span className="admin-rl-meta-item__label">
              {loan.status === 'awaiting_sik'
                ? 'Tenggat Unggah SIK'
                : 'Batas Waktu Tahap'}
            </span>
            <span className="admin-rl-meta-item__value">
              <Clock
                size={13}
                style={{ display: 'inline', marginRight: '4px' }}
                aria-hidden="true"
              />
              {formatIsoDateTimeId(loan.expires_at ?? loan.sik_deadline_at)}
            </span>
          </div>
        )}
      </div>

      {(loan.event_description || loan.notes) && (
        <p className="admin-rl-description">
          {loan.event_description || loan.purpose}
          {loan.notes ? ` — Catatan: ${loan.notes}` : ''}
        </p>
      )}

      {loan.status === 'needs_revision' && loan.revision_note && (
        <Alert tone="warning">
          <strong>Catatan Revisi ({loan.revision_stage ?? 'awal'}):</strong>{' '}
          {loan.revision_note}
        </Alert>
      )}

      {loan.status === 'rejected' && loan.rejection_reason && (
        <Alert tone="danger">
          <strong>Alasan Penolakan:</strong> {loan.rejection_reason}
        </Alert>
      )}

      <div className="admin-rl-doc-section">
        <h4 className="admin-rl-doc-section__title">
          Dokumen Pengajuan ({loan.documents.length})
        </h4>
        {loan.documents.length === 0 ? (
          <p className="admin-rl-description">Belum ada dokumen terlampir.</p>
        ) : (
          <div className="admin-rl-doc-grid">
            {loan.documents.map((doc) => {
              const highlight =
                doc.document_type === 'surat_pengantar' ||
                doc.document_type === 'final';
              return (
                <div
                  key={doc.id}
                  className={`admin-rl-doc-item ${highlight ? 'admin-rl-doc-item--highlight' : ''}`}
                >
                  <div className="admin-rl-doc-item__info">
                    <span className="admin-rl-doc-item__type">
                      {doc.document_type_label} (v{doc.version})
                    </span>
                    <span
                      className="admin-rl-doc-item__name"
                      title={doc.original_filename}
                    >
                      {doc.original_filename}
                    </span>
                    <span className="admin-rl-doc-item__meta">
                      {formatFileSize(doc.size_bytes)}
                    </span>
                  </div>
                  <div className="admin-rl-doc-item__actions">
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={`Pratinjau ${doc.original_filename}`}
                      onClick={() => onOpenDocument(doc, true)}
                    >
                      <ExternalLink size={14} aria-hidden="true" />
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      aria-label={`Unduh ${doc.original_filename}`}
                      onClick={() => onOpenDocument(doc, false)}
                    >
                      <Download size={14} aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {loan.status === 'pending_verification' && (
        <VerificationDecisionBox loan={loan} stage="initial" />
      )}

      {loan.status === 'verifying_sik' && (
        <VerificationDecisionBox loan={loan} stage="sik" />
      )}

      {(loan.status === 'approved' || loan.status === 'completed') && (
        <FinalArchiveUploadBox loan={loan} />
      )}
    </article>
  );
}

function RoomLoanSettingsTab() {
  const queryClient = useQueryClient();

  const settingsQuery = useQuery({
    queryKey: ADMIN_ROOM_LOANS_QUERY_KEYS.settings,
    queryFn: fetchAdminRoomLoanSettings,
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AdminRoomLoanSettingsFormValues>({
    resolver: zodResolver(adminRoomLoanSettingsSchema),
    values: settingsQuery.data
      ? {
          admin_review_deadline_business_days:
            settingsQuery.data.admin_review_deadline_business_days,
          revision_deadline_business_days:
            settingsQuery.data.revision_deadline_business_days,
          sik_upload_deadline_business_days:
            settingsQuery.data.sik_upload_deadline_business_days,
        }
      : undefined,
  });

  const saveMutation = useMutation({
    mutationFn: updateAdminRoomLoanSettings,
    onSuccess: (saved) => {
      queryClient.setQueryData(ADMIN_ROOM_LOANS_QUERY_KEYS.settings, saved);
      toast.success('Pengaturan batas hari kerja peminjaman ruangan disimpan.');
    },
    onError: (err) => {
      toast.error(
        extractErrorMessage(
          err,
          'Gagal menyimpan pengaturan batas hari kerja.',
        ),
      );
    },
  });

  if (settingsQuery.isLoading) {
    return (
      <Card>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            padding: 'var(--space-4)',
          }}
        >
          <Loader2 size={16} className="admin-rl-spin" aria-hidden="true" />
          <span>Memuat pengaturan batas hari kerja...</span>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div style={{ padding: 'var(--space-6)' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            marginBottom: 'var(--space-2)',
          }}
        >
          <Settings2 size={18} aria-hidden="true" />
          <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
            Pengaturan Batas Hari Kerja Peminjaman Organisasi
          </h3>
        </div>
        <p
          className="admin-rl-description"
          style={{ marginBottom: 'var(--space-4)' }}
        >
          Seluruh batas waktu dihitung dalam hari kerja dan secara otomatis
          tidak pernah melewati waktu mulai pelaksanaan acara.
        </p>

        <form
          className="admin-rl-settings-form"
          onSubmit={handleSubmit((values) => saveMutation.mutate(values))}
        >
          <FormField
            label="Batas Verifikasi Admin (Hari Kerja)"
            id="setting-admin-review-days"
            error={errors.admin_review_deadline_business_days?.message}
          >
            <Input
              id="setting-admin-review-days"
              type="number"
              min={1}
              max={30}
              hasError={Boolean(errors.admin_review_deadline_business_days)}
              {...register('admin_review_deadline_business_days', {
                valueAsNumber: true,
              })}
            />
            <span className="admin-rl-settings-meta">
              Default 3 hari kerja (pengingat otomatis dikirim di pertengahan
              tenggat).
            </span>
          </FormField>

          <FormField
            label="Batas Perbaikan Revisi Organisasi (Hari Kerja)"
            id="setting-revision-days"
            error={errors.revision_deadline_business_days?.message}
          >
            <Input
              id="setting-revision-days"
              type="number"
              min={1}
              max={30}
              hasError={Boolean(errors.revision_deadline_business_days)}
              {...register('revision_deadline_business_days', {
                valueAsNumber: true,
              })}
            />
            <span className="admin-rl-settings-meta">
              Default 3 hari kerja; jika lewat batas, pengajuan kedaluwarsa dan
              slot dilepas.
            </span>
          </FormField>

          <FormField
            label="Batas Unggah Scan SIK (Hari Kerja)"
            id="setting-sik-days"
            error={errors.sik_upload_deadline_business_days?.message}
          >
            <Input
              id="setting-sik-days"
              type="number"
              min={1}
              max={60}
              hasError={Boolean(errors.sik_upload_deadline_business_days)}
              {...register('sik_upload_deadline_business_days', {
                valueAsNumber: true,
              })}
            />
            <span className="admin-rl-settings-meta">
              Default 7 hari kerja setelah Surat Pengantar diterbitkan.
            </span>
          </FormField>

          {settingsQuery.data?.updated_at && (
            <p className="admin-rl-settings-meta">
              Terakhir diperbarui:{' '}
              {formatIsoDateTimeId(settingsQuery.data.updated_at)}
              {settingsQuery.data.updated_by
                ? ` oleh ${settingsQuery.data.updated_by.name}`
                : ''}
            </p>
          )}

          <div>
            <Button
              type="submit"
              variant="primary"
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending ? (
                <Loader2
                  size={15}
                  className="admin-rl-spin"
                  aria-hidden="true"
                />
              ) : (
                <Save size={15} aria-hidden="true" />
              )}
              <span>Simpan Pengaturan</span>
            </Button>
          </div>
        </form>
      </div>
    </Card>
  );
}

export function AdminRoomLoansPage() {
  const [activeTab, setActiveTab] = useState<AdminLoanTab>('initial');
  const [searchTerm, setSearchTerm] = useState('');

  const loansQuery = useQuery({
    queryKey: ADMIN_ROOM_LOANS_QUERY_KEYS.list(),
    queryFn: () => fetchAdminRoomLoans(),
  });

  const allLoans = useMemo(() => loansQuery.data ?? [], [loansQuery.data]);

  const counts = useMemo(() => {
    let initial = 0;
    let sik = 0;
    let waiting = 0;
    let approved = 0;
    let history = 0;

    for (const loan of allLoans) {
      if (loan.status === 'pending_verification') initial += 1;
      else if (loan.status === 'verifying_sik') sik += 1;
      else if (
        loan.status === 'awaiting_sik' ||
        loan.status === 'needs_revision'
      )
        waiting += 1;
      else if (loan.status === 'approved') approved += 1;
      else history += 1;
    }

    return { initial, sik, waiting, approved, history };
  }, [allLoans]);

  const visibleLoans = useMemo(() => {
    const activeConfig = TAB_CONFIG.find((tab) => tab.key === activeTab);
    const allowedStatuses = activeConfig?.statuses;
    if (!allowedStatuses) return [];

    const q = searchTerm.trim().toLowerCase();
    return allLoans.filter((loan) => {
      if (!allowedStatuses.includes(loan.status)) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        loan.event_name,
        loan.organization_name,
        loan.pic_name ?? '',
        loan.approval_code ?? '',
        loan.room?.code ?? '',
        loan.room?.name ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allLoans, activeTab, searchTerm]);

  const handleOpenDocument = async (
    doc: RoomLoanDocumentItem,
    preview: boolean,
  ) => {
    try {
      await openRoomLoanDocument(doc, preview);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Gagal membuka dokumen privat.'));
    }
  };

  return (
    <section
      className="admin-rl-page"
      aria-label="Peminjaman Ruangan Organisasi"
    >
      <header className="admin-rl-header">
        <div>
          <span className="admin-rl-header__eyebrow">
            Portal Sarpras & Kemahasiswaan
          </span>
          <h1 className="admin-rl-header__title">
            Peminjaman Ruangan Organisasi
          </h1>
          <p className="admin-rl-header__desc">
            Kelola verifikasi awal SPM dan penerbitan Surat Pengantar,
            verifikasi SIK, pengarsipan dokumen final, kode bukti persetujuan,
            serta batas hari kerja proses peminjaman.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          disabled={loansQuery.isFetching}
          onClick={() => void loansQuery.refetch()}
        >
          <RefreshCw
            size={14}
            className={loansQuery.isFetching ? 'admin-rl-spin' : undefined}
            aria-hidden="true"
          />
          <span>Muat Ulang</span>
        </Button>
      </header>

      <div className="admin-rl-kpi-grid">
        <div className="admin-rl-kpi-card">
          <span className="admin-rl-kpi-card__label">Verifikasi Awal</span>
          <span className="admin-rl-kpi-card__value">{counts.initial}</span>
        </div>
        <div className="admin-rl-kpi-card">
          <span className="admin-rl-kpi-card__label">Verifikasi SIK</span>
          <span className="admin-rl-kpi-card__value">{counts.sik}</span>
        </div>
        <div className="admin-rl-kpi-card">
          <span className="admin-rl-kpi-card__label">
            Menunggu SIK / Revisi
          </span>
          <span className="admin-rl-kpi-card__value">{counts.waiting}</span>
        </div>
        <div className="admin-rl-kpi-card">
          <span className="admin-rl-kpi-card__label">Disetujui</span>
          <span className="admin-rl-kpi-card__value">{counts.approved}</span>
        </div>
      </div>

      <div
        className="admin-rl-tabs-list"
        role="tablist"
        aria-label="Filter Tahap Peminjaman Ruangan"
      >
        {TAB_CONFIG.map((tab) => {
          const active = activeTab === tab.key;
          const badgeCount =
            tab.key === 'settings' || tab.key === 'mapping'
              ? null
              : counts[tab.key];

          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              className={`admin-rl-tab-btn ${active ? 'admin-rl-tab-btn--active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              <span>{tab.label}</span>
              {badgeCount !== null && (
                <span className="admin-rl-tab-count">{badgeCount}</span>
              )}
            </button>
          );
        })}
      </div>

      {activeTab === 'settings' ? (
        <RoomLoanSettingsTab />
      ) : activeTab === 'mapping' ? (
        <RoomMappingBoard />
      ) : (
        <>
          <div className="admin-rl-filter-bar">
            <div className="admin-rl-search-box">
              <FormField label="Cari Pengajuan" id="admin-rl-search">
                <div
                  style={{
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  <Search
                    size={15}
                    style={{
                      position: 'absolute',
                      left: '12px',
                      color: 'var(--color-ink-muted)',
                      pointerEvents: 'none',
                    }}
                    aria-hidden="true"
                  />
                  <Input
                    id="admin-rl-search"
                    type="search"
                    placeholder="Cari nama kegiatan, organisasi, PIC, ruangan, atau kode bukti..."
                    style={{ paddingLeft: '36px' }}
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                  />
                </div>
              </FormField>
            </div>
          </div>

          {loansQuery.isLoading ? (
            <Card>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--space-2)',
                  padding: 'var(--space-6)',
                }}
              >
                <Loader2
                  size={16}
                  className="admin-rl-spin"
                  aria-hidden="true"
                />
                <span>Memuat antrean peminjaman ruangan organisasi...</span>
              </div>
            </Card>
          ) : loansQuery.isError ? (
            <Alert tone="danger">
              {extractErrorMessage(
                loansQuery.error,
                'Gagal memuat data peminjaman ruangan.',
              )}
            </Alert>
          ) : visibleLoans.length === 0 ? (
            <Card>
              <div style={{ padding: 'var(--space-6)' }}>
                <p className="admin-rl-description">
                  <FileCheck2
                    size={16}
                    style={{
                      display: 'inline',
                      verticalAlign: '-3px',
                      marginRight: '6px',
                    }}
                    aria-hidden="true"
                  />
                  Tidak ada pengajuan peminjaman ruangan pada kategori ini.
                </p>
              </div>
            </Card>
          ) : (
            <div className="admin-rl-queue-list">
              {visibleLoans.map((loan) => (
                <AdminRoomLoanCard
                  key={loan.id}
                  loan={loan}
                  onOpenDocument={(doc, preview) =>
                    void handleOpenDocument(doc, preview)
                  }
                />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
