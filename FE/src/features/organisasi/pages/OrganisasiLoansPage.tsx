import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Calendar,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Info,
  Loader2,
  MapPin,
  ShieldCheck,
  Upload,
  Users,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { ApiError } from '../../../shared/api/client';
import {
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
  cancelOrganizationRoomLoan,
  fetchMyRoomLoans,
  openRoomLoanDocument,
  reviseOrganizationRoomLoan,
  submitOrganizationSik,
  type RoomLoanDocumentItem,
  type RoomLoanItem,
  type RoomLoanStatus,
} from '../api/organisasiApi';
import { LoanStatusStepper } from '../components/LoanStatusStepper';
import { OrgNotificationPanel } from '../components/OrgNotificationPanel';
import {
  formatFileSize,
  getRoomLoanStatusMeta,
  validateUploadFile,
} from '../utils/roomLoanHelpers';

type FilterTab = 'all' | 'active' | 'needs_action' | 'approved' | 'closed';

const ACTIVE_STATUSES: ReadonlyArray<RoomLoanStatus> = [
  'pending_verification',
  'verifying_sik',
];
const ACTION_STATUSES: ReadonlyArray<RoomLoanStatus> = [
  'needs_revision',
  'awaiting_sik',
];
const CLOSED_STATUSES: ReadonlyArray<RoomLoanStatus> = [
  'completed',
  'rejected',
  'cancelled',
  'expired',
];

const FILTER_TABS: ReadonlyArray<{ key: FilterTab; label: string }> = [
  { key: 'all', label: 'Semua' },
  { key: 'needs_action', label: 'Butuh Aksi (Revisi / SIK)' },
  { key: 'active', label: 'Dalam Proses' },
  { key: 'approved', label: 'Disetujui' },
  { key: 'closed', label: 'Selesai / Ditutup' },
];

function RevisionFormBox({ loan }: { loan: RoomLoanItem }) {
  const queryClient = useQueryClient();
  const isSikStage = loan.revision_stage === 'sik';

  const [eventName, setEventName] = useState(loan.event_name);
  const [picName, setPicName] = useState(loan.pic_name ?? '');
  const [picPhone, setPicPhone] = useState(loan.pic_phone ?? '');
  const [attendeeCount, setAttendeeCount] = useState(loan.attendee_count);
  const [revisionFile, setRevisionFile] = useState<File | null>(null);
  const [supportingFiles, setSupportingFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);

  const reviseMutation = useMutation({
    mutationFn: () => {
      if (!revisionFile) {
        throw new Error('File revisi wajib dipilih.');
      }
      return isSikStage
        ? reviseOrganizationRoomLoan(loan.id, {
            sik_file: revisionFile,
            supporting_files: supportingFiles,
          })
        : reviseOrganizationRoomLoan(loan.id, {
            event_name: eventName,
            pic_name: picName,
            pic_phone: picPhone,
            attendee_count: attendeeCount,
            spm_file: revisionFile,
          });
    },
    onSuccess: () => {
      toast.success(
        'Revisi berkas berhasil dikirim ke admin untuk verifikasi.',
      );
      void queryClient.invalidateQueries({
        queryKey: ['organisasi', 'room-loans'],
      });
      void queryClient.invalidateQueries({
        queryKey: ORGANISASI_QUERY_KEYS.notifications,
      });
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal mengirim revisi.',
      );
    },
  });

  function handleMainFileChange(file: File | null) {
    setRevisionFile(file);
    setFileError(validateUploadFile(file, true));
  }

  return (
    <div className="org-action-box org-action-box--warning">
      <div className="org-action-box__header">
        <AlertTriangle size={16} aria-hidden="true" />
        <span>
          Perlu Revisi (
          {isSikStage ? 'Tahap Verifikasi SIK' : 'Tahap Berkas SPM'})
        </span>
      </div>

      <p className="org-action-box__desc">
        <strong>Catatan Admin:</strong> {loan.revision_note ?? '-'}
      </p>

      {loan.expires_at && (
        <p className="org-action-box__desc">
          Tenggat revisi:{' '}
          <strong>{formatIsoDateTimeId(loan.expires_at)}</strong> (Slot ruangan
          tetap ditahan selama dalam batas waktu revisi).
        </p>
      )}

      {!isSikStage && (
        <div className="org-form-grid">
          <FormField id={`rev-event-${loan.id}`} label="Nama Kegiatan">
            <Input
              id={`rev-event-${loan.id}`}
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
            />
          </FormField>
          <FormField id={`rev-pic-${loan.id}`} label="Penanggung Jawab (PIC)">
            <Input
              id={`rev-pic-${loan.id}`}
              value={picName}
              onChange={(e) => setPicName(e.target.value)}
            />
          </FormField>
          <FormField id={`rev-phone-${loan.id}`} label="No. Telepon PIC">
            <Input
              id={`rev-phone-${loan.id}`}
              value={picPhone}
              onChange={(e) => setPicPhone(e.target.value)}
            />
          </FormField>
          <FormField id={`rev-attendee-${loan.id}`} label="Jumlah Peserta">
            <Input
              id={`rev-attendee-${loan.id}`}
              type="number"
              min={1}
              max={loan.room?.capacity ?? 2000}
              value={attendeeCount}
              onChange={(e) => setAttendeeCount(Number(e.target.value))}
            />
          </FormField>
        </div>
      )}

      <div className="org-file-field">
        <label
          htmlFor={`rev-file-${loan.id}`}
          className="org-file-field__label"
        >
          Unggah Ulang {isSikStage ? 'Scan SIK' : 'File SPM'} (PDF/JPG/PNG,
          Maks. 10 MB)
        </label>
        <input
          id={`rev-file-${loan.id}`}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
          className="org-file-input"
          onChange={(e) => handleMainFileChange(e.target.files?.[0] ?? null)}
        />
        {fileError && (
          <p role="alert" className="org-file-hint--error">
            {fileError}
          </p>
        )}
      </div>

      {isSikStage && (
        <div className="org-file-field">
          <label
            htmlFor={`rev-supp-${loan.id}`}
            className="org-file-field__label"
          >
            Dokumen Pendukung Tambahan (Opsional, maks. 5 file)
          </label>
          <input
            id={`rev-supp-${loan.id}`}
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            className="org-file-input"
            onChange={(e) =>
              setSupportingFiles(Array.from(e.target.files ?? []).slice(0, 5))
            }
          />
        </div>
      )}

      <div className="org-action-box__footer">
        <Button
          variant="primary"
          size="sm"
          disabled={
            reviseMutation.isPending || !revisionFile || Boolean(fileError)
          }
          onClick={() => reviseMutation.mutate()}
        >
          {reviseMutation.isPending ? (
            <>
              <Loader2 size={14} className="pj-spin" aria-hidden="true" />
              <span>Mengirim Revisi...</span>
            </>
          ) : (
            <>
              <Upload size={14} aria-hidden="true" />
              <span>Kirim Perbaikan</span>
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

function SubmitSikBox({ loan }: { loan: RoomLoanItem }) {
  const queryClient = useQueryClient();
  const [sikFile, setSikFile] = useState<File | null>(null);
  const [supportingFiles, setSupportingFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);

  const sikMutation = useMutation({
    mutationFn: () => {
      if (!sikFile) {
        throw new Error('File scan SIK wajib diunggah.');
      }
      return submitOrganizationSik(loan.id, {
        sik_file: sikFile,
        supporting_files: supportingFiles,
      });
    },
    onSuccess: () => {
      toast.success(
        'Scan SIK berhasil diunggah dan menunggu verifikasi akhir admin.',
      );
      void queryClient.invalidateQueries({
        queryKey: ['organisasi', 'room-loans'],
      });
      void queryClient.invalidateQueries({
        queryKey: ORGANISASI_QUERY_KEYS.notifications,
      });
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal mengunggah SIK.',
      );
    },
  });

  function handleSikChange(file: File | null) {
    setSikFile(file);
    setFileError(validateUploadFile(file, true));
  }

  return (
    <div className="org-action-box">
      <div className="org-action-box__header">
        <Info size={16} aria-hidden="true" />
        <span>Langkah Berikutnya: Urus SIK Offline &amp; Unggah Scan SIK</span>
      </div>

      <p className="org-action-box__desc">
        Unduh <strong>Surat Pengantar</strong> di daftar dokumen di atas, bawa
        ke Bagian Arsip dan Akademik untuk pengurusan <strong>SIK</strong>{' '}
        secara offline, lalu unggah hasil scan SIK sebelum{' '}
        <strong>
          {formatIsoDateTimeId(loan.sik_deadline_at ?? loan.expires_at)}
        </strong>
        .
      </p>

      <div className="org-file-field">
        <label
          htmlFor={`sik-file-${loan.id}`}
          className="org-file-field__label"
        >
          Upload Scan SIK (PDF/JPG/PNG — Maks. 10 MB)
        </label>
        <input
          id={`sik-file-${loan.id}`}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
          className="org-file-input"
          onChange={(e) => handleSikChange(e.target.files?.[0] ?? null)}
        />
        {sikFile && !fileError && (
          <p className="org-file-hint--ok">
            File siap unggah: <strong>{sikFile.name}</strong> (
            {formatFileSize(sikFile.size)})
          </p>
        )}
        {fileError && (
          <p role="alert" className="org-file-hint--error">
            {fileError}
          </p>
        )}
      </div>

      <div className="org-file-field">
        <label
          htmlFor={`sik-supp-${loan.id}`}
          className="org-file-field__label"
        >
          Dokumen Pendukung (Opsional, maks. 5 file: rundown, daftar panitia,
          dll.)
        </label>
        <input
          id={`sik-supp-${loan.id}`}
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
          className="org-file-input"
          onChange={(e) => {
            const selected = Array.from(e.target.files ?? []).slice(0, 5);
            const invalid = selected.find((f) => validateUploadFile(f, false));
            if (invalid) {
              toast.error(
                `${invalid.name}: ${validateUploadFile(invalid, false)}`,
              );
              return;
            }
            setSupportingFiles(selected);
          }}
        />
      </div>

      <div className="org-action-box__footer">
        <Button
          variant="primary"
          size="sm"
          disabled={sikMutation.isPending || !sikFile || Boolean(fileError)}
          onClick={() => sikMutation.mutate()}
        >
          {sikMutation.isPending ? (
            <>
              <Loader2 size={14} className="pj-spin" aria-hidden="true" />
              <span>Mengunggah SIK...</span>
            </>
          ) : (
            <>
              <Upload size={14} aria-hidden="true" />
              <span>Kirim Scan SIK</span>
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

export function OrganisasiLoansPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [confirmCancelId, setConfirmCancelId] = useState<number | null>(null);

  const loansQuery = useQuery({
    queryKey: ORGANISASI_QUERY_KEYS.myLoans('all'),
    queryFn: () => fetchMyRoomLoans(),
  });

  const cancelMutation = useMutation({
    mutationFn: (loanId: number) => cancelOrganizationRoomLoan(loanId),
    onSuccess: () => {
      setConfirmCancelId(null);
      toast.success(
        'Pengajuan peminjaman dibatalkan dan slot ruangan telah dilepaskan.',
      );
      void queryClient.invalidateQueries({
        queryKey: ['organisasi', 'room-loans'],
      });
      void queryClient.invalidateQueries({
        queryKey: ORGANISASI_QUERY_KEYS.notifications,
      });
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal membatalkan pengajuan.',
      );
    },
  });

  const allLoans = useMemo(() => loansQuery.data ?? [], [loansQuery.data]);

  const counts = useMemo<Record<FilterTab, number>>(() => {
    let needsAction = 0;
    let active = 0;
    let approved = 0;
    let closed = 0;

    for (const loan of allLoans) {
      if (ACTION_STATUSES.includes(loan.status)) needsAction += 1;
      else if (ACTIVE_STATUSES.includes(loan.status)) active += 1;
      else if (loan.status === 'approved') approved += 1;
      else if (CLOSED_STATUSES.includes(loan.status)) closed += 1;
    }

    return {
      all: allLoans.length,
      needs_action: needsAction,
      active,
      approved,
      closed,
    };
  }, [allLoans]);

  const filteredLoans = useMemo(() => {
    switch (activeTab) {
      case 'needs_action':
        return allLoans.filter((l) => ACTION_STATUSES.includes(l.status));
      case 'active':
        return allLoans.filter((l) => ACTIVE_STATUSES.includes(l.status));
      case 'approved':
        return allLoans.filter((l) => l.status === 'approved');
      case 'closed':
        return allLoans.filter((l) => CLOSED_STATUSES.includes(l.status));
      default:
        return allLoans;
    }
  }, [allLoans, activeTab]);

  async function handleOpenDoc(doc: RoomLoanDocumentItem, inline: boolean) {
    try {
      await openRoomLoanDocument(doc, inline);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'Tidak dapat membuka dokumen tersebut.',
      );
    }
  }

  return (
    <div className="org-page">
      <header className="org-page-header">
        <div>
          <span className="org-page-header__eyebrow">
            PEMANTAUAN PENGAJUAN ORGANISASI
          </span>
          <h3 className="org-page-header__title">
            Status Peminjaman, Surat Pengantar &amp; Upload SIK
          </h3>
          <p className="org-page-header__desc">
            Pantau progres verifikasi admin, perbaiki berkas bila diminta
            revisi, unduh surat pengantar, unggah scan SIK, dan akses bukti
            persetujuan resmi.
          </p>
        </div>

        <Link to="/organisasi/ruangan">
          <Button variant="primary" size="md">
            + Ajukan Ruangan Baru
          </Button>
        </Link>
      </header>

      {/* KPI Ringkasan Pengajuan */}
      <div className="org-kpi-grid" aria-label="Ringkasan Status Pengajuan">
        <div className="org-kpi-card">
          <span className="org-kpi-card__label">Total Pengajuan</span>
          <span className="org-kpi-card__value">{counts.all}</span>
        </div>
        <div className="org-kpi-card">
          <span className="org-kpi-card__label">Butuh Aksi (Revisi / SIK)</span>
          <span className="org-kpi-card__value">{counts.needs_action}</span>
        </div>
        <div className="org-kpi-card">
          <span className="org-kpi-card__label">Dalam Verifikasi Admin</span>
          <span className="org-kpi-card__value">{counts.active}</span>
        </div>
        <div className="org-kpi-card">
          <span className="org-kpi-card__label">Disetujui</span>
          <span className="org-kpi-card__value">{counts.approved}</span>
        </div>
      </div>

      <OrgNotificationPanel />

      <div className="org-tabs-bar" role="tablist" aria-label="Filter status">
        {FILTER_TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`org-tab-btn ${isActive ? 'org-tab-btn--active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              <span>{tab.label}</span>
              <span className="org-tab-count">{counts[tab.key]}</span>
            </button>
          );
        })}
      </div>

      {loansQuery.isLoading ? (
        <Card>
          <div className="org-loading-box">
            <Loader2 size={18} className="pj-spin" aria-hidden="true" />
            <span>Memuat daftar pengajuan peminjaman ruangan...</span>
          </div>
        </Card>
      ) : filteredLoans.length === 0 ? (
        <Card>
          <div className="org-empty-state">
            <FileText size={28} aria-hidden="true" />
            <h4 className="org-empty-state__title">Belum Ada Pengajuan</h4>
            <p className="org-empty-state__desc">
              Belum ada pengajuan peminjaman ruangan pada kategori ini.
            </p>
            <Link to="/organisasi/ruangan">
              <Button variant="outline" size="sm">
                Pilih Ruangan Sekarang
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="org-loan-list">
          {filteredLoans.map((loan) => {
            const statusMeta = getRoomLoanStatusMeta(loan.status);
            return (
              <article
                key={loan.id}
                data-testid={`org-loan-card-${loan.id}`}
                className="org-loan-card"
              >
                <div className="org-loan-card__head">
                  <div>
                    <div className="org-loan-card__badges">
                      <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      {loan.is_holding_slot && (
                        <Badge tone="secondary">Slot Ruangan Ditahan</Badge>
                      )}
                      {loan.approval_code && loan.is_approval_valid && (
                        <Badge tone="success">
                          <span className="org-mono">
                            Kode Bukti: {loan.approval_code}
                          </span>
                        </Badge>
                      )}
                    </div>
                    <h4 className="org-loan-card__title">{loan.event_name}</h4>
                    <span className="org-loan-card__sub">
                      {loan.organization_name} • Diajukan pada{' '}
                      {formatIsoDateTimeId(loan.created_at)}
                    </span>
                  </div>

                  <div className="org-loan-card__actions">
                    {loan.status === 'approved' && loan.is_approval_valid && (
                      <Link to={`/organisasi/pengajuan/${loan.id}/bukti`}>
                        <Button variant="primary" size="sm">
                          <ShieldCheck size={15} aria-hidden="true" />
                          <span>Halaman Bukti Persetujuan</span>
                        </Button>
                      </Link>
                    )}

                    {loan.is_holding_slot &&
                      (confirmCancelId === loan.id ? (
                        <>
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={cancelMutation.isPending}
                            onClick={() => cancelMutation.mutate(loan.id)}
                          >
                            Ya, Batalkan Pengajuan
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setConfirmCancelId(null)}
                          >
                            Batal
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirmCancelId(loan.id)}
                        >
                          <XCircle size={14} aria-hidden="true" />
                          <span>Batalkan</span>
                        </Button>
                      ))}
                  </div>
                </div>

                {/* Stepper Status */}
                <LoanStatusStepper loan={loan} />

                {/* Ringkasan Ruangan, Waktu, PIC & Tenggat */}
                <div className="org-meta-grid">
                  <div className="org-meta-item">
                    <span className="org-meta-item__label">Ruangan</span>
                    <span className="org-meta-item__value">
                      <MapPin size={13} aria-hidden="true" />
                      <span className="org-mono">
                        {loan.room?.short_code ?? loan.room?.code ?? '-'}
                      </span>
                      <span>• {loan.room?.name ?? '-'}</span>
                    </span>
                  </div>

                  <div className="org-meta-item">
                    <span className="org-meta-item__label">
                      Tanggal &amp; Jam
                    </span>
                    <span className="org-meta-item__value">
                      <Calendar size={13} aria-hidden="true" />
                      <span>
                        {loan.day_name}, {formatIsoDateId(loan.booking_date)} (
                        <span className="org-mono">
                          {loan.start_time}–{loan.end_time}
                        </span>
                        )
                      </span>
                    </span>
                  </div>

                  <div className="org-meta-item">
                    <span className="org-meta-item__label">
                      Penanggung Jawab &amp; Peserta
                    </span>
                    <span className="org-meta-item__value">
                      <Users size={13} aria-hidden="true" />
                      <span>
                        {loan.pic_name ?? '-'} ({loan.pic_phone ?? '-'}) •{' '}
                        {loan.attendee_count} orang
                      </span>
                    </span>
                  </div>

                  {loan.expires_at && (
                    <div className="org-meta-item">
                      <span className="org-meta-item__label">
                        Batas Waktu Tahap Ini
                      </span>
                      <span className="org-meta-item__value">
                        <Clock size={13} aria-hidden="true" />
                        <span>{formatIsoDateTimeId(loan.expires_at)}</span>
                      </span>
                    </div>
                  )}
                </div>

                {/* Alasan Penolakan / Kedaluwarsa */}
                {loan.status === 'rejected' && loan.rejection_reason && (
                  <Alert tone="danger">
                    <strong>Alasan Penolakan:</strong> {loan.rejection_reason}
                  </Alert>
                )}
                {loan.status === 'expired' && (
                  <Alert tone="danger">
                    Pengajuan ini kedaluwarsa karena melewati batas waktu
                    proses. Slot ruangan telah dilepaskan.
                  </Alert>
                )}

                {/* Daftar Dokumen (Surat Pengantar hanya muncul jika sudah tersedia) */}
                <div>
                  <h5 className="org-section-label">
                    Dokumen Terkait ({loan.documents.length})
                  </h5>
                  {loan.documents.length === 0 ? (
                    <p className="org-muted-text">
                      Belum ada dokumen terlampir.
                    </p>
                  ) : (
                    <div className="org-doc-grid">
                      {loan.documents.map((doc) => {
                        const isSp = doc.document_type === 'surat_pengantar';
                        const isFinal = doc.document_type === 'final';
                        return (
                          <div
                            key={doc.id}
                            className={`org-doc-item ${isSp || isFinal ? 'org-doc-item--highlight' : ''}`}
                          >
                            <div className="org-doc-item__info">
                              <span className="org-doc-item__type">
                                {doc.document_type_label} (v{doc.version})
                              </span>
                              <span
                                className="org-doc-item__name"
                                title={doc.original_filename}
                              >
                                {doc.original_filename}
                              </span>
                              <span className="org-doc-item__meta">
                                {formatFileSize(doc.size_bytes)}
                              </span>
                            </div>
                            <div className="org-doc-actions">
                              <Button
                                size="sm"
                                variant="outline"
                                aria-label={`Lihat ${doc.original_filename}`}
                                onClick={() => void handleOpenDoc(doc, true)}
                              >
                                <ExternalLink size={14} aria-hidden="true" />
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                aria-label={`Unduh ${doc.original_filename}`}
                                onClick={() => void handleOpenDoc(doc, false)}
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

                {/* Aksi Interaktif berdasarkan Status */}
                {loan.status === 'needs_revision' && (
                  <RevisionFormBox loan={loan} />
                )}

                {loan.status === 'awaiting_sik' && <SubmitSikBox loan={loan} />}

                {loan.status === 'approved' && loan.is_approval_valid && (
                  <Alert tone="success">
                    <div className="org-inline-banner-row">
                      <span>
                        <FileCheck2
                          size={15}
                          style={{
                            display: 'inline',
                            verticalAlign: '-2px',
                            marginRight: '6px',
                          }}
                          aria-hidden="true"
                        />
                        Peminjaman telah <strong>Disetujui</strong>. Tunjukkan
                        Halaman Bukti Persetujuan ke petugas gedung saat hari
                        pelaksanaan.
                      </span>
                      <Link to={`/organisasi/pengajuan/${loan.id}/bukti`}>
                        <Button variant="primary" size="sm">
                          Buka Bukti Persetujuan
                        </Button>
                      </Link>
                    </div>
                  </Alert>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
