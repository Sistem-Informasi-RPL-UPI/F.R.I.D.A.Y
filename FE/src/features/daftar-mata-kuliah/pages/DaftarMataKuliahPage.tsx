import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  buildFilteredCoursesCsv,
  buildFilteredCoursesXlsx,
  matchesProdiFilter,
  triggerBlobDownload,
  useJadwalStore,
  type MataKuliah,
} from '../../../shared/jadwal';
import {
  Alert,
  Badge,
  Button,
  Card,
  FormField,
  Input,
} from '../../../shared/ui';

export function DaftarMataKuliahPage() {
  const navigate = useNavigate();
  const { rooms, readyCourses } = useJadwalStore();

  const [semesterFilter, setSemesterFilter] = useState<string>('ALL');
  const [prodiFilter, setProdiFilter] = useState<string>('ALL');
  const [roomFilter, setRoomFilter] = useState<string>('ALL');
  const [search, setSearch] = useState<string>('');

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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <Badge tone="primary">Menu Mandiri • 6.7</Badge>
          <h4 style={{ marginTop: '0.35rem', marginBottom: '0.25rem' }}>
            Daftar Mata Kuliah
          </h4>
          <p style={{ color: 'var(--color-ink-secondary)', margin: 0 }}>
            Rekap seluruh mata kuliah lintas semester, prodi, dan ruangan yang
            selalu sinkron dengan Matriks Mind Mapping.
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            gap: '0.5rem',
            flexWrap: 'wrap',
            alignItems: 'center',
          }}
        >
          <Button
            variant="secondary"
            onClick={handleDownloadFilteredXlsx}
            disabled={filteredCourses.length === 0}
          >
            Unduh Excel (.xlsx)
          </Button>
          <Button
            variant="outline"
            onClick={handleDownloadFilteredCsv}
            disabled={filteredCourses.length === 0}
          >
            Unduh CSV
          </Button>
        </div>
      </header>

      {/* FR-L5: Empty state guidance */}
      {readyCourses.length === 0 ? (
        <Alert tone="info">
          Belum ada data mata kuliah di antrean jadwal. Silakan unggah berkas
          Kaprodi atau tambah mata kuliah di halaman{' '}
          <Link to="/admin/integrator">
            <strong>Integrator &amp; Generator (/admin/integrator)</strong>
          </Link>
          .
        </Alert>
      ) : null}

      {/* FR-L1 & FR-L2: Panel Filter AND & Pengelompokan */}
      <Card>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.4rem',
            marginBottom: '1rem',
          }}
        >
          {['ALL', 'PGSD', 'PGPAUD', 'TEKKOM', 'RPL', 'PMM', 'MKDU'].map(
            (p) => (
              <Button
                key={p}
                size="sm"
                variant={prodiFilter === p ? 'primary' : 'outline'}
                onClick={() => setProdiFilter(p)}
              >
                {p === 'ALL' ? 'Semua Prodi' : p}
              </Button>
            ),
          )}
        </div>

        <div className="ds-grid">
          <div className="ds-col-4">
            <FormField id="f-semester" label="Filter Semester">
              <select
                id="f-semester"
                className="ds-select"
                value={semesterFilter}
                onChange={(e) => setSemesterFilter(e.target.value)}
              >
                <option value="ALL">Semua Semester (1–8)</option>
                {['1', '2', '3', '4', '5', '6', '7', '8'].map((s) => (
                  <option key={s} value={s}>
                    Semester {s}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="ds-col-4">
            <FormField id="f-ruangan" label="Filter Ruangan">
              <select
                id="f-ruangan"
                className="ds-select"
                value={roomFilter}
                onChange={(e) => setRoomFilter(e.target.value)}
              >
                <option value="ALL">Semua Ruangan</option>
                <option value="UNASSIGNED">Belum Dapat Ruang (Parkir)</option>
                <option value="ONLINE">Online / Daring</option>
                <optgroup label="Gedung B (1–18)">
                  {rooms
                    .filter((r) => r.gedung === 'Gedung B')
                    .map((r) => (
                      <option key={r.id} value={String(r.id)}>
                        #{r.urutan} — {r.kode}
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Gedung E (19–22)">
                  {rooms
                    .filter((r) => r.gedung === 'Gedung E')
                    .map((r) => (
                      <option key={r.id} value={String(r.id)}>
                        #{r.urutan} — {r.kode}
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Smart Class & Lab (23–37)">
                  {rooms
                    .filter((r) => r.gedung === 'Smart Class & Lab')
                    .map((r) => (
                      <option key={r.id} value={String(r.id)}>
                        #{r.urutan} — {r.kode} ({r.label})
                      </option>
                    ))}
                </optgroup>
              </select>
            </FormField>
          </div>

          <div className="ds-col-4">
            <FormField id="f-search" label="Pencarian">
              <Input
                id="f-search"
                placeholder="Cari MK, kode, dosen, kelas..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </FormField>
          </div>
        </div>
      </Card>

      {/* FR-L4: Strip Ringkasan Hasil Filter */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          padding: '0.75rem 1rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--color-primary-soft)',
          border: '1px solid var(--color-border-strong)',
        }}
      >
        <div>
          Menampilkan <strong>{filteredCourses.length} Mata Kuliah</strong> •
          Total Beban: <strong>{totalFilteredSks} SKS</strong>
        </div>
      </div>

      {/* FR-L3: Tabel Daftar Mata Kuliah */}
      <Card>
        <div className="ds-table-wrap">
          <table className="ds-table">
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama</th>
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
                  <td
                    colSpan={14}
                    style={{
                      textAlign: 'center',
                      color: 'var(--color-ink-muted)',
                      padding: '1.5rem',
                    }}
                  >
                    Tidak ada mata kuliah yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                filteredCourses.map((mk) => (
                  <tr key={mk.id}>
                    <td>
                      <strong>{mk.kode}</strong>
                    </td>
                    <td>{mk.nama}</td>
                    <td>{mk.prodi}</td>
                    <td>{mk.semester}</td>
                    <td>{mk.kelas}</td>
                    <td>
                      <strong>{mk.sksDisplay}</strong>
                    </td>
                    <td>
                      {mk.dosen1?.display ?? mk.kodeDosen1 ?? '-'}
                      {mk.kodeDosen2 && mk.activeDosenMode === 'dosen1' && (
                        <span
                          style={{
                            marginLeft: '6px',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            color: 'var(--color-primary)',
                          }}
                        >
                          (Jadwal Aktif)
                        </span>
                      )}
                    </td>
                    <td>
                      {mk.dosen2?.display ?? mk.kodeDosen2 ?? '-'}
                      {mk.kodeDosen2 && mk.activeDosenMode === 'dosen2' && (
                        <span
                          style={{
                            marginLeft: '6px',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            color: 'var(--color-primary)',
                          }}
                        >
                          (Jadwal Aktif)
                        </span>
                      )}
                    </td>
                    <td>{mk.hariDisplay}</td>
                    <td>{mk.timeDisplay}</td>
                    <td>{mk.ruangDisplay}</td>
                    <td>
                      {mk.status === 'Online' ? (
                        <span className="ds-badge ds-badge--teal">Online</span>
                      ) : mk.status === 'Terpisah' ? (
                        <Badge tone="accent">Terpisah</Badge>
                      ) : mk.status === 'Terjadwal' ? (
                        <Badge tone="success">Terjadwal</Badge>
                      ) : (
                        <Badge tone="secondary">Diparkir</Badge>
                      )}
                    </td>
                    <td>
                      <code
                        style={{
                          fontFamily: 'monospace',
                          fontWeight: 700,
                          letterSpacing: '0.04em',
                          padding: '0.15rem 0.45rem',
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'var(--color-surface-muted)',
                          border: '1px solid var(--color-border)',
                        }}
                      >
                        {mk.pjmkToken}
                      </code>
                    </td>
                    <td>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleViewInMatrix(mk)}
                      >
                        Lihat di Matriks
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
