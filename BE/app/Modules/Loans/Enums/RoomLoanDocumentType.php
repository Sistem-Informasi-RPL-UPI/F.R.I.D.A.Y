<?php

namespace App\Modules\Loans\Enums;

enum RoomLoanDocumentType: string
{
    case Spm = 'spm';
    case SuratPengantar = 'surat_pengantar';
    case Sik = 'sik';
    case Pendukung = 'pendukung';
    case FinalArchive = 'final';

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    public function label(): string
    {
        return match ($this) {
            self::Spm => 'Surat Permohonan (SPM)',
            self::SuratPengantar => 'Surat Pengantar',
            self::Sik => 'Surat Izin Kegiatan (SIK)',
            self::Pendukung => 'Dokumen Pendukung',
            self::FinalArchive => 'Dokumen Final',
        };
    }
}
