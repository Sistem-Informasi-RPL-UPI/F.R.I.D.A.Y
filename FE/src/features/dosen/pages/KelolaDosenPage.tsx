import {
  Briefcase,
  CalendarCheck2,
  ChevronDown,
  CloudUpload,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  Users,
} from 'lucide-react';
import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  parseDosenFile,
  useJadwalStore,
  type Dosen,
  type DosenStatus,
} from '../../../shared/jadwal';
import { Alert, Button } from '../../../shared/ui';

export function KelolaDosenPage() {
  const { dosenList, addDosen, updateDosen, deleteDosen, importDosenRows } =
    useJadwalStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | DosenStatus>('ALL');

  const [editingKode, setEditingKode] = useState<string | null>(null);
  const [kodeInput, setKodeInput] = useState('');
  const [namaInput, setNamaInput] = useState('');
  const [statusInput, setStatusInput] = useState<DosenStatus>('Dosen Tetap');

  const [feedback, setFeedback] = useState<{
    tone: 'info' | 'success' | 'warning' | 'danger';
    text: string;
  } | null>(null);

  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<{
    dosen: Dosen;
    affectedCount: number;
  } | null>(null);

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

  function resetForm() {
    setEditingKode(null);
    setKodeInput('');
    setNamaInput('');
    setStatusInput('Dosen Tetap');
  }

  function handleStartEdit(d: Dosen) {
    setEditingKode(d.kode);
    setKodeInput(d.kode);
    setNamaInput(d.nama);
    setStatusInput(d.status);
    setFeedback(null);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (editingKode) {
      const res = updateDosen(editingKode, {
        kode: kodeInput,
        nama: namaInput,
        status: statusInput,
      });
      if (!res.ok) {
        setFeedback({
          tone: 'danger',
          text: res.error ?? 'Gagal mengubah data dosen.',
        });
        return;
      }
      setFeedback({
        tone: res.warning ? 'warning' : 'success',
        text:
          res.warning ??
          `Data dosen ${kodeInput.trim().toUpperCase()} berhasil diperbarui.`,
      });
      resetForm();
    } else {
      const res = addDosen({
        kode: kodeInput,
        nama: namaInput,
        status: statusInput,
      });
      if (!res.ok) {
        setFeedback({
          tone: 'danger',
          text: res.error ?? 'Gagal menambah dosen.',
        });
        return;
      }
      setFeedback({
        tone: res.warning ? 'warning' : 'success',
        text:
          res.warning ??
          `Dosen ${kodeInput.trim().toUpperCase()} (${namaInput.trim()}) berhasil ditambahkan.`,
      });
      resetForm();
    }
  }

  function handleRequestDelete(d: Dosen) {
    const res = deleteDosen(d.kode, false);
    if (res.requiresConfirm) {
      setConfirmDeleteTarget({ dosen: d, affectedCount: res.affectedCount });
      return;
    }
    setFeedback({
      tone: 'info',
      text: `Dosen ${d.kode} (${d.nama}) telah dihapus.`,
    });
  }

  function handleConfirmForceDelete() {
    if (!confirmDeleteTarget) return;
    const { dosen, affectedCount } = confirmDeleteTarget;
    deleteDosen(dosen.kode, true);
    setConfirmDeleteTarget(null);
    setFeedback({
      tone: 'warning',
      text: `Dosen ${dosen.kode} (${dosen.nama}) dihapus dan dikosongkan pada ${affectedCount} mata kuliah.`,
    });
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
      setFeedback({
        tone: result.duplicateCount > 0 ? 'warning' : 'success',
        text: `Impor ${file.name} selesai: ${result.importedCount} dosen baru ditambahkan${dupText}.`,
      });
    } catch {
      setFeedback({
        tone: 'danger',
        text: 'Gagal membaca berkas impor dosen. Pastikan format .xlsx atau .csv sesuai.',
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
          <h4 className="kd-header-card__title">Kelola Dosen</h4>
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

      {feedback && <Alert tone={feedback.tone}>{feedback.text}</Alert>}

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

        <form onSubmit={handleSubmit} className="kd-form-grid">
          <div className="kd-field">
            <label htmlFor="dosen-kode" className="kd-field__label">
              Kode Dosen (Wajib, Unik)
            </label>
            <input
              id="dosen-kode"
              type="text"
              className="kd-input"
              placeholder="Contoh: DSN005"
              value={kodeInput}
              onChange={(e) => setKodeInput(e.target.value.toUpperCase())}
              required
            />
          </div>

          <div className="kd-field">
            <label htmlFor="dosen-nama" className="kd-field__label">
              Nama Lengkap &amp; Gelar (Wajib)
            </label>
            <input
              id="dosen-nama"
              type="text"
              className="kd-input"
              placeholder="Contoh: Dr. Ahmad Fauzi, M.Kom."
              value={namaInput}
              onChange={(e) => setNamaInput(e.target.value)}
              required
            />
          </div>

          <div className="kd-field">
            <label htmlFor="dosen-status" className="kd-field__label">
              Status Dosen
            </label>
            <div className="kd-select-wrap">
              <select
                id="dosen-status"
                className="kd-select"
                value={statusInput}
                onChange={(e) => setStatusInput(e.target.value as DosenStatus)}
              >
                <option value="Dosen Tetap">Dosen Tetap</option>
                <option value="Dosen Luar">Dosen Luar</option>
              </select>
              <ChevronDown
                size={16}
                strokeWidth={2}
                className="kd-select-wrap__chevron"
                aria-hidden="true"
              />
            </div>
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
              onClick={() => setStatusFilter('ALL')}
            >
              Semua ({stats.total})
            </button>
            <button
              type="button"
              className={`kd-filter-tab ${
                statusFilter === 'Dosen Tetap' ? 'kd-filter-tab--active' : ''
              }`}
              onClick={() => setStatusFilter('Dosen Tetap')}
            >
              Dosen Tetap ({stats.tetap})
            </button>
            <button
              type="button"
              className={`kd-filter-tab ${
                statusFilter === 'Dosen Luar' ? 'kd-filter-tab--active' : ''
              }`}
              onClick={() => setStatusFilter('Dosen Luar')}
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
              onChange={(e) => setSearch(e.target.value)}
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
                  <td colSpan={6} className="kd-table__empty">
                    Tidak ada data dosen yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredDosen.map((d) => (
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
      </section>

      {/* FR-D3: Modal Konfirmasi Hapus Dosen yang Masih Mengampu MK */}
      {confirmDeleteTarget && (
        <div className="ds-modal-backdrop" role="dialog" aria-modal="true">
          <div className="ds-modal">
            <h5>Konfirmasi Hapus Dosen</h5>
            <p>
              Dosen{' '}
              <strong>
                {confirmDeleteTarget.dosen.kode} —{' '}
                {confirmDeleteTarget.dosen.nama}
              </strong>{' '}
              saat ini masih mengampu{' '}
              <strong>{confirmDeleteTarget.affectedCount} mata kuliah</strong>.
            </p>
            <Alert tone="warning">
              Jika dihapus, kolom dosen pada {confirmDeleteTarget.affectedCount}{' '}
              mata kuliah terdampak akan dikosongkan dan perlu dipetakan ulang
              sebelum generate jadwal.
            </Alert>
            <div className="kd-modal-actions">
              <Button
                variant="outline"
                onClick={() => setConfirmDeleteTarget(null)}
              >
                Batal
              </Button>
              <Button variant="danger" onClick={handleConfirmForceDelete}>
                Hapus dan kosongkan dosen pada MK tersebut
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
