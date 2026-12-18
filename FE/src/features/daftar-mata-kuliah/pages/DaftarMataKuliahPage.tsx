import { EmptyState } from '@/shared/components';
import { AlertTriangle, Info, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import {
  buildFilteredCoursesCsv,
  buildFilteredCoursesXlsx,
  matchesProdiFilter,
  triggerBlobDownload,
  useJadwalCourses,
  useJadwalCourseActions,
  useJadwalRooms,
  type MataKuliah,
} from '../../../shared/jadwal';
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Input,
  Label,
  Pagination,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '../../../shared/ui';

function renderDosenCell(
  display: string | null | undefined,
  fallbackKode: string | null | undefined,
  isActiveBadge: boolean,
) {
  const raw = display ?? fallbackKode;
  if (!raw || raw === '-') {
    return <span className="dmk-muted">-</span>;
  }
  const parts = raw.split(/\s*[—–-]\s*/);
  const hasSplit = parts.length >= 2 && /^[A-Z0-9]+$/.test(parts[0]!.trim());

  return (
    <div className="dmk-dosen-cell">
      {hasSplit ? (
        <>
          <span className="dmk-dosen-cell__code">{parts[0]!.trim()}</span>
          <span className="dmk-dosen-cell__name">
            {parts.slice(1).join(' - ').trim()}
          </span>
        </>
      ) : (
        <span className="dmk-dosen-cell__name">{raw}</span>
      )}
      {isActiveBadge && (
        <span className="dmk-dosen-cell__active">(Jadwal Aktif)</span>
      )}
    </div>
  );
}

const DELETE_CONFIRM_PHRASE = 'Hapus data ini';
const PAGE_SIZE = 10;

export function DaftarMataKuliahPage() {
  const navigate = useNavigate();
  const { courses, readyCourses } = useJadwalCourses();
  const { clearAllCourses } = useJadwalCourseActions();
  const { rooms } = useJadwalRooms();

  const [semesterFilter, setSemesterFilter] = useState<string>('ALL');
  const [prodiFilter, setProdiFilter] = useState<string>('ALL');
  const [roomFilter, setRoomFilter] = useState<string>('ALL');
  const [search, setSearch] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [confirmClearAllOpen, setConfirmClearAllOpen] = useState(false);
  const [confirmClearAllText, setConfirmClearAllText] = useState('');

  // FR-L1: Filter bersifat AND (Semester, Prodi, Ruangan, Pencarian)
  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return readyCourses.filter((mk) => {
      if (semesterFilter !== 'ALL' && mk.semester !== semesterFilter) {
        return false;
      }
      if (!matchesProdiFilter(mk.prodi, prodiFilter)) {
        return false;
      }
      if (roomFilter !== 'ALL') {
        if (roomFilter === 'UNASSIGNED') {
          if (mk.segments.length > 0 || mk.kebutuhanRuang === 'Online') {
            return false;
          }
        } else if (roomFilter === 'ONLINE') {
          if (mk.kebutuhanRuang !== 'Online') return false;
        } else {
          const targetRoomId = Number(roomFilter);
          if (!mk.segments.some((s) => s.room === targetRoomId)) {
            return false;
          }
        }
      }
      if (!q) return true;
      return (
        mk.kode.toLowerCase().includes(q) ||
        mk.nama.toLowerCase().includes(q) ||
        mk.prodi.toLowerCase().includes(q) ||
        mk.kelas.toLowerCase().includes(q) ||
        (mk.dosen1?.display.toLowerCase().includes(q) ?? false) ||
        (mk.dosen2?.display.toLowerCase().includes(q) ?? false)
      );
    });
  }, [prodiFilter, readyCourses, roomFilter, search, semesterFilter]);

  const totalFilteredSks = useMemo(
    () => filteredCourses.reduce((acc, c) => acc + c.sks, 0),
    [filteredCourses],
  );

  const totalPages = Math.max(1, Math.ceil(filteredCourses.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedCourses = useMemo(
    () =>
      filteredCourses.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredCourses, safePage],
  );

  const prodiFileSuffix = useMemo(
    () =>
      prodiFilter === 'ALL'
        ? 'Semua_Prodi'
        : prodiFilter.trim().replace(/\s+/g, '_'),
    [prodiFilter],
  );

  function handleDownloadFilteredXlsx() {
    const sheetTitle =
      prodiFilter === 'ALL' ? 'Daftar Mata Kuliah' : `MK ${prodiFilter}`;
    const bytes = buildFilteredCoursesXlsx(filteredCourses, sheetTitle);
    const blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    triggerBlobDownload(blob, `Daftar_Mata_Kuliah_${prodiFileSuffix}.xlsx`);
  }

  function handleDownloadFilteredCsv() {
    const csv = buildFilteredCoursesCsv(filteredCourses);
    triggerBlobDownload(
      csv,
      `Daftar_Mata_Kuliah_${prodiFileSuffix}.csv`,
      'text/csv;charset=utf-8;',
    );
  }

  function handleViewInMatrix(mk: MataKuliah) {
    const firstSeg = mk.segments[0];
    const params = new URLSearchParams();
    if (firstSeg) {
      params.set('hari', firstSeg.day);
      params.set('gedung', firstSeg.gedung);
    }
    params.set('highlight', String(mk.id));
    navigate(`/admin/jadwal/matriks?${params.toString()}`);
  }

  function handleOpenClearAllModal() {
    setConfirmClearAllText('');
    setConfirmClearAllOpen(true);
  }

  function handleCloseClearAllModal() {
    setConfirmClearAllOpen(false);
    setConfirmClearAllText('');
  }

  function handleConfirmClearAll() {
    if (confirmClearAllText.trim() !== DELETE_CONFIRM_PHRASE) {
      return;
    }
    const deletedCount = courses.length;
    clearAllCourses();
    setConfirmClearAllOpen(false);
    setConfirmClearAllText('');
    toast.success('Data Mata Kuliah Dihapus', {
      description: `Seluruh ${deletedCount} data mata kuliah berhasil dihapus dari daftar dan peta jadwal.`,
    });
  }

  return (
    <div className="dmk-page">
      {/* Subheader & Export Actions */}
      <div className="dmk-header">
        <p className="dmk-header__desc">
          Kelola seluruh mata kuliah lintas semester, prodi, dan ruangan yang
          selalu sinkron dengan Matriks Mind Mapping.
        </p>

        <div className="dmk-header__actions">
          <button
            type="button"
            className="dmk-btn dmk-btn--excel"
            onClick={handleDownloadFilteredXlsx}
            disabled={filteredCourses.length === 0}
          >
            Unduh Excel (.xlsx)
          </button>
          <button
            type="button"
            className="dmk-btn dmk-btn--csv"
            onClick={handleDownloadFilteredCsv}
            disabled={filteredCourses.length === 0}
          >
            Unduh CSV
          </button>
          <button
            type="button"
            className="dmk-btn dmk-btn--danger"
            onClick={handleOpenClearAllModal}
            disabled={courses.length === 0}
          >
            <Trash2 size={15} strokeWidth={2} aria-hidden="true" />
            <span>Hapus Semua Data</span>
          </button>
        </div>
      </div>

      {/* FR-L5: Empty state guidance */}
      {readyCourses.length === 0 ? (
        <EmptyState
          title="Belum ada data mata kuliah di antrean jadwal"
          description="Unggah berkas Kaprodi atau tambah mata kuliah dari Integrator Jadwal."
          action={
            <Link
              to="/admin/integrator"
              className="ds-btn ds-btn--link min-h-11 text-primary underline"
            >
              Buka Integrator Jadwal
            </Link>
          }
        />
      ) : null}

      {/* FR-L1 & FR-L2: Panel Filter AND & Pengelompokan */}
      <section
        className="dmk-card dmk-filter-card"
        aria-label="Filter Mata Kuliah"
      >
        <div
          className="dmk-prodi-tabs"
          role="group"
          aria-label="Filter Program Studi"
        >
          {['ALL', 'PGSD', 'PGPAUD', 'TEKKOM', 'RPL', 'PMM', 'MKDU'].map(
            (p) => (
              <button
                key={p}
                type="button"
                className={`dmk-prodi-tab ${
                  prodiFilter === p ? 'dmk-prodi-tab--active' : ''
                }`}
                onClick={() => {
                  setProdiFilter(p);
                  setCurrentPage(1);
                }}
              >
                {p === 'ALL' ? 'Semua Prodi' : p}
              </button>
            ),
          )}
        </div>

        <div className="dmk-filter-grid">
          <div className="dmk-field">
            <label htmlFor="f-semester" className="dmk-field__label">
              Filter Semester
            </label>
            <Select
              value={semesterFilter}
              onValueChange={(val) => {
                if (val) {
                  setSemesterFilter(val);
                  setCurrentPage(1);
                }
              }}
            >
              <SelectTrigger id="f-semester" aria-label="Filter Semester">
                <SelectValue>
                  {(val: string | null) =>
                    !val || val === 'ALL'
                      ? 'Semua Semester (1–8)'
                      : `Semester ${val}`
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Semester (1–8)</SelectItem>
                {['1', '2', '3', '4', '5', '6', '7', '8'].map((s) => (
                  <SelectItem key={s} value={s}>
                    Semester {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="dmk-field">
            <label htmlFor="f-ruangan" className="dmk-field__label">
              Filter Ruangan
            </label>
            <Select
              value={roomFilter}
              onValueChange={(val) => {
                if (val) {
                  setRoomFilter(val);
                  setCurrentPage(1);
                }
              }}
            >
              <SelectTrigger id="f-ruangan" aria-label="Filter Ruangan">
                <SelectValue>
                  {(val: string | null) => {
                    if (!val || val === 'ALL') return 'Semua Ruangan';
                    if (val === 'UNASSIGNED')
                      return 'Belum Dapat Ruang (Parkir)';
                    if (val === 'ONLINE') return 'Online / Daring';
                    const matched = rooms.find((r) => String(r.id) === val);
                    if (!matched) return 'Semua Ruangan';
                    return matched.gedung === 'Smart Class & Lab'
                      ? `#${matched.urutan} — ${matched.kode} (${matched.label})`
                      : `#${matched.urutan} — ${matched.kode}`;
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Ruangan</SelectItem>
                <SelectItem value="UNASSIGNED">
                  Belum Dapat Ruang (Parkir)
                </SelectItem>
                <SelectItem value="ONLINE">Online / Daring</SelectItem>
                <SelectGroup>
                  <SelectLabel>Gedung B (1–18)</SelectLabel>
                  {rooms
                    .filter((r) => r.gedung === 'Gedung B')
                    .map((r) => (
                      <SelectItem key={r.id} value={String(r.id)}>
                        #{r.urutan} — {r.kode}
                      </SelectItem>
                    ))}
                </SelectGroup>
                <SelectGroup>
                  <SelectLabel>Gedung E (19–22)</SelectLabel>
                  {rooms
                    .filter((r) => r.gedung === 'Gedung E')
                    .map((r) => (
                      <SelectItem key={r.id} value={String(r.id)}>
                        #{r.urutan} — {r.kode}
                      </SelectItem>
                    ))}
                </SelectGroup>
                <SelectGroup>
                  <SelectLabel>Smart Class &amp; Lab (23–37)</SelectLabel>
                  {rooms
                    .filter((r) => r.gedung === 'Smart Class & Lab')
                    .map((r) => (
                      <SelectItem key={r.id} value={String(r.id)}>
                        #{r.urutan} — {r.kode} ({r.label})
                      </SelectItem>
                    ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="dmk-field">
            <label htmlFor="f-search" className="dmk-field__label">
              Pencarian
            </label>
            <div className="dmk-search-wrap">
              <input
                id="f-search"
                type="text"
                className="dmk-search-input"
                placeholder="Cari MK, kode, dosen, kelas..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
              />
              <Search
                size={16}
                strokeWidth={2}
                className="dmk-search-wrap__icon"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>
      </section>

      {/* FR-L4: Strip Ringkasan Hasil Filter */}
      <div className="dmk-summary-strip" role="status" aria-live="polite">
        <span className="dmk-summary-strip__icon" aria-hidden="true">
          <Info size={16} strokeWidth={2.2} />
        </span>
        <span className="dmk-summary-strip__text">
          Menampilkan <strong>{filteredCourses.length} Mata Kuliah</strong> •
          Total Beban: <strong>{totalFilteredSks} SKS</strong>
        </span>
      </div>

      {/* FR-L3: Tabel Daftar Mata Kuliah */}
      <section
        className="dmk-card dmk-table-card"
        aria-label="Tabel Daftar Mata Kuliah"
      >
        <div className="dmk-table-wrap">
          <table className="dmk-table">
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama Mata Kuliah</th>
                <th>Prodi</th>
                <th>Semester</th>
                <th>Kelas</th>
                <th>SKS</th>
                <th>Dosen 1</th>
                <th>Dosen 2</th>
                <th>Hari</th>
                <th>Jam</th>
                <th>Ruang</th>
                <th>Status</th>
                <th>Token PJMK</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredCourses.length === 0 ? (
                <tr>
                  <td colSpan={14}>
                    <EmptyState
                      title="Tidak ada mata kuliah yang sesuai filter"
                      description="Ubah kata kunci atau filter pencarian."
                    />
                  </td>
                </tr>
              ) : (
                paginatedCourses.map((mk) => (
                  <tr key={mk.id}>
                    <td className="dmk-table__code">{mk.kode}</td>
                    <td className="dmk-table__name">{mk.nama}</td>
                    <td>{mk.prodi}</td>
                    <td>{mk.semester}</td>
                    <td>{mk.kelas}</td>
                    <td className="dmk-table__sks">{mk.sksDisplay}</td>
                    <td>
                      {renderDosenCell(
                        mk.dosen1?.display,
                        mk.kodeDosen1,
                        Boolean(
                          mk.kodeDosen2 && mk.activeDosenMode === 'dosen1',
                        ),
                      )}
                    </td>
                    <td>
                      {renderDosenCell(
                        mk.dosen2?.display,
                        mk.kodeDosen2,
                        Boolean(
                          mk.kodeDosen2 && mk.activeDosenMode === 'dosen2',
                        ),
                      )}
                    </td>
                    <td className="dmk-table__day">{mk.hariDisplay}</td>
                    <td className="dmk-table__time">{mk.timeDisplay}</td>
                    <td className="dmk-table__room">{mk.ruangDisplay}</td>
                    <td>
                      <span
                        className={`dmk-status-pill ${
                          mk.status === 'Online'
                            ? 'dmk-status-pill--online'
                            : mk.status === 'Terpisah'
                              ? 'dmk-status-pill--split'
                              : mk.status === 'Terjadwal'
                                ? 'dmk-status-pill--scheduled'
                                : 'dmk-status-pill--parked'
                        }`}
                      >
                        <span
                          className="dmk-status-pill__dot"
                          aria-hidden="true"
                        />
                        <span>{mk.status}</span>
                      </span>
                    </td>
                    <td>
                      <code className="dmk-token-pill">{mk.pjmkToken}</code>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="dmk-matrix-btn"
                        onClick={() => handleViewInMatrix(mk)}
                      >
                        Lihat di Matriks
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={safePage}
          totalItems={filteredCourses.length}
          pageSize={PAGE_SIZE}
          onPageChange={setCurrentPage}
          ariaLabel="Navigasi halaman daftar mata kuliah"
          itemLabel="mata kuliah"
        />
      </section>

      <AlertDialog
        open={confirmClearAllOpen}
        onOpenChange={(open) => {
          if (!open) handleCloseClearAllModal();
        }}
      >
        <AlertDialogContent className="max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Konfirmasi Hapus Semua Data</AlertDialogTitle>
            <AlertDialogDescription>
              Anda akan menghapus seluruh{' '}
              <strong>{courses.length} data mata kuliah</strong> dari daftar
              mata kuliah dan peta jadwal.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-4">
            <Alert tone="warning">
              <AlertTriangle aria-hidden="true" />
              <AlertDescription>
                Tindakan ini akan mengosongkan seluruh antrean mata kuliah serta
                penempatan jadwal pada Matriks Mind Mapping. Data master dosen
                tetap aman dan tidak ikut terhapus.
              </AlertDescription>
            </Alert>
            <div className="space-y-2">
              <Label htmlFor="dmk-confirm-clear-all-input">
                Ketik <strong>{DELETE_CONFIRM_PHRASE}</strong> untuk konfirmasi
              </Label>
              <Input
                id="dmk-confirm-clear-all-input"
                type="text"
                placeholder={DELETE_CONFIRM_PHRASE}
                value={confirmClearAllText}
                onChange={(e) => setConfirmClearAllText(e.target.value)}
                autoComplete="off"
              />
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={handleCloseClearAllModal}>
              Batal
            </AlertDialogCancel>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleConfirmClearAll}
              disabled={confirmClearAllText.trim() !== DELETE_CONFIRM_PHRASE}
            >
              Ya, Hapus Semua Data
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
