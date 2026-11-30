import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { ApiError, shouldUseBackendApi } from '../../../shared/api/client';
import {
  Alert,
  Badge,
  Button,
  Card,
  FormField,
  Input,
} from '../../../shared/ui';
import { AUTH_ME_QUERY_KEY, useCurrentUser } from '../../auth';
import {
  DEMO_PJ_USER,
  fetchClaimableRequirements,
  fetchMyPjAssignment,
  PJ_QUERY_KEYS,
  submitPjAssignment,
  type ClaimableRequirement,
} from '../api/pjApi';

export function PjClaimPage() {
  const queryClient = useQueryClient();
  const useBackend = shouldUseBackendApi();
  const userQuery = useCurrentUser(useBackend);
  const user = useBackend ? (userQuery.data ?? DEMO_PJ_USER) : DEMO_PJ_USER;

  const assignmentQuery = useQuery({
    queryKey: PJ_QUERY_KEYS.assignment,
    queryFn: fetchMyPjAssignment,
  });

  const requirementsQuery = useQuery({
    queryKey: PJ_QUERY_KEYS.requirements,
    queryFn: fetchClaimableRequirements,
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReqId, setSelectedReqId] = useState<number | null>(null);
  const [notes, setNotes] = useState('');

  const claimMutation = useMutation({
    mutationFn: ({ reqId, noteText }: { reqId: number; noteText: string }) =>
      submitPjAssignment(reqId, noteText),
    onSuccess: () => {
      toast.success('Pengajuan PJ berhasil dikirim. Menunggu ACC Admin.');
      setSelectedReqId(null);
      setNotes('');
      void queryClient.invalidateQueries({
        queryKey: PJ_QUERY_KEYS.assignment,
      });
      void queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError ? err.message : 'Gagal mengirim pengajuan PJ.';
      toast.error(msg);
    },
  });

  const assignment = assignmentQuery.data ?? null;
  const canSubmitClaim = !assignment || assignment.status === 'rejected';

  const filteredRequirements = useMemo(() => {
    const list = requirementsQuery.data ?? [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((req) => {
      const code = req.course?.code.toLowerCase() ?? '';
      const name = req.course?.name.toLowerCase() ?? '';
      const lecturer = req.lecturer?.name.toLowerCase() ?? '';
      const cls = req.student_class?.name.toLowerCase() ?? '';
      return (
        code.includes(q) ||
        name.includes(q) ||
        lecturer.includes(q) ||
        cls.includes(q)
      );
    });
  }, [requirementsQuery.data, searchQuery]);

  function handleClaimSubmit(req: ClaimableRequirement) {
    if (!useBackend) {
      toast.info(
        'Mode demo offline: pengajuan PJ hanya aktif saat terhubung ke API.',
      );
      return;
    }
    claimMutation.mutate({ reqId: req.id, noteText: notes });
  }

  return (
    <div className="pj-page">
      <header className="pj-page-header">
        <div>
          <span className="pj-page-header__eyebrow">
            PENUGASAN PJ MATA KULIAH
          </span>
          <h3 className="pj-page-header__title">Klaim &amp; Status PJ Kelas</h3>
          <p className="pj-page-header__desc">
            Satu akun PJ mewakili satu pasangan mata kuliah dan kelas dari
            jadwal resmi. Identitas Anda otomatis diambil dari akun dan tidak
            dapat diubah.
          </p>
        </div>
      </header>

      {/* Identitas Akun Terkunci */}
      <section
        className="pj-identity-banner"
        aria-label="Identitas PJ terkunci"
      >
        <div className="pj-identity-grid">
          <div className="pj-meta-item">
            <span className="pj-meta-item__label">Nama Lengkap</span>
            <span className="pj-meta-item__value">{user.name}</span>
          </div>
          <div className="pj-meta-item">
            <span className="pj-meta-item__label">NIM</span>
            <span className="pj-meta-item__value pj-mono">
              {user.nim_nip ?? '-'}
            </span>
          </div>
          <div className="pj-meta-item">
            <span className="pj-meta-item__label">Program Studi</span>
            <span className="pj-meta-item__value">
              {user.study_program?.name ?? '-'}
            </span>
          </div>
          <div className="pj-meta-item">
            <span className="pj-meta-item__label">Email Akun</span>
            <span className="pj-meta-item__value">{user.email}</span>
          </div>
        </div>
      </section>

      {/* Status Penugasan Saat Ini */}
      {assignmentQuery.isLoading ? (
        <Card>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-2)',
            }}
          >
            <Loader2 size={18} className="pj-spin" aria-hidden="true" />
            <span>Memuat status penugasan PJ...</span>
          </div>
        </Card>
      ) : assignment ? (
        <Card>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: 'var(--space-4)',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div
                style={{
                  display: 'flex',
                  gap: 'var(--space-2)',
                  marginBottom: 'var(--space-2)',
                }}
              >
                <Badge
                  tone={
                    assignment.status === 'approved'
                      ? 'success'
                      : assignment.status === 'rejected'
                        ? 'danger'
                        : 'accent'
                  }
                >
                  {assignment.status === 'approved'
                    ? 'Disetujui Admin'
                    : assignment.status === 'rejected'
                      ? 'Ditolak Admin'
                      : 'Menunggu ACC Admin'}
                </Badge>
              </div>
              <h4 style={{ margin: '0 0 var(--space-1)' }}>
                <span className="pj-mono">
                  {assignment.schedule_requirement?.course?.code ?? '-'}
                </span>{' '}
                — {assignment.schedule_requirement?.course?.name ?? '-'}
              </h4>
              <p
                style={{
                  margin: 0,
                  color: 'var(--color-ink-secondary)',
                  fontSize: '0.9rem',
                }}
              >
                Kelas{' '}
                {assignment.schedule_requirement?.student_class?.name ?? '-'} •{' '}
                {assignment.schedule_requirement?.lecturer?.name ?? '-'} (NIP:{' '}
                <span className="pj-mono">
                  {assignment.schedule_requirement?.lecturer?.nip ?? '-'}
                </span>
                )
              </p>
            </div>

            {assignment.status === 'approved' && (
              <Link to="/pj/jadwal">
                <Button variant="primary" size="md">
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>Buka Jadwal Kelas Saya</span>
                </Button>
              </Link>
            )}
          </div>

          {assignment.status === 'pending' && (
            <Alert tone="warning" style={{ marginTop: 'var(--space-4)' }}>
              <Clock
                size={16}
                style={{
                  display: 'inline',
                  verticalAlign: '-3px',
                  marginRight: '6px',
                }}
                aria-hidden="true"
              />
              Pengajuan PJ Anda sedang menunggu persetujuan admin. Anda belum
              dapat mengajukan perubahan jadwal sebelum disetujui.
            </Alert>
          )}

          {assignment.status === 'rejected' && (
            <Alert tone="danger" style={{ marginTop: 'var(--space-4)' }}>
              <ShieldAlert
                size={16}
                style={{
                  display: 'inline',
                  verticalAlign: '-3px',
                  marginRight: '6px',
                }}
                aria-hidden="true"
              />
              Ditolak: {assignment.rejection_reason ?? 'Tidak memenuhi syarat.'}{' '}
              Anda dapat memilih kembali mata kuliah dan kelas di bawah ini.
            </Alert>
          )}
        </Card>
      ) : (
        <Alert tone="info">
          Anda belum mengajukan diri sebagai PJ kelas. Pilih salah satu pasangan
          mata kuliah dan kelas resmi di bawah ini untuk diverifikasi admin.
        </Alert>
      )}

      {/* Daftar Pilihan Klaim jika Belum Approved / Pending */}
      {canSubmitClaim && (
        <section
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-4)',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 'var(--space-3)',
              flexWrap: 'wrap',
            }}
          >
            <h4 style={{ margin: 0 }}>Pilih Mata Kuliah &amp; Kelas Resmi</h4>
            <div style={{ position: 'relative', minWidth: '260px' }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--color-ink-muted)',
                }}
                aria-hidden="true"
              />
              <Input
                aria-label="Cari mata kuliah atau kelas"
                placeholder="Cari kode MK, nama MK, dosen, kelas..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ paddingLeft: '36px' }}
              />
            </div>
          </div>

          {requirementsQuery.isLoading ? (
            <Card>Memuat daftar mata kuliah terjadwal...</Card>
          ) : filteredRequirements.length === 0 ? (
            <Card>
              <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>
                Tidak ada jadwal resmi yang cocok dengan pencarian Anda.
              </p>
            </Card>
          ) : (
            <div className="pj-cards-grid">
              {filteredRequirements.map((req) => {
                const isSelected = selectedReqId === req.id;
                return (
                  <article
                    key={req.id}
                    className={`pj-schedule-card ${isSelected ? 'pj-schedule-card--selected' : ''}`}
                  >
                    <div className="pj-schedule-card__top">
                      <Badge tone="primary">
                        <span className="pj-mono">
                          {req.course?.code ?? '-'}
                        </span>
                      </Badge>
                      <Badge
                        tone={req.has_approved_pj ? 'secondary' : 'success'}
                      >
                        {req.has_approved_pj
                          ? `Sudah ada PJ: ${req.approved_pj_name ?? '-'}`
                          : 'Belum Ada PJ'}
                      </Badge>
                    </div>

                    <h5 className="pj-schedule-card__course">
                      {req.course?.name ?? '-'}
                    </h5>

                    <div className="pj-schedule-card__details">
                      <div className="pj-schedule-card__detail-row">
                        <UserCheck size={15} aria-hidden="true" />
                        <span>
                          {req.lecturer?.name ?? '-'} (NIP:{' '}
                          <span className="pj-mono">
                            {req.lecturer?.nip ?? '-'}
                          </span>
                          )
                        </span>
                      </div>
                      <div className="pj-schedule-card__detail-row">
                        <ShieldCheck size={15} aria-hidden="true" />
                        <span>
                          Kelas {req.student_class?.name ?? '-'} •{' '}
                          {req.student_class?.student_count ?? 0} mahasiswa •{' '}
                          {req.course?.sks ?? 0} SKS
                        </span>
                      </div>
                    </div>

                    {isSelected ? (
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 'var(--space-3)',
                        }}
                      >
                        <FormField
                          id={`claim-notes-${req.id}`}
                          label="Catatan Pengajuan (Opsional)"
                        >
                          <Input
                            id={`claim-notes-${req.id}`}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Contoh: Ketua kelas / PJ resmi semester ini"
                          />
                        </FormField>
                        <div className="pj-schedule-card__actions">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedReqId(null)}
                          >
                            Batal
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={claimMutation.isPending}
                            onClick={() => handleClaimSubmit(req)}
                          >
                            {claimMutation.isPending && (
                              <Loader2
                                size={14}
                                className="pj-spin"
                                aria-hidden="true"
                              />
                            )}
                            <span>Kirim Pengajuan PJ</span>
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="pj-schedule-card__actions">
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={req.has_approved_pj}
                          onClick={() => setSelectedReqId(req.id)}
                        >
                          {req.has_approved_pj
                            ? 'Sudah Terisi'
                            : 'Ajukan Sebagai PJ'}
                        </Button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
