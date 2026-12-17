import {
  CalendarDays,
  CalendarRange,
  ChevronDown,
  FileSpreadsheet,
} from 'lucide-react';
import { useMemo } from 'react';
import { toast } from 'sonner';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui';
import {
  getReportPeriodRange,
  type ReportExportResult,
  type ReportPeriod,
} from '../utils/adminReportExport';

export interface AdminReportExportMenuProps {
  reportTitle: string;
  onExport: (period: ReportPeriod) => ReportExportResult;
  disabled?: boolean;
}

export function AdminReportExportMenu({
  reportTitle,
  onExport,
  disabled = false,
}: AdminReportExportMenuProps) {
  const weeklyRange = useMemo(() => getReportPeriodRange('weekly'), []);
  const monthlyRange = useMemo(() => getReportPeriodRange('monthly'), []);

  function handleSelectPeriod(period: ReportPeriod) {
    const result = onExport(period);
    if (result.count === 0) {
      toast.info(`Belum ada data ${reportTitle} untuk periode ini`, {
        description: `Periode ${result.periodLabel} tidak memiliki data untuk diekspor.`,
      });
      return;
    }

    toast.success(`Report ${reportTitle} berhasil diekspor`, {
      description: `${result.count} data periode ${result.periodLabel} diunduh (${result.fileName}).`,
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            aria-label={`Export Report ${reportTitle}`}
          >
            <FileSpreadsheet size={15} strokeWidth={2} aria-hidden="true" />
            <span>Export Report</span>
            <ChevronDown size={14} strokeWidth={2.1} aria-hidden="true" />
          </Button>
        }
      />

      <DropdownMenuContent align="end" className="min-w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Periode Report (CSV)</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => handleSelectPeriod('weekly')}>
            <CalendarRange
              size={15}
              strokeWidth={2}
              className="shrink-0 text-primary"
              aria-hidden="true"
            />
            <span className="flex flex-col">
              <span className="font-semibold text-ink-primary">
                Report Mingguan
              </span>
              <span className="text-[length:var(--text-caption-size)] font-normal text-ink-muted">
                {weeklyRange.shortRangeLabel}
              </span>
            </span>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => handleSelectPeriod('monthly')}>
            <CalendarDays
              size={15}
              strokeWidth={2}
              className="shrink-0 text-primary"
              aria-hidden="true"
            />
            <span className="flex flex-col">
              <span className="font-semibold text-ink-primary">
                Report Bulanan
              </span>
              <span className="text-[length:var(--text-caption-size)] font-normal text-ink-muted">
                {monthlyRange.shortRangeLabel}
              </span>
            </span>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
