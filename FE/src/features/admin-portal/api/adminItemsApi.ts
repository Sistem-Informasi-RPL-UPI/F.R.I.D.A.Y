import { apiRequest, ensureCsrfCookie } from '@/shared/api/client';
import type {
  AdminItemFormData,
  LoanItem,
  LoanItemId,
} from '@/shared/item-loans/demoData';

export interface BackendFacilityItem {
  id: number;
  code: string;
  name: string;
  category: string;
  description: string | null;
  location?: string | null;
  total_stock: number;
  available_stock: number;
  max_per_loan?: number | null;
  condition: string;
  is_active: boolean;
}

function buildDescription(form: AdminItemFormData): string | null {
  const subtitle = form.subtitle.trim();
  const description = form.description.trim();
  if (!subtitle) return description || null;
  if (!description) return subtitle;
  if (subtitle.toLowerCase() === description.toLowerCase()) {
    return description;
  }
  return `${subtitle} — ${description}`;
}

export function mapBackendItemToLoanItem(item: BackendFacilityItem): LoanItem {
  const rawDescription = (item.description ?? '').trim();
  const separatorIndex = rawDescription.indexOf(' — ');
  const subtitle =
    separatorIndex >= 0 ? rawDescription.slice(0, separatorIndex).trim() : '';
  const description =
    separatorIndex >= 0
      ? rawDescription.slice(separatorIndex + 3).trim()
      : rawDescription;

  return {
    id: String(item.id) as LoanItemId,
    code: item.code,
    name: item.name,
    subtitle,
    description,
    location: (item.location ?? '').trim() || 'Ruang Logistik & Lab RPL',
    purposeCategory: 'kegiatan',
    categoryLabel: item.category || 'Umum',
    mediaTone: 'sky',
    illustration: 'projector',
    totalStock: item.total_stock,
    availableStock: item.available_stock,
    condition: 'Baik',
    maxPerLoan: {
      pj_mahasiswa: 1,
      organisasi_mahasiswa:
        item.max_per_loan != null
          ? Math.max(1, item.max_per_loan)
          : Math.max(1, item.total_stock),
    },
    iconClass: 'bi bi-box',
  };
}

export async function fetchAdminFacilityItems(): Promise<LoanItem[]> {
  const response = await apiRequest<{ data: BackendFacilityItem[] }>(
    '/api/v1/facilities/items',
  );
  return response.data.map(mapBackendItemToLoanItem);
}

export async function createAdminFacilityItem(
  form: AdminItemFormData,
): Promise<LoanItem> {
  await ensureCsrfCookie();
  const totalStock = Number(form.totalStock);
  const maxPerLoan = Math.max(
    1,
    Number(form.maxPerLoan.organisasi_mahasiswa) || 1,
  );
  const response = await apiRequest<{ data: BackendFacilityItem }>(
    '/api/v1/facilities/items',
    {
      method: 'POST',
      body: JSON.stringify({
        code: form.code.trim(),
        name: form.name.trim(),
        category: form.categoryLabel || 'Umum',
        description: buildDescription(form),
        location: form.location.trim() || null,
        total_stock: totalStock,
        available_stock: totalStock,
        max_per_loan: maxPerLoan,
        condition: 'baik',
        is_active: true,
      }),
    },
  );
  return mapBackendItemToLoanItem(response.data);
}

export async function updateAdminFacilityItem(
  item: LoanItem,
  form: AdminItemFormData,
): Promise<LoanItem> {
  await ensureCsrfCookie();
  const parsedStock = Number(form.totalStock);
  const nextAvailableStock = Math.max(
    0,
    item.availableStock + (parsedStock - item.totalStock),
  );
  const maxPerLoan = Math.max(
    1,
    Number(form.maxPerLoan.organisasi_mahasiswa) || 1,
  );
  const response = await apiRequest<{ data: BackendFacilityItem }>(
    `/api/v1/facilities/items/${item.id}`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        code: form.code.trim(),
        name: form.name.trim(),
        category: form.categoryLabel || 'Umum',
        description: buildDescription(form),
        location: form.location.trim() || null,
        total_stock: parsedStock,
        available_stock: nextAvailableStock,
        max_per_loan: maxPerLoan,
      }),
    },
  );
  return mapBackendItemToLoanItem(response.data);
}

export async function deleteAdminFacilityItem(itemId: string): Promise<void> {
  await ensureCsrfCookie();
  await apiRequest<void>(`/api/v1/facilities/items/${itemId}`, {
    method: 'DELETE',
  });
}
