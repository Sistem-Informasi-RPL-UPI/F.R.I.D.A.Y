import { EmptyState } from '@/shared/components';
import {
  AlertTriangle,
  Briefcase,
  CalendarCheck2,
  CloudUpload,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  Users,
} from 'lucide-react';
import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  hasLetters,
  isValidLecturerCode,
} from '../../../shared/lib/validation';
import {
  parseDosenFile,
  useJadwalDosen,
  type Dosen,
  type DosenStatus,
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
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../shared/ui';

const DELETE_CONFIRM_PHRASE = 'Hapus data ini';
const PAGE_SIZE = 10;

export function KelolaDosenPage() {
  const { dosenList, addDosen, updateDosen, deleteDosen, importDosenRows } =
    useJadwalDosen();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | DosenStatus>('ALL');
  const [currentPage, setCurrentPage] = useState(1);

  const [editingKode, setEditingKode] = useState<string | null>(null);
  const [kodeInput, setKodeInput] = useState('');
  const [namaInput, setNamaInput] = useState('');
  const [statusInput, setStatusInput] = useState<DosenStatus>('Dosen Tetap');
  const [formErrors, setFormErrors] = useState<{
    kode?: string;
    nama?: string;
  }>({});

  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<{
    dosen: Dosen;
    affectedCount: number;
  } | null>(null);
  const [confirmDeleteText, setConfirmDeleteText] = useState('');

  const stats = useMemo(() => {
    const total = dosenList.length;
    const tetap = dosenList.filter((d) => d.status === 'Dosen Tetap').length;
    const luar = dosenList.filter((d) => d.status === 'Dosen Luar').length;
    const belumMengampu = dosenList.filter((d) => d.jumlahMk === 0).length;
    return { total, tetap, luar, belumMengampu };
  }, [dosenList]);

  const filteredDosen = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dosenList.filter((d) => {
      if (statusFilter !== 'ALL' && d.status !== statusFilter) return false;
      if (!q) return true;
      return (
        d.kode.toLowerCase().includes(q) ||
        d.nama.toLowerCase().includes(q) ||
        d.status.toLowerCase().includes(q)
      );
    });
  }, [dosenList, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredDosen.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedDosen = useMemo(
    () => filteredDosen.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredDosen, safePage],
  );

  function resetForm() {
    setEditingKode(null);
    setKodeInput('');
    setNamaInput('');
    setStatusInput('Dosen Tetap');
    setFormErrors({});
  }

  function handleStartEdit(d: Dosen) {
    setEditingKode(d.kode);
    setKodeInput(d.kode);
    setNamaInput(d.nama);
    setStatusInput(d.status);
    setFormErrors({});
  }

  function validateDosenForm(): { kode?: string; nama?: string } {
    const errors: { kode?: string; nama?: string } = {};
    const cleanKode = kodeInput.trim().toUpperCase();
    const cleanNama = namaInput.trim();

    if (!cleanKode) {
      errors.kode = 'Kode dosen wajib diisi.';
    } else if (!isValidLecturerCode(cleanKode)) {
      errors.kode = 'Kode dosen harus 2–20 karakter (huruf, angka, - atau _).';
    } else {
      const duplicate = dosenList.some(
        (d) =>
          d.kode.toUpperCase() === cleanKode &&
          d.kode.toUpperCase() !== (editingKode ?? '').toUpperCase(),
      );
      if (duplicate) {
        errors.kode = 'Kode dosen sudah terdaftar.';
      }
    }

    if (!cleanNama) {
      errors.nama = 'Nama lengkap dosen wajib diisi.';
    } else if (cleanNama.length < 3) {
      errors.nama = 'Nama dosen minimal 3 karakter.';
    } else if (cleanNama.length > 120) {
      errors.nama = 'Nama dosen maksimal 120 karakter.';
    } else if (!hasLetters(cleanNama)) {
      errors.nama = 'Nama dosen harus mengandung huruf.';
    }

    return errors;
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const nextErrors = validateDosenForm();
    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      return;
    }
    setFormErrors({});
    if (editingKode) {
      const res = updateDosen(editingKode, {
        kode: kodeInput,
        nama: namaInput,
        status: statusInput,
      });
      if (!res.ok) {
        toast.error('Gagal Mengubah Dosen', {
          description: res.error ?? 'Gagal mengubah data dosen.',
        });
        return;
      }
      const updateDesc =
        res.warning ??
        `Data dosen ${kodeInput.trim().toUpperCase()} berhasil diperbarui.`;
      if (res.warning) {
        toast.warning('Data Dosen Diperbarui', { description: updateDesc });
      } else {
        toast.success('Data Dosen Diperbarui', { description: updateDesc });
      }
      resetForm();
    } else {
      const res = addDosen({
        kode: kodeInput,
        nama: namaInput,
        status: statusInput,
      });
      if (!res.ok) {
        toast.error('Gagal Menambah Dosen', {
          description: res.error ?? 'Gagal menambah dosen.',
        });
        return;
      }
      const addDesc =
        res.warning ??
        `Dosen ${kodeInput.trim().toUpperCase()} (${namaInput.trim()}) berhasil ditambahkan.`;
      if (res.warning) {
        toast.warning('Data Dosen Ditambahkan', { description: addDesc });
      } else {
        toast.success('Data Dosen Ditambahkan', { description: addDesc });
      }
      resetForm();
    }
  }

  function handleRequestDelete(d: Dosen) {
    setConfirmDeleteText('');
    setConfirmDeleteTarget({ dosen: d, affectedCount: d.jumlahMk });
  }

  function handleCloseDeleteModal() {
    setConfirmDeleteTarget(null);
    setConfirmDeleteText('');
  }

  function handleConfirmForceDelete() {
    if (
      !confirmDeleteTarget ||
      confirmDeleteText.trim() !== DELETE_CONFIRM_PHRASE
    ) {
      return;
    }
    const { dosen, affectedCount } = confirmDeleteTarget;
    deleteDosen(dosen.kode, true);
    setConfirmDeleteTarget(null);
    setConfirmDeleteText('');
    const deleteDesc =
      affectedCount > 0
        ? `Dosen ${dosen.kode} (${dosen.nama}) dihapus dan dikosongkan pada ${affectedCount} mata kuliah.`
        : `Dosen ${dosen.kode} (${dosen.nama}) telah dihapus.`;
    if (affectedCount > 0) {
      toast.warning('Data Dosen Dihapus', { description: deleteDesc });
    } else {
      toast.success('Data Dosen Dihapus', { description: deleteDesc });
    }
  }

  async function handleFileImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseDosenFile(file);
      const result = importDosenRows(rows);
      const dupText =
        result.duplicateCount > 0
          ? ` (${result.duplicateCount} kode duplikat dilewati tanpa menimpa data: ${result.duplicates.slice(0, 5).join(', ')})`
          : '';
      const importDesc = `Impor ${file.name} selesai: ${result.importedCount} dosen baru ditambahkan${dupText}.`;
      if (result.duplicateCount > 0) {
        toast.warning('Impor Data Dosen Selesai', { description: importDesc });
      } else {
        toast.success('Impor Data Dosen Selesai', { description: importDesc });
      }
    } catch {
      toast.error('Gagal Mengimpor Dosen', {
        description:
          'Gagal membaca berkas impor dosen. Pastikan format .xlsx atau .csv sesuai.',
      });
    } finally {
      e.target.value = '';
    }
  }

  return (
    <div className="kd-page">
      {/* Page Header Card */}
      <header className="kd-card kd-header-card">
        <div className="kd-header-card__info">
          <span className="kd-eyebrow-pill">Data Dosen • 6.1</span>
          <p className="kd-header-card__desc">
            Pendaftaran master kode dosen unik, status kepegawaian, dan impor
            berkas data dosen (.xlsx / .csv).
          </p>
        </div>

        <label className="kd-import-btn">
          <CloudUpload size={17} strokeWidth={2} aria-hidden="true" />
          <span>Impor Dosen (.xlsx / .csv)</span>
          <input
            type="file"
            accept=".xlsx,.csv,.txt"
            onChange={handleFileImport}
            className="kd-sr-file"
          />
        </label>
      </header>

      {/* FR-D5: 4 Kartu Statistik */}
      <section className="kd-kpi-grid" aria-label="Statistik Data Dosen">
        <div className="kd-kpi-card">
          <div className="kd-kpi-card__icon" aria-hidden="true">
            <Users size={22} strokeWidth={2} />
          </div>
          <div className="kd-kpi-card__body">
            <span className="kd-kpi-card__label">Total Dosen</span>
            <span className="kd-kpi-card__value">{stats.total}</span>
          </div>
        </div>

        <div className="kd-kpi-card">
          <div className="kd-kpi-card__icon" aria-hidden="true">
            <CalendarCheck2 size={22} strokeWidth={2} />
          </div>
          <div className="kd-kpi-card__body">
            <span className="kd-kpi-card__label">Dosen Tetap</span>
            <span className="kd-kpi-card__value">{stats.tetap}</span>
          </div>
        </div>

        <div className="kd-kpi-card">
          <div className="kd-kpi-card__icon" aria-hidden="true">
            <Briefcase size={22} strokeWidth={2} />
          </div>
          <div className="kd-kpi-card__body">
            <span className="kd-kpi-card__label">Dosen Luar</span>
            <span className="kd-kpi-card__value">{stats.luar}</span>
          </div>
        </div>

        <div className="kd-kpi-card">
          <div className="kd-kpi-card__icon" aria-hidden="true">
            <Star size={22} strokeWidth={2} fill="currentColor" />
          </div>
          <div className="kd-kpi-card__body">
            <span className="kd-kpi-card__label">Belum Mengampu MK</span>
            <span className="kd-kpi-card__value">{stats.belumMengampu}</span>
          </div>
        </div>
      </section>

      {/* Form Tambah / Ubah Dosen */}
      <section className="kd-card kd-form-card" aria-label="Form Data Dosen">
        <div className="kd-section-heading">
          <SlidersHorizontal
            size={18}
            strokeWidth={2.1}
            className="kd-section-heading__icon"
            aria-hidden="true"
          />
          <h6 className="kd-section-heading__title">
            {editingKode ? `Ubah Dosen (${editingKode})` : 'Tambah Dosen Baru'}
          </h6>
        </div>

        <form onSubmit={handleSubmit} className="kd-form-grid" noValidate>
          <div className="kd-field">
            <label htmlFor="dosen-kode" className="kd-field__label">
              Kode Dosen (Wajib, Unik)
            </label>
            <input
              id="dosen-kode"
              type="text"
              className={`kd-input ${formErrors.kode ? 'ds-input--error' : ''}`}
              placeholder="Contoh: DSN005"
              value={kodeInput}
              aria-invalid={Boolean(formErrors.kode)}
              onChange={(e) => {
                setKodeInput(e.target.value.toUpperCase());
                if (formErrors.kode) {
                  setFormErrors((prev) => ({ ...prev, kode: undefined }));
                }
              }}
            />
            {formErrors.kode ? (
              <span className="ds-field__error" role="alert">
                {formErrors.kode}
              </span>
            ) : null}
          </div>

          <div className="kd-field">
            <label htmlFor="dosen-nama" className="kd-field__label">
              Nama Lengkap &amp; Gelar (Wajib)
            </label>
            <input
              id="dosen-nama"
              type="text"
              className={`kd-input ${formErrors.nama ? 'ds-input--error' : ''}`}
              placeholder="Contoh: Dr. Ahmad Fauzi, M.Kom."
              value={namaInput}
              aria-invalid={Boolean(formErrors.nama)}
              onChange={(e) => {
                setNamaInput(e.target.value);
                if (formErrors.nama) {
                  setFormErrors((prev) => ({ ...prev, nama: undefined }));
                }
              }}
            />
            {formErrors.nama ? (
              <span className="ds-field__error" role="alert">
                {formErrors.nama}
              </span>
            ) : null}
          </div>

          <div className="kd-field">
            <label htmlFor="dosen-status" className="kd-field__label">
              Status Dosen
            </label>
            <Select
              value={statusInput}
              onValueChange={(val) => {
                if (val) setStatusInput(val as DosenStatus);
              }}
            >
              <SelectTrigger id="dosen-status" aria-label="Status Dosen">
                <SelectValue>{(val: string | null) => val ?? ''}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Dosen Tetap">Dosen Tetap</SelectItem>
                <SelectItem value="Dosen Luar">Dosen Luar</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="kd-form-actions">
            <button type="submit" className="kd-submit-btn">
              {!editingKode && (
                <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
              )}
              <span>{editingKode ? 'Simpan Perubahan' : 'Tambah Dosen'}</span>
            </button>
            {editingKode && (
              <button
                type="button"
                className="kd-cancel-btn"
                onClick={resetForm}
              >
                Batal
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Tabel & Filter Dosen */}
      <section
        className="kd-card kd-table-card"
        aria-label="Daftar Master Dosen"
      >
        <div className="kd-toolbar">
          <div
            className="kd-filter-tabs"
            role="group"
            aria-label="Filter Status Dosen"
          >
            <button
              type="button"
              className={`kd-filter-tab ${
                statusFilter === 'ALL' ? 'kd-filter-tab--active' : ''
              }`}
              onClick={() => {
                setStatusFilter('ALL');
                setCurrentPage(1);
              }}
            >
              Semua ({stats.total})
            </button>
            <button
              type="button"
              className={`kd-filter-tab ${
                statusFilter === 'Dosen Tetap' ? 'kd-filter-tab--active' : ''
              }`}
              onClick={() => {
                setStatusFilter('Dosen Tetap');
                setCurrentPage(1);
              }}
            >
              Dosen Tetap ({stats.tetap})
            </button>
            <button
              type="button"
              className={`kd-filter-tab ${
                statusFilter === 'Dosen Luar' ? 'kd-filter-tab--active' : ''
              }`}
              onClick={() => {
                setStatusFilter('Dosen Luar');
                setCurrentPage(1);
              }}
            >
              Dosen Luar ({stats.luar})
            </button>
          </div>

          <div className="kd-search-wrap">
            <Search
              size={16}
              strokeWidth={2}
              className="kd-search-wrap__icon"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Cari dosen"
              className="kd-search-input"
              placeholder="Cari kode atau nama dosen..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>
        </div>

        <div className="kd-table-wrap">
          <table className="kd-table">
            <thead>
              <tr>
                <th>Kode Dosen</th>
                <th>Nama Dosen</th>
                <th>Status</th>
                <th>Jumlah MK</th>
                <th>Total SKS</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredDosen.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState
                      title="Tidak ada dosen yang sesuai filter"
                      description="Ubah kata kunci atau filter pencarian."
                    />
                  </td>
                </tr>
              ) : (
                paginatedDosen.map((d) => (
                  <tr key={d.kode}>
                    <td className="kd-table__code">{d.kode}</td>
                    <td className="kd-table__name">{d.nama}</td>
                    <td>
                      <span
                        className={`kd-status-badge ${
                          d.status === 'Dosen Tetap'
                            ? 'kd-status-badge--tetap'
                            : 'kd-status-badge--luar'
                        }`}
                      >
                        {d.status}
                      </span>
                    </td>
                    <td className="kd-table__metric">{d.jumlahMk} MK</td>
                    <td className="kd-table__metric">{d.totalSks} SKS</td>
                    <td>
                      <div className="kd-row-actions">
                        <button
                          type="button"
                          className="kd-action-btn kd-action-btn--edit"
                          onClick={() => handleStartEdit(d)}
                        >
                          Ubah
                        </button>
                        <button
                          type="button"
                          className="kd-action-btn kd-action-btn--delete"
                          onClick={() => handleRequestDelete(d)}
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={safePage}
          totalItems={filteredDosen.length}
          pageSize={PAGE_SIZE}
          onPageChange={setCurrentPage}
          ariaLabel="Navigasi halaman daftar dosen"
          itemLabel="dosen"
        />
      </section>

      {/* Modal Konfirmasi Hapus Dosen dengan Verifikasi Ketik */}
      <AlertDialog
        open={confirmDeleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) handleCloseDeleteModal();
        }}
      >
        {confirmDeleteTarget ? (
          <AlertDialogContent className="max-w-lg">
            <AlertDialogHeader>
              <AlertDialogTitle>Konfirmasi Hapus Dosen</AlertDialogTitle>
              <AlertDialogDescription>
                Anda akan menghapus data dosen{' '}
                <strong>
                  {confirmDeleteTarget.dosen.kode} —{' '}
                  {confirmDeleteTarget.dosen.nama}
                </strong>
                {confirmDeleteTarget.affectedCount > 0 ? (
                  <>
                    {' '}
                    yang saat ini masih mengampu{' '}
                    <strong>
                      {confirmDeleteTarget.affectedCount} mata kuliah
                    </strong>
                  </>
                ) : null}
                .
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-4">
              {confirmDeleteTarget.affectedCount > 0 ? (
                <Alert tone="warning">
                  <AlertTriangle aria-hidden="true" />
                  <AlertDescription>
                    Jika dihapus, kolom dosen pada{' '}
                    {confirmDeleteTarget.affectedCount} mata kuliah terdampak
                    akan dikosongkan dan perlu dipetakan ulang sebelum generate
                    jadwal.
                  </AlertDescription>
                </Alert>
              ) : null}
              <div className="space-y-2">
                <Label htmlFor="kd-confirm-delete-input">
                  Ketik <strong>{DELETE_CONFIRM_PHRASE}</strong> untuk
                  konfirmasi
                </Label>
                <Input
                  id="kd-confirm-delete-input"
                  type="text"
                  placeholder={DELETE_CONFIRM_PHRASE}
                  value={confirmDeleteText}
                  onChange={(e) => setConfirmDeleteText(e.target.value)}
                  autoComplete="off"
                />
              </div>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={handleCloseDeleteModal}>
                Batal
              </AlertDialogCancel>
              <Button
                variant="destructive"
                size="sm"
                onClick={handleConfirmForceDelete}
                disabled={confirmDeleteText.trim() !== DELETE_CONFIRM_PHRASE}
              >
                {confirmDeleteTarget.affectedCount > 0
                  ? 'Hapus & Kosongkan Dosen MK'
                  : 'Hapus Dosen'}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        ) : null}
      </AlertDialog>
    </div>
  );
}
