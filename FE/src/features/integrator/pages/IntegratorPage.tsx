import {
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  Info,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import {
  hasLetters,
  isValidCourseCode,
  isValidLecturerCode,
} from '../../../shared/lib/validation';
import {
  buildFilteredCoursesXlsx,
  buildFullMatrixXlsx,
  downloadKaprodiTemplate,
  KEBUTUHAN_RUANG_OPTIONS,
  matchesProdiFilter,
  parseCourseFile,
  PRODI_OPTIONS,
  sortMatrixRooms,
  triggerBlobDownload,
  useJadwalStore,
  type DosenStatus,
  type KebutuhanRuang,
  type MataKuliah,
} from '../../../shared/jadwal';
import { ConfirmDialog } from '../../../shared/components';
import {
  Alert,
  Badge,
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  FormField,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../shared/ui';

const NO_DOSEN2_VALUE = '__none__';

export function IntegratorPage() {
  const navigate = useNavigate();
  const {
    rooms,
    pengaturanWaktu,
    dosenList,
    readyCourses,
    pendingDosenCourses,
    uploadedFiles,
    lastAudit,
    dedicatedLabRouting,
    setDedicatedLabRouting,
    importCourseRows,
    addManualCourse,
    mapPendingCourseLecturers,
    autoRegisterAllPendingLecturers,
    addDosen,
    deleteCourse,
    clearAllCourses,
    generateSchedule,
  } = useJadwalStore();

  function handleExportQueueMatrixXlsx() {
    const matrixRooms = sortMatrixRooms(rooms);
    const bytes = buildFullMatrixXlsx(
      matrixRooms,
      readyCourses,
      pengaturanWaktu,
    );
    const blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    triggerBlobDownload(blob, 'Matriks_Jadwal_Perkuliahan_2023_2024.xlsx');
  }

  function handleExportQueueCoursesXlsx() {
    const bytes = buildFilteredCoursesXlsx(readyCourses, 'Daftar Mata Kuliah');
    const blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    triggerBlobDownload(blob, 'Daftar_Mata_Kuliah_Semua_Prodi.xlsx');
  }

  const [prodiFilter, setProdiFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [showLabOptions, setShowLabOptions] = useState(false);
  const [showBalancingDetail, setShowBalancingDetail] = useState(false);
  const [auditDismissed, setAuditDismissed] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [clearExportConfirmed, setClearExportConfirmed] = useState(false);

  // Manual course modal state (FR-M12)
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [mProdi, setMProdi] = useState<string>('RPL');
  const [mKode, setMKode] = useState('');
  const [mNama, setMNama] = useState('');
  const [mSks, setMSks] = useState<number>(3);
  const [mSemester, setMSemester] = useState('3');
  const [mKelas, setMKelas] = useState('3A');
  const [mDosen1, setMDosen1] = useState('');
  const [mDosen2, setMDosen2] = useState('');
  const [mDosenSearch, setMDosenSearch] = useState('');
  const [mRuang, setMRuang] = useState<KebutuhanRuang>('Ruang Kelas Biasa');
  const [manualErrors, setManualErrors] = useState<
    Partial<
      Record<
        'kode' | 'nama' | 'sks' | 'semester' | 'kelas' | 'dosen1' | 'dosen2',
        string
      >
    >
  >({});

  // Mapping pending lecturer state (FR-M9)
  const [mappingCourse, setMappingCourse] = useState<MataKuliah | null>(null);
  const [mapKode1, setMapKode1] = useState('');
  const [mapKode2, setMapKode2] = useState('');
  const [newDosenKode, setNewDosenKode] = useState('');
  const [newDosenNama, setNewDosenNama] = useState('');
  const [newDosenStatus, setNewDosenStatus] =
    useState<DosenStatus>('Dosen Tetap');
  const [mapErrors, setMapErrors] = useState<
    Partial<
      Record<'mapKode1' | 'mapKode2' | 'newDosenKode' | 'newDosenNama', string>
    >
  >({});

  // Queue statistics (FR-M11)
  const stats = useMemo(() => {
    const totalMk = readyCourses.length;
    const totalSks = readyCourses.reduce((acc, c) => acc + c.sks, 0);
    const activeCodeSet = new Set<string>();
    for (const c of readyCourses) {
      if (c.kodeDosen1) activeCodeSet.add(c.kodeDosen1);
      if (c.kodeDosen2) activeCodeSet.add(c.kodeDosen2);
    }
    let customScheduleLecturers = 0;
    for (const code of activeCodeSet) {
      const d = dosenList.find((item) => item.kode === code);
      if (d?.ketersediaan.isCustom) customScheduleLecturers++;
    }
    const teamTeaching = readyCourses.filter((c) =>
      Boolean(c.kodeDosen2),
    ).length;

    return {
      totalMk,
      totalSks,
      dosenPengampu: activeCodeSet.size,
      customScheduleLecturers,
      teamTeaching,
    };
  }, [dosenList, readyCourses]);

  const filteredQueue = useMemo(() => {
    const q = search.trim().toLowerCase();
    return readyCourses.filter((c) => {
      if (!matchesProdiFilter(c.prodi, prodiFilter)) return false;
      if (!q) return true;
      return (
        c.kode.toLowerCase().includes(q) ||
        c.nama.toLowerCase().includes(q) ||
        c.prodi.toLowerCase().includes(q) ||
        c.kelas.toLowerCase().includes(q) ||
        (c.dosen1?.display.toLowerCase().includes(q) ?? false) ||
        (c.dosen2?.display.toLowerCase().includes(q) ?? false)
      );
    });
  }, [prodiFilter, readyCourses, search]);

  const searchableDosenOptions = useMemo(() => {
    const q = mDosenSearch.trim().toLowerCase();
    if (!q) return dosenList;
    return dosenList.filter(
      (d) =>
        d.kode.toLowerCase().includes(q) || d.nama.toLowerCase().includes(q),
    );
  }, [dosenList, mDosenSearch]);

  async function handleMultiFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).sort((a, b) =>
      a.name.localeCompare(b.name, 'id', {
        numeric: true,
        sensitivity: 'base',
      }),
    );
    if (files.length === 0) return;

    let totalAccepted = 0;
    let totalAutoDosen = 0;
    let totalRejected = 0;

    for (const file of files) {
      try {
        const rows = await parseCourseFile(file);
        const res = importCourseRows(rows, file.name);
        totalAccepted += res.acceptedCount;
        totalAutoDosen += res.autoRegisteredDosenCount;
        totalRejected += res.rejectedCount;
      } catch {
        totalRejected++;
      }
    }

    e.target.value = '';
    const autoDosenNote =
      totalAutoDosen > 0
        ? `, serta ${totalAutoDosen} dosen baru otomatis terdaftar ke Kelola Dosen`
        : '';
    const summaryText = `Ringkasan Unggah (${files.length} berkas): ${totalAccepted} MK langsung masuk antrean siap generate${autoDosenNote}${totalRejected > 0 ? ` (${totalRejected} baris duplikat/ditolak)` : ''}.`;
    if (totalAccepted === 0 && totalRejected > 0) {
      toast.warning('Unggah Berkas Selesai', { description: summaryText });
    } else {
      toast.success('Unggah Berkas Berhasil', { description: summaryText });
    }
  }

  function handleOpenManualModal() {
    setMDosen1(dosenList[0]?.kode ?? '');
    setMDosen2('');
    setMDosenSearch('');
    setManualErrors({});
    setManualModalOpen(true);
  }

  function handleSubmitManualCourse(e: FormEvent) {
    e.preventDefault();
    const nextErrors: Partial<
      Record<
        'kode' | 'nama' | 'sks' | 'semester' | 'kelas' | 'dosen1' | 'dosen2',
        string
      >
    > = {};
    const cleanKode = mKode.trim().toUpperCase();
    const cleanNama = mNama.trim();
    const cleanSemester = mSemester.trim();
    const cleanKelas = mKelas.trim();

    if (!cleanKode) {
      nextErrors.kode = 'Kode mata kuliah wajib diisi.';
    } else if (!isValidCourseCode(cleanKode)) {
      nextErrors.kode =
        'Kode MK harus 2–20 karakter alfanumerik (contoh: RL405).';
    }

    if (!cleanNama) {
      nextErrors.nama = 'Nama mata kuliah wajib diisi.';
    } else if (cleanNama.length < 3) {
      nextErrors.nama = 'Nama mata kuliah minimal 3 karakter.';
    } else if (cleanNama.length > 120) {
      nextErrors.nama = 'Nama mata kuliah maksimal 120 karakter.';
    } else if (!hasLetters(cleanNama)) {
      nextErrors.nama = 'Nama mata kuliah harus mengandung huruf.';
    }

    if (!Number.isInteger(mSks) || mSks < 1 || mSks > 6) {
      nextErrors.sks = 'SKS harus berupa angka bulat 1–6.';
    }

    const semesterNum = Number(cleanSemester);
    if (
      !cleanSemester ||
      !/^\d+$/.test(cleanSemester) ||
      !Number.isInteger(semesterNum) ||
      semesterNum < 1 ||
      semesterNum > 14
    ) {
      nextErrors.semester = 'Semester harus berupa angka 1–14.';
    }

    if (!cleanKelas) {
      nextErrors.kelas = 'Kelas wajib diisi.';
    } else if (cleanKelas.length > 30) {
      nextErrors.kelas = 'Kelas maksimal 30 karakter.';
    }

    if (!mDosen1.trim()) {
      nextErrors.dosen1 = 'Dosen 1 wajib dipilih.';
    }

    if (mDosen2.trim() && mDosen2.trim() === mDosen1.trim()) {
      nextErrors.dosen2 = 'Dosen 2 tidak boleh sama dengan Dosen 1.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setManualErrors(nextErrors);
      return;
    }
    setManualErrors({});

    const res = addManualCourse({
      prodi: mProdi,
      kode: cleanKode,
      nama: cleanNama,
      sks: mSks,
      semester: cleanSemester,
      kelas: cleanKelas,
      kodeDosen1: mDosen1,
      kodeDosen2: mDosen2 || null,
      kebutuhanRuang: mRuang,
    });

    if (!res.ok) {
      toast.error('Gagal Menambahkan Mata Kuliah', {
        description: res.error ?? 'Gagal menambahkan mata kuliah.',
      });
      return;
    }

    setManualModalOpen(false);
    setMKode('');
    setMNama('');
    toast.success('Mata Kuliah Ditambahkan', {
      description: `Berhasil menambahkan ${res.createdCount} baris mata kuliah ke antrean.`,
    });
  }

  function openMappingModal(mk: MataKuliah) {
    setMappingCourse(mk);
    setMapKode1(mk.kodeDosen1 ?? dosenList[0]?.kode ?? '');
    setMapKode2(mk.kodeDosen2 ?? '');
    setNewDosenKode('');
    setNewDosenNama(mk.rawDosen1 ?? '');
    setMapErrors({});
  }

  function handleSaveMapping() {
    if (!mappingCourse) return;
    const nextErrors: Partial<Record<'mapKode1' | 'mapKode2', string>> = {};
    if (!mapKode1.trim()) {
      nextErrors.mapKode1 = 'Dosen 1 wajib dipilih.';
    }
    if (mapKode2.trim() && mapKode2.trim() === mapKode1.trim()) {
      nextErrors.mapKode2 = 'Dosen 2 tidak boleh sama dengan Dosen 1.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setMapErrors((prev) => ({ ...prev, ...nextErrors }));
      return;
    }
    setMapErrors((prev) => ({
      ...prev,
      mapKode1: undefined,
      mapKode2: undefined,
    }));

    const res = mapPendingCourseLecturers(mappingCourse.id, {
      kodeDosen1: mapKode1,
      kodeDosen2: mapKode2 || null,
    });
    if (!res.ok) {
      toast.error('Gagal Memetakan Dosen', {
        description: res.error ?? 'Gagal memetakan dosen.',
      });
      return;
    }
    toast.success('Dosen Berhasil Dipetakan', {
      description: `Mata kuliah ${mappingCourse.kode} (${mappingCourse.kelas}) berhasil dipetakan dan masuk antrean siap generate.`,
    });
    setMappingCourse(null);
  }

  function handleQuickRegisterAndMap() {
    if (!mappingCourse) return;
    const nextErrors: Partial<
      Record<'newDosenKode' | 'newDosenNama' | 'mapKode2', string>
    > = {};
    const cleanCode = newDosenKode.trim().toUpperCase();
    const cleanName = newDosenNama.trim();

    if (!cleanCode) {
      nextErrors.newDosenKode = 'Kode dosen baru wajib diisi.';
    } else if (!isValidLecturerCode(cleanCode)) {
      nextErrors.newDosenKode =
        'Kode dosen harus 2–20 karakter (huruf, angka, - atau _).';
    } else if (dosenList.some((d) => d.kode.toUpperCase() === cleanCode)) {
      nextErrors.newDosenKode = 'Kode dosen sudah terdaftar.';
    }

    if (!cleanName) {
      nextErrors.newDosenNama = 'Nama dosen baru wajib diisi.';
    } else if (cleanName.length < 3) {
      nextErrors.newDosenNama = 'Nama dosen minimal 3 karakter.';
    } else if (cleanName.length > 120) {
      nextErrors.newDosenNama = 'Nama dosen maksimal 120 karakter.';
    } else if (!hasLetters(cleanName)) {
      nextErrors.newDosenNama = 'Nama dosen harus mengandung huruf.';
    }

    if (mapKode2.trim() && mapKode2.trim().toUpperCase() === cleanCode) {
      nextErrors.mapKode2 = 'Dosen 2 tidak boleh sama dengan Dosen 1.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setMapErrors((prev) => ({ ...prev, ...nextErrors }));
      return;
    }
    setMapErrors((prev) => ({
      ...prev,
      newDosenKode: undefined,
      newDosenNama: undefined,
      mapKode2: undefined,
    }));

    const addRes = addDosen({
      kode: cleanCode,
      nama: cleanName,
      status: newDosenStatus,
    });
    if (!addRes.ok) {
      toast.error('Gagal Mendaftarkan Dosen', {
        description: addRes.error ?? 'Gagal mendaftarkan dosen baru.',
      });
      return;
    }
    mapPendingCourseLecturers(mappingCourse.id, {
      kodeDosen1: cleanCode,
      kodeDosen2: mapKode2 || null,
    });
    toast.success('Dosen Didaftarkan & Dipetakan', {
      description: `Dosen baru ${cleanCode} (${cleanName}) berhasil didaftarkan dan MK ${mappingCourse.kode} masuk antrean.`,
    });
    setMappingCourse(null);
  }

  function handleRunGenerator() {
    const audit = generateSchedule();
    setAuditDismissed(false);
    setShowBalancingDetail(false);
    toast.success('Generate Jadwal Selesai', {
      description: `${audit.scheduled_count} MK terjadwal otomatis di Ruang 1–22, ${audit.parked_count} MK diparkir, ${audit.conflicts_count} bentrok.`,
    });
  }

  const sortedBalancingNotes = useMemo(() => {
    if (!lastAudit?.balancing_notes?.length) return [];
    return [...lastAudit.balancing_notes].sort(
      (a, b) => b.selisihSksHarian - a.selisihSksHarian,
    );
  }, [lastAudit]);

  const sharedBalancingReason = useMemo(() => {
    if (sortedBalancingNotes.length === 0) return null;
    const firstReason = sortedBalancingNotes[0]!.alasan.trim();
    const allSame = sortedBalancingNotes.every(
      (n) => n.alasan.trim() === firstReason,
    );
    return allSame ? firstReason : null;
  }, [sortedBalancingNotes]);

  return (
    <div className="int-page">
      {/* Compact Header & Action Bar */}
      <header className="int-card int-header-card">
        <div className="int-header-card__top">
          <div className="int-header-card__info">
            <h4 className="int-header-card__title">
              Integrator &amp; Generator Jadwal
            </h4>
            <p className="int-header-card__desc">
              Unggah berkas mata kuliah Kaprodi, kelola antrean, lalu jalankan
              generator otomatis.
            </p>
          </div>

          <button
            type="button"
            className="int-btn int-btn--primary"
            onClick={handleRunGenerator}
            disabled={readyCourses.length === 0}
          >
            <Sparkles size={15} strokeWidth={2} aria-hidden="true" />
            <span>Generate Jadwal Otomatis</span>
          </button>
        </div>

        <div className="int-header-card__toolbar">
          <div className="int-header-card__actions">
            <label className="int-btn int-btn--soft">
              <Upload size={14} strokeWidth={2} aria-hidden="true" />
              <span>Unggah Berkas</span>
              <input
                type="file"
                accept=".xlsx,.csv,.txt"
                multiple
                onChange={handleMultiFileUpload}
                className="int-sr-file"
              />
            </label>

            <button
              type="button"
              className="int-btn int-btn--outline"
              onClick={handleOpenManualModal}
            >
              <Plus size={14} strokeWidth={2.2} aria-hidden="true" />
              <span>Tambah Manual</span>
            </button>

            <button
              type="button"
              className="int-btn int-btn--outline"
              onClick={downloadKaprodiTemplate}
            >
              <Download size={14} strokeWidth={2} aria-hidden="true" />
              <span>Template (.xlsx)</span>
            </button>

            <button
              type="button"
              className={`int-btn int-btn--outline ${
                showLabOptions ? 'int-btn--active-toggle' : ''
              }`}
              aria-expanded={showLabOptions}
              onClick={() => setShowLabOptions((prev) => !prev)}
            >
              <SlidersHorizontal size={14} strokeWidth={2} aria-hidden="true" />
              <span>Opsi Lab</span>
              {dedicatedLabRouting && (
                <span className="int-toggle-dot" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* FR-M11: Ringkasan Statistik Inline */}
          <div
            className="int-inline-stats"
            aria-label="Statistik Antrean Mata Kuliah"
          >
            <span className="int-stat-chip">
              <strong>{stats.totalMk}</strong> MK
            </span>
            <span className="int-stat-chip">
              <strong>{stats.totalSks}</strong> SKS
            </span>
            <span className="int-stat-chip">
              <strong>{stats.dosenPengampu}</strong> Dosen
              {stats.customScheduleLecturers > 0
                ? ` (${stats.customScheduleLecturers} khusus)`
                : ''}
            </span>
            <span className="int-stat-chip">
              <strong>{stats.teamTeaching}</strong> Team Teaching
            </span>
          </div>
        </div>

        {/* Collapsible Filter Alokasi Lab Khusus */}
        {showLabOptions && (
          <div className="int-lab-toggle-bar">
            <label className="int-lab-toggle">
              <input
                type="checkbox"
                className="int-lab-toggle__checkbox"
                checked={dedicatedLabRouting}
                onChange={(e) => setDedicatedLabRouting(e.target.checked)}
              />
              <span>
                Alokasikan otomatis Laboratorium Praktikum: Prodi{' '}
                <strong>RPL → E2.005 (LABKOM RPL)</strong> &amp;{' '}
                <strong>Teknik Komputer → E1.004 (LAB ROBOTIKA)</strong>{' '}
                <span className="int-lab-toggle__note">
                  (parkir bila penuh)
                </span>
              </span>
            </label>
          </div>
        )}
      </header>

      {/* FR-M10: Banner bila Data Dosen kosong */}
      {dosenList.length === 0 && (
        <Alert tone="warning">
          <strong>Data Dosen masih kosong!</strong> Silakan daftarkan atau impor
          data dosen terlebih dahulu di halaman{' '}
          <Link to="/admin/dosen">
            <strong>Kelola Dosen (/admin/dosen)</strong>
          </Link>{' '}
          agar pencocokan dosen berjalan otomatis.
        </Alert>
      )}

      {/* FR-M3: Chip berkas yang diunggah */}
      {uploadedFiles.length > 0 && (
        <div className="int-upload-chips">
          {uploadedFiles.map((chip) => (
            <Badge key={chip.fileName} tone="primary">
              {chip.fileName} ({chip.courseCount} MK)
            </Badge>
          ))}
        </div>
      )}

      {/* FR-G6 & FR-G11: Laporan Audit Generator */}
      {lastAudit && !auditDismissed && (
        <section
          className="int-card int-audit-card"
          aria-label="Laporan Audit Generator"
        >
          <div className="int-audit-card__header">
            <div className="int-audit-card__title-group">
              <Badge tone="success">Laporan Audit Generator (6.4)</Badge>
              <h5 className="int-audit-card__title">
                Hasil Penyusunan Jadwal &amp; Pemerataan Beban
              </h5>
            </div>

            <div className="int-audit-card__actions">
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate('/admin/jadwal/matriks')}
              >
                Buka Matriks Mind Mapping (48 Ruangan) →
              </Button>
              <button
                type="button"
                className="int-audit-card__close"
                aria-label="Tutup laporan audit"
                title="Tutup laporan audit"
                onClick={() => setAuditDismissed(true)}
              >
                <X size={16} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="int-audit-metrics">
            <div className="int-audit-metric">
              <div className="int-audit-metric__head">
                <span className="int-audit-metric__label">MK Terjadwal</span>
                <span
                  className="int-audit-metric__dot int-audit-metric__dot--success"
                  aria-hidden="true"
                />
              </div>
              <strong className="int-audit-metric__value">
                {lastAudit.scheduled_count} MK
              </strong>
              <span className="int-audit-metric__sub">
                Terdistribusi di Ruang 1–22
              </span>
            </div>

            <div className="int-audit-metric">
              <div className="int-audit-metric__head">
                <span className="int-audit-metric__label">MK Diparkir</span>
                <span
                  className="int-audit-metric__dot int-audit-metric__dot--warning"
                  aria-hidden="true"
                />
              </div>
              <strong className="int-audit-metric__value">
                {lastAudit.parked_count} MK
              </strong>
              <span className="int-audit-metric__sub">
                Online: {lastAudit.parked_breakdown.online} • SKS 0:{' '}
                {lastAudit.parked_breakdown.zero_sks} • Overflow:{' '}
                {lastAudit.parked_breakdown.overflow}
              </span>
            </div>

            <div className="int-audit-metric">
              <div className="int-audit-metric__head">
                <span className="int-audit-metric__label">
                  Bentrok Terdeteksi
                </span>
                <span
                  className="int-audit-metric__dot int-audit-metric__dot--primary"
                  aria-hidden="true"
                />
              </div>
              <strong className="int-audit-metric__value">
                {lastAudit.conflicts_count} Bentrok
              </strong>
              <span className="int-audit-metric__sub">Hard Constraint</span>
            </div>

            <div className="int-audit-metric">
              <div className="int-audit-metric__head">
                <span className="int-audit-metric__label">
                  Selisih SKS Harian Terbesar
                </span>
                <span
                  className="int-audit-metric__dot int-audit-metric__dot--primary"
                  aria-hidden="true"
                />
              </div>
              <strong className="int-audit-metric__value">
                Maks {lastAudit.max_daily_sks_diff} SKS
              </strong>
              <span className="int-audit-metric__sub">
                {lastAudit.single_room_lecturers_count} Dosen 1 Ruang
              </span>
            </div>
          </div>

          {sortedBalancingNotes.length > 0 && (
            <div className="int-audit-notes">
              <div className="int-audit-notes__bar">
                <div className="int-audit-notes__summary">
                  <span className="int-audit-notes__icon" aria-hidden="true">
                    <Info size={15} strokeWidth={2.2} />
                  </span>
                  <span className="int-audit-notes__text">
                    <strong>Catatan Pemerataan Harian:</strong>{' '}
                    <strong>{sortedBalancingNotes.length} dosen</strong>{' '}
                    memiliki selisih SKS harian tinggi (tertinggi{' '}
                    <strong>
                      {sortedBalancingNotes[0]!.selisihSksHarian} SKS
                    </strong>{' '}
                    — {sortedBalancingNotes[0]!.namaDosen}).
                  </span>
                </div>

                <button
                  type="button"
                  className="int-audit-notes__toggle"
                  aria-expanded={showBalancingDetail}
                  onClick={() => setShowBalancingDetail((prev) => !prev)}
                >
                  <span>
                    {showBalancingDetail ? 'Sembunyikan' : 'Lihat Detail'}
                  </span>
                  {showBalancingDetail ? (
                    <ChevronUp size={14} strokeWidth={2.2} aria-hidden="true" />
                  ) : (
                    <ChevronDown
                      size={14}
                      strokeWidth={2.2}
                      aria-hidden="true"
                    />
                  )}
                </button>
              </div>

              {showBalancingDetail && (
                <div className="int-audit-notes__detail">
                  {sharedBalancingReason && (
                    <p className="int-audit-notes__reason">
                      Penyebab umum: {sharedBalancingReason}
                    </p>
                  )}

                  <div className="int-audit-notes__list">
                    {sortedBalancingNotes.map((note) => (
                      <div
                        key={`${note.kodeDosen}-${note.namaDosen}`}
                        className="int-audit-notes__row"
                      >
                        <div className="int-audit-notes__dosen">
                          <span className="int-audit-notes__code">
                            {note.kodeDosen}
                          </span>
                          <span className="int-audit-notes__name">
                            {note.namaDosen}
                          </span>
                          {!sharedBalancingReason && (
                            <span className="int-audit-notes__row-reason">
                              — {note.alasan}
                            </span>
                          )}
                        </div>
                        <span className="int-audit-notes__diff">
                          Selisih {note.selisihSksHarian} SKS
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* FR-M9: Baris Menunggu Dosen ("Dosen belum terdaftar") */}
      {pendingDosenCourses.length > 0 && (
        <Card style={{ borderColor: 'var(--color-danger)' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.75rem',
              marginBottom: '0.75rem',
            }}
          >
            <div>
              <Badge tone="danger">
                {pendingDosenCourses.length} Baris Ditahan dari Antrean
              </Badge>
              <h6 style={{ margin: '0.35rem 0 0' }}>
                Dosen Belum Terdaftar — Petakan atau Daftarkan Dosen Baru
              </h6>
            </div>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                const res = autoRegisterAllPendingLecturers();
                toast.success('Dosen Baru Didaftarkan', {
                  description: `Berhasil mendaftarkan ${res.registeredLecturersCount} dosen baru secara otomatis dan memasukkan ${res.resolvedCoursesCount} mata kuliah ke antrean siap generate!`,
                });
              }}
            >
              Daftarkan Semua Dosen Baru Otomatis ({pendingDosenCourses.length}{' '}
              MK)
            </Button>
          </div>

          <div className="ds-table-wrap">
            <table className="ds-table">
              <thead>
                <tr>
                  <th>Prodi</th>
                  <th>Kode &amp; Nama MK</th>
                  <th>Sem/Kelas</th>
                  <th>SKS</th>
                  <th>Teks Dosen di Berkas</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {pendingDosenCourses.map((mk) => (
                  <tr
                    key={mk.id}
                    style={{ backgroundColor: 'var(--color-danger-soft)' }}
                  >
                    <td>{mk.prodi}</td>
                    <td>
                      <strong>{mk.kode}</strong> — {mk.nama}
                    </td>
                    <td>
                      Sem {mk.semester} • {mk.kelas}
                    </td>
                    <td>{mk.sks}</td>
                    <td>
                      <div>Dosen 1: {mk.rawDosen1 ?? mk.kodeDosen1 ?? '-'}</div>
                      {mk.rawDosen2 && <div>Dosen 2: {mk.rawDosen2}</div>}
                    </td>
                    <td>
                      <Badge tone="danger">Dosen belum terdaftar</Badge>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => openMappingModal(mk)}
                        >
                          Petakan / Daftarkan Dosen
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => deleteCourse(mk.id)}
                        >
                          Hapus
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Tabel Antrean Mata Kuliah */}
      <section
        className="int-card int-table-card"
        aria-label="Tabel Antrean Mata Kuliah"
      >
        <div className="int-toolbar">
          <div
            className="int-prodi-tabs"
            role="group"
            aria-label="Filter Program Studi"
          >
            {['ALL', 'PGSD', 'PGPAUD', 'TEKKOM', 'RPL', 'PMM'].map((p) => (
              <button
                key={p}
                type="button"
                className={`int-prodi-tab ${
                  prodiFilter === p ? 'int-prodi-tab--active' : ''
                }`}
                onClick={() => setProdiFilter(p)}
              >
                {p === 'ALL' ? 'Semua Prodi' : p}
              </button>
            ))}
          </div>

          <div className="int-toolbar__right">
            <div className="int-search-wrap">
              <Search
                size={15}
                strokeWidth={2}
                className="int-search-wrap__icon"
                aria-hidden="true"
              />
              <input
                type="text"
                aria-label="Cari mata kuliah di antrean"
                className="int-search-input"
                placeholder="Cari MK, kode, dosen, kelas..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {readyCourses.length > 0 && (
              <button
                type="button"
                className="int-danger-pill-btn"
                onClick={() => {
                  setClearExportConfirmed(false);
                  setConfirmClearOpen(true);
                }}
              >
                <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                <span>Kosongkan Antrean</span>
              </button>
            )}
          </div>
        </div>

        <div className="int-table-wrap">
          <table className="int-table">
            <thead>
              <tr>
                <th>Prodi</th>
                <th>Kode</th>
                <th>Nama Mata Kuliah</th>
                <th>SKS</th>
                <th>Sem</th>
                <th>Kelas</th>
                <th>Dosen 1</th>
                <th>Dosen 2</th>
                <th>Kebutuhan Ruang</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredQueue.length === 0 ? (
                <tr>
                  <td colSpan={10} className="int-table__empty">
                    Belum ada mata kuliah pada filter antrean ini.
                  </td>
                </tr>
              ) : (
                filteredQueue.map((mk) => (
                  <tr key={mk.id}>
                    <td className="int-table__prodi">{mk.prodi}</td>
                    <td className="int-table__code">{mk.kode}</td>
                    <td className="int-table__name">{mk.nama}</td>
                    <td className="int-table__num">{mk.sks}</td>
                    <td className="int-table__num">{mk.semester}</td>
                    <td className="int-table__num">{mk.kelas}</td>
                    <td className="int-table__dosen">
                      {mk.dosen1?.display ?? mk.kodeDosen1 ?? '-'}
                    </td>
                    <td className="int-table__dosen">
                      {mk.dosen2?.display ?? mk.kodeDosen2 ?? '-'}
                    </td>
                    <td>
                      <span
                        className={`int-room-pill ${
                          mk.kebutuhanRuang === 'Online'
                            ? 'int-room-pill--online'
                            : mk.kebutuhanRuang === 'Laboratorium Praktikum'
                              ? 'int-room-pill--lab'
                              : 'int-room-pill--regular'
                        }`}
                      >
                        {mk.kebutuhanRuang}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="int-row-delete-btn"
                        onClick={() => deleteCourse(mk.id)}
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDialog
        open={confirmClearOpen}
        onOpenChange={(nextOpen) => {
          setConfirmClearOpen(nextOpen);
          if (!nextOpen) {
            setClearExportConfirmed(false);
          }
        }}
        title="Kosongkan Seluruh Antrean?"
        description={`Seluruh ${readyCourses.length} mata kuliah di antrean beserta penempatan jadwal terkait akan dihapus. Data master dosen tetap aman.`}
        tone="destructive"
        confirmLabel="Ya, Kosongkan Antrean"
        cancelLabel="Batal"
        confirmDisabled={!clearExportConfirmed}
        onConfirm={() => {
          if (!clearExportConfirmed) return;
          const count = readyCourses.length;
          clearAllCourses();
          setConfirmClearOpen(false);
          setClearExportConfirmed(false);
          toast.success('Antrean Mata Kuliah Dikosongkan', {
            description: `Seluruh ${count} mata kuliah telah dihapus dari antrean.`,
          });
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Alert tone="warning">
            Pastikan data jadwal dan daftar mata kuliah terakhir sudah Anda
            ekspor (Excel / CSV) terlebih dahulu sebelum mengosongkan antrean.
            Data yang dihapus tidak dapat dikembalikan.
          </Alert>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleExportQueueMatrixXlsx}
            >
              <FileSpreadsheet size={15} strokeWidth={2} aria-hidden="true" />
              <span>Ekspor Matriks (.xlsx)</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleExportQueueCoursesXlsx}
            >
              <Download size={15} strokeWidth={2} aria-hidden="true" />
              <span>Ekspor Daftar MK (.xlsx)</span>
            </Button>
          </div>
          <label
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px',
              padding: '10px 12px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-surface-muted)',
              border: '1px solid var(--color-border)',
              fontSize: '0.84rem',
              fontWeight: 600,
              color: 'var(--color-ink-primary)',
              cursor: 'pointer',
              userSelect: 'none',
            }}
          >
            <input
              type="checkbox"
              checked={clearExportConfirmed}
              onChange={(e) => setClearExportConfirmed(e.target.checked)}
              style={{
                marginTop: '3px',
                width: '16px',
                height: '16px',
                accentColor: 'var(--color-primary)',
                flexShrink: 0,
              }}
            />
            <span>
              Saya sudah mengekspor data terakhir dan yakin ingin mengosongkan
              seluruh antrean.
            </span>
          </label>
        </div>
      </ConfirmDialog>

      {/* FR-M12: Modal Tambah MK Manual */}
      <Dialog open={manualModalOpen} onOpenChange={setManualModalOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Tambah Mata Kuliah Manual</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={handleSubmitManualCourse}
            noValidate
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
            }}
          >
            <div className="ds-grid">
              <div className="ds-col-6">
                <FormField id="m-prodi" label="Program Studi">
                  <Select
                    value={mProdi}
                    onValueChange={(val) => {
                      if (val) setMProdi(val);
                    }}
                  >
                    <SelectTrigger id="m-prodi" aria-label="Program Studi">
                      <SelectValue>
                        {(val: string | null) => val ?? ''}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {PRODI_OPTIONS.map((p) => (
                        <SelectItem key={p} value={p}>
                          {p}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              </div>
              <div className="ds-col-6">
                <FormField
                  id="m-kode"
                  label="Kode Mata Kuliah"
                  error={manualErrors.kode}
                >
                  <Input
                    id="m-kode"
                    placeholder="Contoh: RL405"
                    value={mKode}
                    hasError={Boolean(manualErrors.kode)}
                    onChange={(e) => {
                      setMKode(e.target.value.toUpperCase());
                      if (manualErrors.kode) {
                        setManualErrors((prev) => ({
                          ...prev,
                          kode: undefined,
                        }));
                      }
                    }}
                  />
                </FormField>
              </div>
            </div>

            <FormField
              id="m-nama"
              label="Nama Mata Kuliah"
              error={manualErrors.nama}
            >
              <Input
                id="m-nama"
                placeholder="Contoh: Pengujian Perangkat Lunak"
                value={mNama}
                hasError={Boolean(manualErrors.nama)}
                onChange={(e) => {
                  setMNama(e.target.value);
                  if (manualErrors.nama) {
                    setManualErrors((prev) => ({ ...prev, nama: undefined }));
                  }
                }}
              />
            </FormField>

            <div className="ds-grid">
              <div className="ds-col-4">
                <FormField
                  id="m-sks"
                  label="SKS (2–5)"
                  error={manualErrors.sks}
                >
                  <Select
                    value={String(mSks)}
                    onValueChange={(val) => {
                      if (val) {
                        setMSks(Number(val));
                        if (manualErrors.sks) {
                          setManualErrors((prev) => ({
                            ...prev,
                            sks: undefined,
                          }));
                        }
                      }
                    }}
                  >
                    <SelectTrigger
                      id="m-sks"
                      aria-label="SKS (2–5)"
                      className={manualErrors.sks ? 'border-danger' : undefined}
                    >
                      <SelectValue>
                        {(val: string | null) => (val ? `${val} SKS` : '')}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {[2, 3, 4, 5].map((s) => (
                        <SelectItem key={s} value={String(s)}>
                          {s} SKS
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              </div>
              <div className="ds-col-4">
                <FormField
                  id="m-sem"
                  label="Semester"
                  error={manualErrors.semester}
                >
                  <Input
                    id="m-sem"
                    value={mSemester}
                    hasError={Boolean(manualErrors.semester)}
                    onChange={(e) => {
                      setMSemester(e.target.value);
                      if (manualErrors.semester) {
                        setManualErrors((prev) => ({
                          ...prev,
                          semester: undefined,
                        }));
                      }
                    }}
                  />
                </FormField>
              </div>
              <div className="ds-col-4">
                <FormField
                  id="m-kelas"
                  label="Kelas (Bisa Gabungan: 3A & B)"
                  error={manualErrors.kelas}
                >
                  <Input
                    id="m-kelas"
                    placeholder="Contoh: 3A & B"
                    value={mKelas}
                    hasError={Boolean(manualErrors.kelas)}
                    onChange={(e) => {
                      setMKelas(e.target.value);
                      if (manualErrors.kelas) {
                        setManualErrors((prev) => ({
                          ...prev,
                          kelas: undefined,
                        }));
                      }
                    }}
                  />
                </FormField>
              </div>
            </div>

            <FormField id="m-search-dosen" label="Filter Cepat Pilihan Dosen">
              <Input
                id="m-search-dosen"
                placeholder="Ketik kode atau nama dosen..."
                value={mDosenSearch}
                onChange={(e) => setMDosenSearch(e.target.value)}
              />
            </FormField>

            <div className="ds-grid">
              <div className="ds-col-6">
                <FormField
                  id="m-dosen1"
                  label="Dosen 1 (Wajib)"
                  error={manualErrors.dosen1}
                >
                  <Select
                    value={mDosen1 || null}
                    onValueChange={(val) => {
                      setMDosen1(val ?? '');
                      if (manualErrors.dosen1 || manualErrors.dosen2) {
                        setManualErrors((prev) => ({
                          ...prev,
                          dosen1: undefined,
                          dosen2: undefined,
                        }));
                      }
                    }}
                  >
                    <SelectTrigger
                      id="m-dosen1"
                      aria-label="Dosen 1 (Wajib)"
                      className={
                        manualErrors.dosen1 ? 'border-danger' : undefined
                      }
                    >
                      <SelectValue placeholder="Pilih Dosen 1">
                        {(val: string | null) => {
                          if (!val) return 'Pilih Dosen 1';
                          const d = dosenList.find((item) => item.kode === val);
                          return d ? `${d.kode} ${d.nama} (${d.status})` : val;
                        }}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {searchableDosenOptions.map((d) => (
                        <SelectItem key={d.kode} value={d.kode}>
                          {d.kode} {d.nama} ({d.status})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              </div>
              <div className="ds-col-6">
                <FormField
                  id="m-dosen2"
                  label="Dosen 2 (Opsional)"
                  error={manualErrors.dosen2}
                >
                  <Select
                    value={mDosen2 || NO_DOSEN2_VALUE}
                    onValueChange={(val) => {
                      setMDosen2(!val || val === NO_DOSEN2_VALUE ? '' : val);
                      if (manualErrors.dosen2) {
                        setManualErrors((prev) => ({
                          ...prev,
                          dosen2: undefined,
                        }));
                      }
                    }}
                  >
                    <SelectTrigger
                      id="m-dosen2"
                      aria-label="Dosen 2 (Opsional)"
                      className={
                        manualErrors.dosen2 ? 'border-danger' : undefined
                      }
                    >
                      <SelectValue placeholder="Tanpa Dosen 2">
                        {(val: string | null) => {
                          if (!val || val === NO_DOSEN2_VALUE)
                            return 'Tanpa Dosen 2';
                          const d = dosenList.find((item) => item.kode === val);
                          return d ? `${d.kode} ${d.nama} (${d.status})` : val;
                        }}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_DOSEN2_VALUE}>
                        Tanpa Dosen 2
                      </SelectItem>
                      {searchableDosenOptions.map((d) => (
                        <SelectItem key={d.kode} value={d.kode}>
                          {d.kode} {d.nama} ({d.status})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              </div>
            </div>

            <FormField id="m-ruang" label="Kebutuhan Ruang Kelas">
              <Select
                value={mRuang}
                onValueChange={(val) => {
                  if (val) setMRuang(val as KebutuhanRuang);
                }}
              >
                <SelectTrigger id="m-ruang" aria-label="Kebutuhan Ruang Kelas">
                  <SelectValue>{(val: string | null) => val ?? ''}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {KEBUTUHAN_RUANG_OPTIONS.map((opt) => (
                    <SelectItem key={opt} value={opt}>
                      {opt}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '0.5rem',
                marginTop: '0.5rem',
              }}
            >
              <Button
                type="button"
                variant="outline"
                onClick={() => setManualModalOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" variant="primary">
                Tambah ke Antrean
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* FR-M9: Modal Pemetaan / Pendaftaran Dosen untuk Baris Merah */}
      <Dialog
        open={mappingCourse !== null}
        onOpenChange={(open) => {
          if (!open) setMappingCourse(null);
        }}
      >
        {mappingCourse ? (
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>
                Petakan Dosen — {mappingCourse.kode} ({mappingCourse.nama})
              </DialogTitle>
              <DialogDescription>
                Teks pada berkas:{' '}
                <strong>{mappingCourse.rawDosen1 ?? '-'}</strong>
                {mappingCourse.rawDosen2 ? ` / ${mappingCourse.rawDosen2}` : ''}
              </DialogDescription>
            </DialogHeader>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
                marginBottom: '1.25rem',
              }}
            >
              <h6>Opsi 1: Petakan ke Dosen yang Sudah Terdaftar</h6>
              <FormField
                id="map-d1"
                label="Pilih Dosen 1"
                error={mapErrors.mapKode1}
              >
                <Select
                  value={mapKode1 || null}
                  onValueChange={(val) => {
                    setMapKode1(val ?? '');
                    if (mapErrors.mapKode1 || mapErrors.mapKode2) {
                      setMapErrors((prev) => ({
                        ...prev,
                        mapKode1: undefined,
                        mapKode2: undefined,
                      }));
                    }
                  }}
                >
                  <SelectTrigger
                    id="map-d1"
                    aria-label="Pilih Dosen 1"
                    className={mapErrors.mapKode1 ? 'border-danger' : undefined}
                  >
                    <SelectValue placeholder="Pilih Dosen">
                      {(val: string | null) => {
                        if (!val) return 'Pilih Dosen';
                        const d = dosenList.find((item) => item.kode === val);
                        return d ? `${d.kode} ${d.nama} (${d.status})` : val;
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {dosenList.map((d) => (
                      <SelectItem key={d.kode} value={d.kode}>
                        {d.kode} {d.nama} ({d.status})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField
                id="map-d2"
                label="Pilih Dosen 2 (Opsional)"
                error={mapErrors.mapKode2}
              >
                <Select
                  value={mapKode2 || NO_DOSEN2_VALUE}
                  onValueChange={(val) => {
                    setMapKode2(!val || val === NO_DOSEN2_VALUE ? '' : val);
                    if (mapErrors.mapKode2) {
                      setMapErrors((prev) => ({
                        ...prev,
                        mapKode2: undefined,
                      }));
                    }
                  }}
                >
                  <SelectTrigger
                    id="map-d2"
                    aria-label="Pilih Dosen 2 (Opsional)"
                    className={mapErrors.mapKode2 ? 'border-danger' : undefined}
                  >
                    <SelectValue placeholder="Tanpa Dosen 2">
                      {(val: string | null) => {
                        if (!val || val === NO_DOSEN2_VALUE)
                          return 'Tanpa Dosen 2';
                        const d = dosenList.find((item) => item.kode === val);
                        return d ? `${d.kode} ${d.nama} (${d.status})` : val;
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_DOSEN2_VALUE}>
                      Tanpa Dosen 2
                    </SelectItem>
                    {dosenList.map((d) => (
                      <SelectItem key={d.kode} value={d.kode}>
                        {d.kode} {d.nama} ({d.status})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <Button variant="primary" onClick={handleSaveMapping}>
                Simpan Pemetaan Dosen
              </Button>
            </div>

            <hr style={{ borderColor: 'var(--color-border)' }} />

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
                marginTop: '1rem',
              }}
            >
              <h6>Opsi 2: Daftarkan sebagai Dosen Baru</h6>
              <div className="ds-grid">
                <div className="ds-col-6">
                  <FormField
                    id="new-d-kode"
                    label="Kode Dosen Baru"
                    error={mapErrors.newDosenKode}
                  >
                    <Input
                      id="new-d-kode"
                      placeholder="Contoh: DSN099"
                      value={newDosenKode}
                      hasError={Boolean(mapErrors.newDosenKode)}
                      onChange={(e) => {
                        setNewDosenKode(e.target.value.toUpperCase());
                        if (mapErrors.newDosenKode) {
                          setMapErrors((prev) => ({
                            ...prev,
                            newDosenKode: undefined,
                          }));
                        }
                      }}
                    />
                  </FormField>
                </div>
                <div className="ds-col-6">
                  <FormField id="new-d-status" label="Status">
                    <Select
                      value={newDosenStatus}
                      onValueChange={(val) => {
                        if (val) setNewDosenStatus(val as DosenStatus);
                      }}
                    >
                      <SelectTrigger id="new-d-status" aria-label="Status">
                        <SelectValue>
                          {(val: string | null) => val ?? ''}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Dosen Tetap">Dosen Tetap</SelectItem>
                        <SelectItem value="Dosen Luar">Dosen Luar</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormField>
                </div>
              </div>
              <FormField
                id="new-d-nama"
                label="Nama Dosen Baru"
                error={mapErrors.newDosenNama}
              >
                <Input
                  id="new-d-nama"
                  value={newDosenNama}
                  hasError={Boolean(mapErrors.newDosenNama)}
                  onChange={(e) => {
                    setNewDosenNama(e.target.value);
                    if (mapErrors.newDosenNama) {
                      setMapErrors((prev) => ({
                        ...prev,
                        newDosenNama: undefined,
                      }));
                    }
                  }}
                />
              </FormField>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                }}
              >
                <Button
                  variant="outline"
                  onClick={() => setMappingCourse(null)}
                >
                  Tutup
                </Button>
                <Button variant="secondary" onClick={handleQuickRegisterAndMap}>
                  Daftarkan Dosen &amp; Masukkan ke Antrean
                </Button>
              </div>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}
