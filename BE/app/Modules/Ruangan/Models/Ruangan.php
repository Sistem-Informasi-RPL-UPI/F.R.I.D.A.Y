<?php

namespace App\Modules\Ruangan\Models;

use Illuminate\Database\Eloquent\Model;

class Ruangan extends Model
{
    protected $table = 'ruangan';

    public $incrementing = false;

    protected $keyType = 'int';

    protected $fillable = [
        'id',
        'urutan',
        'kode',
        'label',
        'gedung',
    ];

    /**
     * Campus matrix rooms with stable IDs for existing schedule segments.
     *
     * @return array<int, array{id: int, urutan: int, kode: string, label: string, gedung: string}>
     */
    public static function defaultRooms(): array
    {
        $gedungB = [
            ['kode' => 'B.02.002', 'label' => 'Labkom Bahasa'],
            ['kode' => 'B.02.006', 'label' => 'Ruang Perkuliahan'],
            ['kode' => 'B.02.007', 'label' => 'Ruang Perkuliahan'],
            ['kode' => 'B.03.001', 'label' => 'Ruang Perkuliahan'],
            ['kode' => 'B.03.002', 'label' => 'Smartclass'],
            ['kode' => 'B.03.006', 'label' => 'Labkom Pendidikan'],
            ['kode' => 'B.03.007', 'label' => 'Ruang Perkuliahan'],
            ['kode' => 'B.04.001', 'label' => 'Ruang Perkuliahan'],
            ['kode' => 'B.04.002', 'label' => 'Ruang Perkuliahan'],
            ['kode' => 'B.04.006', 'label' => 'Ruang Perkuliahan'],
            ['kode' => 'B.05.000', 'label' => 'Ruang Perkuliahan'],
            ['kode' => 'B.05.001', 'label' => 'Ruang Perkuliahan'],
            ['kode' => 'B.05.002', 'label' => 'Ruang Perkuliahan'],
            ['kode' => 'B.05.005', 'label' => 'Ruang Perkuliahan'],
            ['kode' => 'B.05.006', 'label' => 'Ruang Perkuliahan'],
            ['kode' => 'B.05.007', 'label' => 'Ruang Perkuliahan'],
            ['kode' => 'B.05.008', 'label' => 'Ruang Perkuliahan'],
            ['kode' => 'B.05.009', 'label' => 'Ruang Perkuliahan'],
        ];

        $gedungE = [
            ['kode' => '20.4E.03.000', 'label' => 'Ruang Perkuliahan'],
            ['kode' => '20.4E.03.001', 'label' => 'Ruang Perkuliahan'],
            ['kode' => '20.4E.03.002', 'label' => 'Ruang Perkuliahan'],
            ['kode' => '20.4E.03.003', 'label' => 'Ruang Perkuliahan'],
        ];

        $smartClassAndLab = [
            ['kode' => 'F1.001', 'label' => 'SMART CLASS'],
            ['kode' => '20.4E.02.005', 'label' => 'Ruang Lab IMAC RPL'],
            ['kode' => '20.4E.02.001', 'label' => 'Ruang Lab PGSD'],
            ['kode' => 'A3.006', 'label' => 'LABKOM MULTIMEDIA'],
            ['kode' => '20.4E.01.004', 'label' => 'Ruang Lab Robotika'],
            ['kode' => 'F1.003', 'label' => 'LAB IPA'],
            ['kode' => 'D1.001', 'label' => 'LAB. IPS'],
            ['kode' => 'D1.002', 'label' => 'Ruang Kajian PGPAUD'],
            ['kode' => 'D1.003', 'label' => 'LAB. PGPAUD'],
            ['kode' => 'D1.004', 'label' => 'LAB. BAHASA'],
            ['kode' => 'D1.005', 'label' => 'LAB. Matematika'],
            ['kode' => 'D1.006', 'label' => 'R. Kuliah Lab. Matematika'],
            ['kode' => 'A3.012', 'label' => 'LAB. Inovasi Teknologi dan Media Digital'],
            ['kode' => 'A3.011', 'label' => 'LAB. Studio Foto'],
            ['kode' => 'A3.010', 'label' => 'LAB. AUDIO'],
        ];

        $bookingOnlyRooms = [
            ['kode' => 'B.01.LOBBY', 'label' => 'Lobby Gedung B'],
            ['kode' => 'B.02.005', 'label' => 'Lab RPL'],
            ['kode' => 'B.03.000', 'label' => 'Lab TEKKOM'],
            ['kode' => 'B.03.005', 'label' => 'Audio Visual'],
            ['kode' => 'B.04.000', 'label' => 'Ruang Perkuliahan'],
            ['kode' => 'B.04.005', 'label' => 'Ruang Perkuliahan'],
            ['kode' => 'CBR 1.420.10.01.079', 'label' => 'Ruang Perkuliahan 1-1.4'],
            ['kode' => '20.4E.01.000', 'label' => 'Ruang Aula Pertemuan'],
            ['kode' => '20.4E.01.003', 'label' => 'Ruang Lab TEKKOM'],
            ['kode' => '20.4E.02.002', 'label' => 'Ruang Teknologi Informasi & Komunikasi'],
            ['kode' => '20.4E.02.006', 'label' => 'Ruang Lab Komputer RPL'],
        ];

        $rows = [];
        $no = 1;

        foreach ($gedungB as $room) {
            $rows[] = [
                'id' => $no,
                'urutan' => $no,
                'kode' => $room['kode'],
                'label' => $room['label'],
                'gedung' => 'Gedung B',
            ];
            $no++;
        }

        foreach ($gedungE as $room) {
            $rows[] = [
                'id' => $no,
                'urutan' => $no,
                'kode' => $room['kode'],
                'label' => $room['label'],
                'gedung' => 'Gedung E',
            ];
            $no++;
        }

        foreach ($smartClassAndLab as $lab) {
            $rows[] = [
                'id' => $no,
                'urutan' => $no,
                'kode' => $lab['kode'],
                'label' => $lab['label'],
                'gedung' => 'Smart Class & Lab',
            ];
            $no++;
        }

        foreach ($bookingOnlyRooms as $room) {
            $rows[] = [
                'id' => $no,
                'urutan' => $no,
                'kode' => $room['kode'],
                'label' => $room['label'],
                'gedung' => 'Ruang Peminjaman',
            ];
            $no++;
        }

        return $rows;
    }

    public static function ensureSeeded(): void
    {
        if (
            static::query()->count() === 48
            && static::query()->where('id', 1)->value('kode') === 'B.02.002'
            && static::query()->where('id', 38)->value('kode') === 'B.01.LOBBY'
        ) {
            return;
        }

        foreach (static::defaultRooms() as $room) {
            static::query()->updateOrCreate(['id' => $room['id']], $room);
        }
    }

    public function isLectureRoom(): bool
    {
        return preg_match('/^Ruang Perkuliahan(?: \d[\d.-]*)?$/i', trim($this->label)) === 1
            && strcasecmp(trim($this->kode), 'B.02.005') !== 0
            && preg_match('/^CBR\b/i', trim($this->kode)) !== 1;
    }
}
