import { Badge, Button, Card } from '../../../shared/ui';
import {
  getBorrowerLabel,
  getPurposeLabel,
  getStatusMeta,
  type ItemLoanRecord,
} from '../data/peminjamanBarang';
import type { RecordFilter } from '../hooks/usePeminjamanBarang';

export interface LoanRecordsTableProps {
  records: readonly ItemLoanRecord[];
  totalCount: number;
  kuliahCount: number;
  kegiatanCount: number;
  filter: RecordFilter;
  onFilterChange: (filter: RecordFilter) => void;
  onCancelLoan: (recordId: string) => void;
}

export function LoanRecordsTable({
  records,
  totalCount,
  kuliahCount,
  kegiatanCount,
  filter,
  onFilterChange,
  onCancelLoan,
}: LoanRecordsTableProps) {
  return (
    <section aria-label="Daftar Pengajuan Peminjaman Barang">
      <Card>
        <div className="mhs-loan-list-header">
          <div>
            <h4 className="mhs-loan-section-head__title">
              Daftar Pengajuan Peminjaman Barang
            </h4>
            <p className="mhs-loan-section-head__desc">
              Pantau pengajuan kebutuhan kuliah maupun kegiatan organisasi.
            </p>
          </div>

          <div
            className="mhs-loan-filters"
            role="group"
            aria-label="Filter Keperluan Peminjaman"
          >
            <Button
              variant={filter === 'all' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => onFilterChange('all')}
            >
              Semua ({totalCount})
            </Button>
            <Button
              variant={filter === 'kuliah' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => onFilterChange('kuliah')}
            >
              Kebutuhan Kuliah ({kuliahCount})
            </Button>
            <Button
              variant={filter === 'kegiatan' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => onFilterChange('kegiatan')}
            >
              Kebutuhan Kegiatan ({kegiatanCount})
            </Button>
          </div>
        </div>

        {records.length === 0 ? (
          <p className="mhs-loan-empty-state">
            Belum ada pengajuan peminjaman pada kategori ini.
          </p>
        ) : (
          <div className="ds-table-wrap">
            <table className="ds-table">
              <thead>
                <tr>
                  <th>No. Referensi</th>
                  <th>Barang &amp; Unit</th>
                  <th>Peminjam &amp; Kebutuhan</th>
                  <th>Detail Keperluan</th>
                  <th>Jadwal</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => {
                  const statusMeta = getStatusMeta(record.status);
                  return (
                    <tr key={record.id}>
                      <td>
                        <span className="mhs-loan-ref">
                          {record.referenceNo}
                        </span>
                      </td>
                      <td>
                        <strong>{record.itemName}</strong>
                        <div className="mhs-loan-meta-text">
                          {record.quantity} unit • {record.itemCode}
                        </div>
                      </td>
                      <td>
                        <div>
                          <strong>{record.borrowerName}</strong> (
                          {record.borrowerNim})
                        </div>
                        <div className="mhs-loan-role-badges">
                          <Badge
                            tone={
                              record.purposeCategory === 'kuliah'
                                ? 'primary'
                                : 'secondary'
                            }
                          >
                            {getPurposeLabel(record.purposeCategory)}
                          </Badge>
                          <span className="mhs-loan-meta-text">
                            {getBorrowerLabel(record.borrowerType)}
                          </span>
                        </div>
                      </td>
                      <td>
                        {record.purposeCategory === 'kuliah' ? (
                          <div>
                            <strong>{record.mataKuliah}</strong> ({record.prodi}{' '}
                            {record.kelas})
                            <div className="mhs-loan-meta-text">
                              {record.dosenPengampu} • {record.ruangan}
                            </div>
                          </div>
                        ) : (
                          <div>
                            <strong>{record.namaOrganisasi}</strong> —{' '}
                            {record.namaKegiatan}
                            <div className="mhs-loan-meta-text">
                              {record.lokasiKegiatan} • Surat:{' '}
                              {record.nomorSurat}
                            </div>
                          </div>
                        )}
                      </td>
                      <td>
                        <div>
                          {record.tanggalPinjam} ({record.jamMulai})
                        </div>
                        <div className="mhs-loan-meta-text">
                          s/d {record.tanggalKembali} ({record.jamSelesai})
                        </div>
                      </td>
                      <td>
                        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      </td>
                      <td>
                        {record.status === 'menunggu' ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onCancelLoan(record.id)}
                          >
                            Batalkan
                          </Button>
                        ) : (
                          <span className="mhs-loan-meta-text">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </section>
  );
}
