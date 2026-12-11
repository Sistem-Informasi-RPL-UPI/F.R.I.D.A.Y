import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFns,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import {
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui';
import { EmptyState } from '../empty-state/EmptyState';
import { ErrorState } from '../error-state/ErrorState';
import { LoadingState } from '../loading-state/LoadingState';
import { SearchToolbar } from '../search-toolbar/SearchToolbar';

export const dataTableFeatures = tableFeatures({
  rowSortingFeature,
  rowPaginationFeature,
  globalFilteringFeature,
  columnFilteringFeature,
  columnVisibilityFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns,
  filterFns,
});

export type DataTableFeatures = typeof dataTableFeatures;
export type DataTableColumnDef<TData extends RowData, TValue = any> = ColumnDef<
  DataTableFeatures,
  TData,
  TValue
>;

export function createDataTableColumnHelper<TData extends RowData>() {
  return createColumnHelper<DataTableFeatures, TData>();
}

export interface DataTableProps<TData extends RowData> {
  data: TData[];
  columns: DataTableColumnDef<TData>[];
  searchable?: boolean;
  searchPlaceholder?: string;
  pageSize?: number;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  toolbarActions?: ReactNode;
  ariaLabel?: string;
  className?: string;
}

export function DataTable<TData extends RowData>({
  data,
  columns,
  searchable = true,
  searchPlaceholder = 'Cari di tabel...',
  pageSize = 10,
  isLoading = false,
  error = null,
  onRetry,
  emptyTitle = 'Belum ada data',
  emptyDescription = 'Data akan muncul di sini setelah tersedia.',
  toolbarActions,
  ariaLabel = 'Navigasi halaman tabel',
  className,
}: DataTableProps<TData>) {
  const [searchQuery, setSearchQuery] = useState('');

  const table = useTable<
    DataTableFeatures,
    TData,
    {
      pagination: { pageIndex: number; pageSize: number };
      sorting: { id: string; desc: boolean }[];
      globalFilter: unknown;
    }
  >(
    {
      features: dataTableFeatures,
      data,
      columns,
      initialState: {
        pagination: {
          pageIndex: 0,
          pageSize,
        },
      },
    },
    (state) => ({
      pagination: state.pagination,
      sorting: state.sorting,
      globalFilter: state.globalFilter,
    }),
  );

  function handleSearchChange(value: string) {
    setSearchQuery(value);
    table.setGlobalFilter(value);
    table.setPageIndex(0);
  }

  if (isLoading) {
    return <LoadingState variant="skeleton" rows={5} className={className} />;
  }

  if (error) {
    return (
      <ErrorState
        title="Gagal memuat tabel"
        description={error}
        onRetry={onRetry}
        className={className}
      />
    );
  }

  const totalFilteredRows = table.getFilteredRowModel().rows.length;
  const rows = table.getRowModel().rows;
  const { pagination } = table.state;

  return (
    <div
      data-slot="data-table"
      className={cn('flex flex-col gap-4', className)}
    >
      {(searchable || toolbarActions) && (
        <SearchToolbar
          value={searchQuery}
          onChange={handleSearchChange}
          placeholder={searchPlaceholder}
          actions={toolbarActions}
        />
      )}

      {totalFilteredRows === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <>
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    const canSort = header.column.getCanSort();
                    const sortDir = header.column.getIsSorted();

                    return (
                      <TableHead key={header.id}>
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className="inline-flex items-center gap-1.5 font-heading font-bold text-ink-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-ring rounded-[var(--radius-sm)] cursor-pointer"
                          >
                            <table.FlexRender header={header} />
                            {sortDir === 'asc' ? (
                              <ArrowUp
                                className="size-3.5 text-primary"
                                aria-hidden="true"
                              />
                            ) : sortDir === 'desc' ? (
                              <ArrowDown
                                className="size-3.5 text-primary"
                                aria-hidden="true"
                              />
                            ) : (
                              <ArrowUpDown
                                className="size-3.5 text-ink-muted"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        ) : (
                          <table.FlexRender header={header} />
                        )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <Pagination
            currentPage={pagination.pageIndex + 1}
            totalItems={totalFilteredRows}
            pageSize={pagination.pageSize}
            onPageChange={(page) => table.setPageIndex(page - 1)}
            ariaLabel={ariaLabel}
          />
        </>
      )}
    </div>
  );
}
