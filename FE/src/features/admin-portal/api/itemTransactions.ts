import { apiRequest, ensureCsrfCookie } from '@/shared/api/client';
import type {
  ItemLoanRecord,
  LoanItemId,
  ItemLoanStatus,
} from '@/shared/item-loans/items';
import { fetchAdminRoomLoans } from './adminRoomLoansApi';

interface DirectLoan {
  id: number;
  room_loan_id: number | null;
  item_id: number;
  item: { code: string; name: string } | null;
  user: { name: string; nim_nip: string | null } | null;
  quantity: number;
  purpose: string;
  notes: string | null;
  status:
    'pending' | 'borrowed' | 'returned' | 'overdue' | 'rejected' | 'cancelled';
  borrowed_at: string;
  due_at: string;
  created_at: string;
}

const statuses: Record<DirectLoan['status'], ItemLoanStatus> = {
  pending: 'menunggu',
  borrowed: 'disetujui',
  overdue: 'disetujui',
  rejected: 'ditolak',
  returned: 'dikembalikan',
  cancelled: 'dibatalkan',
};

function mapDirect(loan: DirectLoan): ItemLoanRecord {
  return {
    id: String(loan.id),
    referenceNo: 'BRG-' + loan.id,
    borrowerType: 'direct',
    purposeCategory: 'kegiatan',
    itemId: String(loan.item_id) as LoanItemId,
    itemCode: loan.item?.code ?? '-',
    itemName: loan.item?.name ?? '-',
    quantity: loan.quantity,
    borrowerName: loan.user?.name ?? '-',
    borrowerNim: loan.user?.nim_nip ?? '-',
    contactPhone: '',
    namaKegiatan: loan.purpose,
    notes: loan.notes ?? '',
    tanggalPinjam: loan.borrowed_at.slice(0, 10),
    tanggalKembali: loan.due_at.slice(0, 10),
    jamMulai: loan.borrowed_at.slice(11, 16),
    jamSelesai: loan.due_at.slice(11, 16),
    status: statuses[loan.status],
    statusLabel: loan.status === 'overdue' ? 'Terlambat' : undefined,
    createdAt: loan.created_at,
  };
}

export async function fetchItemTransactions(): Promise<ItemLoanRecord[]> {
  const [groups, loans] = await Promise.all([
    fetchAdminRoomLoans(),
    apiRequest<{ data: DirectLoan[] }>('/api/v1/loans/items'),
  ]);
  // Linked items follow the organization's document and return workflow.
  const records = loans.data
    .filter((loan) => loan.room_loan_id == null)
    .map(mapDirect);
  for (const group of groups) {
    for (const entry of group.items) {
      const date = entry.booking_date ?? group.booking_date;
      const cancelled =
        group.status === 'cancelled' || group.status === 'expired';
      const returned = entry.is_returned_checked || entry.status === 'returned';
      records.push({
        id: String(entry.id),
        referenceNo: 'BRG-' + entry.id,
        roomLoanId: group.id,
        roomLoanStatus: group.status,
        borrowerType: 'organisasi_mahasiswa',
        purposeCategory: 'kegiatan',
        itemId: String(entry.item_id) as LoanItemId,
        itemCode: entry.item_code ?? '-',
        itemName: entry.item_name ?? '-',
        quantity: entry.quantity,
        borrowerName: group.pic_name ?? group.user?.name ?? '-',
        borrowerNim: group.user?.nim_nip ?? '-',
        contactPhone: group.pic_phone ?? '',
        namaOrganisasi: group.organization_name,
        namaKegiatan: group.event_name,
        lokasiKegiatan: group.room?.name,
        dokumenSuratName: group.documents.find((doc) => doc.is_current)
          ?.original_filename,
        tanggalPinjam: date,
        tanggalKembali: date,
        jamMulai: group.start_time?.slice(0, 5) ?? '-',
        jamSelesai: group.end_time?.slice(0, 5) ?? '-',
        notes: group.notes ?? '',
        createdAt: group.created_at ?? date,
        status: cancelled
          ? 'dibatalkan'
          : returned
            ? 'dikembalikan'
            : 'menunggu',
        statusLabel: returned ? 'Dikembalikan' : group.status_label,
      });
    }
  }
  return records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function reviewItemTransaction(
  id: string,
  status: ItemLoanStatus,
  reason?: string,
) {
  await ensureCsrfCookie();
  const returning = status === 'dikembalikan';
  await apiRequest(
    '/api/v1/loans/items/' +
      encodeURIComponent(id) +
      (returning ? '/return' : '/review'),
    {
      method: 'POST',
      body: returning
        ? undefined
        : JSON.stringify({
            decision: status === 'disetujui' ? 'approved' : 'rejected',
            rejection_reason: reason,
          }),
    },
  );
}
