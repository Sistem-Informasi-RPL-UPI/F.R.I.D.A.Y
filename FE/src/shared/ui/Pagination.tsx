import { clsx } from 'clsx';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface PaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  ariaLabel: string;
  itemLabel?: string;
}

function getPageItems(
  currentPage: number,
  pageCount: number,
): readonly (number | 'ellipsis')[] {
  if (pageCount <= 5) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }

  const pages = new Set<number>([
    1,
    pageCount,
    Math.max(1, currentPage - 1),
    currentPage,
    Math.min(pageCount, currentPage + 1),
  ]);
  const sorted = Array.from(pages).sort((a, b) => a - b);
  const result: (number | 'ellipsis')[] = [];

  for (let i = 0; i < sorted.length; i += 1) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      result.push('ellipsis');
    }
    result.push(sorted[i]);
  }

  return result;
}

/** Design-system table pagination aligned with design_system_ui_guidelines.md. */
export function Pagination({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  ariaLabel,
  itemLabel = 'data',
}: PaginationProps) {
  if (totalItems <= 0) {
    return null;
  }

  const pageCount = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), pageCount);
  const startItem = (safePage - 1) * pageSize + 1;
  const endItem = Math.min(totalItems, safePage * pageSize);
  const pageItems = getPageItems(safePage, pageCount);

  return (
    <div className="ds-pagination">
      <p className="ds-pagination__info">
        Menampilkan {startItem}–{endItem} dari {totalItems} {itemLabel}
      </p>

      <nav className="ds-pagination__nav" aria-label={ariaLabel}>
        <button
          type="button"
          className="ds-pagination__btn"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage === 1}
          aria-label="Halaman sebelumnya"
        >
          <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
        </button>

        {pageItems.map((item, index) =>
          item === 'ellipsis' ? (
            <span
              key={`ellipsis-${index}`}
              className="ds-pagination__ellipsis"
              aria-hidden="true"
            >
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              className={clsx(
                'ds-pagination__btn',
                safePage === item && 'ds-pagination__btn--active',
              )}
              onClick={() => onPageChange(item)}
              aria-label={`Halaman ${item}`}
              aria-current={safePage === item ? 'page' : undefined}
            >
              {item}
            </button>
          ),
        )}

        <button
          type="button"
          className="ds-pagination__btn"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage === pageCount}
          aria-label="Halaman berikutnya"
        >
          <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      </nav>
    </div>
  );
}
