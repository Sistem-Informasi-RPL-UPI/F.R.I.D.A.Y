import clsx from 'clsx';
import { Minus, Plus, Search, ShoppingBag, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Alert, Badge, Button, Card, Input } from '@/shared/ui';
import type { LoanItemId } from '@/shared/item-loans/demoData';
import type { ItemAvailabilityEntry } from '../../api/organisasiApi';
import { LoanItemIcon } from './LoanItemIcon';

export interface SelectedLoanItemState {
  item_id: number;
  quantity: number;
}

const inventoryIcons: [RegExp, LoanItemId][] = [
  [/proyektor|projector/i, 'proyektor'],
  [/kamera|camera/i, 'kamera'],
  [/tripod/i, 'tripod'],
  [/speaker|sound system/i, 'speaker'],
  [/terminal listrik|stopkontak/i, 'terminal_listrik'],
  [/hdmi/i, 'hdmi'],
];

function getInventoryIcon(name: string) {
  return inventoryIcons.find(([pattern]) => pattern.test(name))?.[1];
}

interface ItemSelectionSectionProps {
  hasValidRange: boolean;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  itemSearch: string;
  onItemSearchChange: (val: string) => void;
  filteredOptions: ItemAvailabilityEntry[];
  itemAvailabilityMap: Map<number, ItemAvailabilityEntry>;
  selectedItems: SelectedLoanItemState[];
  onAddItem: (itemId: number) => void;
  onUpdateQty: (itemId: number, qty: number) => void;
  onRemoveItem: (itemId: number) => void;
  required: boolean;
  basketAction?: ReactNode;
}

export function ItemSelectionSection({
  hasValidRange,
  isLoading,
  isError,
  onRetry,
  itemSearch,
  onItemSearchChange,
  filteredOptions,
  itemAvailabilityMap,
  selectedItems,
  onAddItem,
  onUpdateQty,
  onRemoveItem,
  required,
  basketAction,
}: ItemSelectionSectionProps) {
  const selectedQtyMap = new Map(
    selectedItems.map((item) => [item.item_id, item.quantity]),
  );
  const totalUnits = selectedItems.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );

  return (
    <section
      className={clsx(
        'org-item-picker-box',
        basketAction && 'org-item-picker-box--standalone',
      )}
      aria-label="Pemilihan Barang dan Cek Ketersediaan"
    >
      <div className="org-inventory-layout">
        <Card className="org-inventory-catalog">
          <div className="org-item-picker-box__head">
            <div>
              <h3 className="org-item-picker-box__title">Katalog Inventaris</h3>
              <p className="org-muted-text org-inventory-caption">
                Stok mengikuti ketersediaan inventaris aktif.
              </p>
            </div>
            <div className="org-item-picker-box__badges">
              <Badge tone={required ? 'primary' : 'secondary'}>
                {required ? 'Wajib' : 'Opsional'}
              </Badge>
              {hasValidRange && !isLoading && !isError && (
                <Badge tone="outline">{itemAvailabilityMap.size} barang</Badge>
              )}
            </div>
          </div>

          {!hasValidRange ? (
            <p className="org-muted-text org-inventory-caption">
              {required
                ? 'Pilih tanggal kegiatan di tahap pertama untuk melihat stok.'
                : 'Pilih tanggal dan rentang jam yang valid untuk melihat stok.'}
            </p>
          ) : isError ? (
            <Alert tone="danger">
              Stok barang gagal dimuat.{' '}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetry}
              >
                Coba lagi
              </Button>
            </Alert>
          ) : isLoading ? (
            <p className="org-muted-text org-inventory-caption" role="status">
              Mengecek stok pada jadwal yang dipilih…
            </p>
          ) : (
            <>
              <div className="org-item-picker-controls">
                <div className="rmb-search-wrap">
                  <Search
                    size={15}
                    className="rmb-search-wrap__icon"
                    aria-hidden="true"
                  />
                  <Input
                    aria-label="Cari barang tersedia"
                    placeholder="Cari nama atau kode barang..."
                    value={itemSearch}
                    onChange={(e) => onItemSearchChange(e.target.value)}
                    className="rmb-search-input"
                  />
                </div>
              </div>

              {filteredOptions.length === 0 && (
                <p className="org-muted-text" role="status">
                  {itemAvailabilityMap.size > 0
                    ? 'Tidak ada barang yang cocok. Coba nama atau kode lain.'
                    : 'Belum ada barang dalam katalog.'}
                </p>
              )}

              {filteredOptions.length > 0 && (
                <div className="org-item-catalog-grid">
                  {filteredOptions.map((entry) => {
                    const selectedQty = selectedQtyMap.get(entry.id) ?? 0;
                    const isSelected = selectedQty > 0;
                    const effectiveMax =
                      entry.max_per_loan != null
                        ? Math.min(entry.available_quantity, entry.max_per_loan)
                        : entry.available_quantity;
                    return (
                      <div
                        key={entry.id}
                        className={clsx(
                          'org-item-catalog-card',
                          isSelected && 'org-item-catalog-card--selected',
                        )}
                      >
                        <div className="org-item-catalog-card__header">
                          <span className="org-item-catalog-card__icon">
                            <LoanItemIcon
                              itemId={getInventoryIcon(entry.name)}
                              size={17}
                            />
                          </span>
                          <div className="org-item-catalog-card__info">
                            <strong>{entry.name}</strong>
                            <span className="org-muted-text">
                              <span className="org-mono">{entry.code}</span> ·{' '}
                              {entry.category}
                            </span>
                          </div>
                          <Badge
                            tone={
                              entry.available_quantity === 0
                                ? 'danger'
                                : entry.available_quantity <= 2
                                  ? 'warning'
                                  : 'success'
                            }
                          >
                            {entry.available_quantity === 0
                              ? 'Stok habis'
                              : entry.available_quantity <= 2
                                ? 'Stok terbatas'
                                : 'Tersedia'}
                          </Badge>
                        </div>
                        {entry.description && (
                          <p className="org-item-catalog-card__description org-muted-text">
                            {entry.description}
                          </p>
                        )}
                        <div className="org-item-catalog-card__actions">
                          <span className="org-item-catalog-card__stock">
                            Stok {entry.available_quantity}/{entry.total_stock}
                            {entry.max_per_loan != null && (
                              <> · Maks. {entry.max_per_loan}/pengajuan</>
                            )}
                          </span>
                          {isSelected ? (
                            <div
                              className="org-inline-qty"
                              role="group"
                              aria-label={`Atur jumlah ${entry.name}`}
                            >
                              <button
                                type="button"
                                className="org-inline-qty__btn"
                                aria-label={`Kurangi ${entry.name}`}
                                onClick={() =>
                                  selectedQty <= 1
                                    ? onRemoveItem(entry.id)
                                    : onUpdateQty(entry.id, selectedQty - 1)
                                }
                              >
                                <Minus size={13} aria-hidden="true" />
                              </button>
                              <span className="org-inline-qty__val">
                                {selectedQty}
                              </span>
                              <button
                                type="button"
                                className="org-inline-qty__btn"
                                aria-label={`Tambah ${entry.name}`}
                                disabled={selectedQty >= effectiveMax}
                                onClick={() =>
                                  onUpdateQty(entry.id, selectedQty + 1)
                                }
                              >
                                <Plus size={13} aria-hidden="true" />
                              </button>
                            </div>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={
                                entry.available_quantity < 1 || effectiveMax < 1
                              }
                              aria-label={`Pilih ${entry.name}`}
                              onClick={() => onAddItem(entry.id)}
                            >
                              <Plus size={13} aria-hidden="true" />
                              <span>Pilih</span>
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </Card>

        <Card
          className="org-selected-items-box"
          role="region"
          aria-label="Keranjang Peminjaman"
        >
          <div className="org-selected-items-box__head">
            <h3 className="org-item-picker-box__title">Keranjang Peminjaman</h3>
            <Badge tone="primary">
              {selectedItems.length} jenis · {totalUnits} unit
            </Badge>
          </div>
          {selectedItems.length === 0 && (
            <div className="org-inventory-basket-empty">
              <span className="org-item-catalog-card__icon">
                <ShoppingBag size={20} aria-hidden="true" />
              </span>
              <strong>Belum ada barang</strong>
              <p className="org-muted-text org-inventory-caption">
                Barang yang dipilih dari katalog akan tampil di sini.
              </p>
            </div>
          )}
          <ul className="org-selected-items-list" role="list">
            {selectedItems.map((sel) => {
              const meta = itemAvailabilityMap.get(sel.item_id);
              const availQty = meta?.available_quantity ?? sel.quantity;
              const maxPerLoan = meta?.max_per_loan ?? null;
              const effectiveMax =
                maxPerLoan != null ? Math.min(availQty, maxPerLoan) : availQty;
              const exceedsMaxPerLoan =
                maxPerLoan != null && sel.quantity > maxPerLoan;
              return (
                <li key={sel.item_id} className="org-selected-item-row">
                  <div className="org-selected-item-row__info">
                    <strong>{meta?.name ?? `Barang #${sel.item_id}`}</strong>
                    <span className="org-muted-text">
                      Stok waktu ini: {availQty} unit
                      {maxPerLoan != null && (
                        <> · Maks. {maxPerLoan}/pengajuan</>
                      )}
                    </span>
                    {sel.quantity > availQty ? (
                      <Badge tone="danger" className="self-start">
                        Stok kurang
                      </Badge>
                    ) : exceedsMaxPerLoan ? (
                      <Badge tone="danger" className="self-start">
                        Melebihi batas maks. {maxPerLoan} unit
                      </Badge>
                    ) : null}
                  </div>
                  <div className="org-selected-item-row__actions">
                    <Input
                      type="number"
                      aria-label={`Jumlah ${meta?.name ?? 'barang'}`}
                      min={1}
                      max={Math.max(1, effectiveMax)}
                      value={sel.quantity}
                      onChange={(e) =>
                        onUpdateQty(sel.item_id, Number(e.target.value))
                      }
                      className="org-inventory-basket-quantity"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Hapus ${meta?.name ?? 'barang'}`}
                      onClick={() => onRemoveItem(sel.item_id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
          {basketAction && (
            <div className="org-inventory-basket-action">{basketAction}</div>
          )}
        </Card>
      </div>
    </section>
  );
}
