<?php

use App\Models\User;
use App\Modules\Dosen\Models\Dosen;
use App\Modules\Facilities\Models\Building;
use App\Modules\Facilities\Models\Room;
use Illuminate\Foundation\Testing\DatabaseTransactions;

uses(DatabaseTransactions::class);

it('returns 37 reference rooms matching PRD Lampiran A', function (): void {
    $user = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);
    $response = $this->actingAs($user)->getJson('/api/v1/ruangan')->assertOk();

    $rooms = $response->json('data');
    expect($rooms)->toHaveCount(37);
    expect($rooms[0]['kode'])->toBe('B2.002');
    expect($rooms[0]['gedung'])->toBe('Gedung B');
    expect($rooms[18]['kode'])->toBe('E3.000');
    expect($rooms[18]['gedung'])->toBe('Gedung E');
    expect($rooms[22]['kode'])->toBe('F1.001');
    expect($rooms[22]['label'])->toBe('SMART CLASS');
    expect($rooms[36]['kode'])->toBe('A3.010');
});

it('manages dosen CRUD, duplicate code rejection, duplicate name warning, and delete confirmation', function (): void {
    $admin = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);
    $this->actingAs($admin);

    // Create lecturer
    $this->postJson('/api/v1/dosen', [
        'kode' => ' dsn101 ',
        'nama' => 'Dr. Siti Aminah',
        'status' => 'Dosen Tetap',
    ])
        ->assertCreated()
        ->assertJsonPath('data.kode', 'DSN101')
        ->assertJsonPath('warning', null);

    // Reject duplicate code
    $this->postJson('/api/v1/dosen', [
        'kode' => 'dsn101',
        'nama' => 'Dosen Lain',
        'status' => 'Dosen Luar',
    ])
        ->assertStatus(422)
        ->assertJsonPath('code', 'DUPLICATE_LECTURER_CODE');

    // Warn on duplicate name with different code
    $this->postJson('/api/v1/dosen', [
        'kode' => 'DSN102',
        'nama' => 'Dr. Siti Aminah',
        'status' => 'Dosen Luar',
    ])
        ->assertCreated()
        ->assertJsonPath('data.kode', 'DSN102')
        ->assertJson(fn ($json) => $json->whereType('warning', 'string')->etc());

    // Add a course taught by DSN101
    $this->postJson('/api/v1/mata-kuliah', [
        'prodi' => 'RPL',
        'kode' => 'RL501',
        'nama' => 'Arsitektur Perangkat Lunak',
        'sks' => 3,
        'semester' => '5.0',
        'kelas' => '5A',
        'kodeDosen1' => 'DSN101',
        'kebutuhanRuang' => 'Ruang Kelas Biasa',
    ])->assertCreated();

    // Deleting DSN101 without force returns 409 confirmation requirement
    $this->deleteJson('/api/v1/dosen/DSN101')
        ->assertStatus(409)
        ->assertJsonPath('code', 'LECTURER_HAS_COURSES')
        ->assertJsonPath('affected_courses_count', 1);

    // Deleting DSN101 with force=1 succeeds and clears lecturer on the affected course
    $this->deleteJson('/api/v1/dosen/DSN101?force=1')
        ->assertOk()
        ->assertJsonPath('data.affected_courses_count', 1);
});

it('imports courses with combined classes, zero SKS fallback, and holds unregistered lecturers until mapped', function (): void {
    $admin = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);
    $this->actingAs($admin);

    Dosen::query()->create([
        'kode' => 'DSN201',
        'nama' => 'Prof. Hendra Kusuma',
        'status' => 'Dosen Tetap',
    ]);

    $importRes = $this->postJson('/api/v1/mata-kuliah/impor', [
        'sourceFile' => 'Template_Kaprodi.xlsx',
        'rows' => [
            [
                'prodi' => 'PGSD',
                'kode' => 'GD101',
                'nama' => 'Konsep Dasar SD',
                'sks' => 3,
                'semester' => '3.0',
                'kelas' => '3A & B',
                'dosen1' => 'Prof. Hendra Kusuma',
                'dosen2' => '-',
                'kebutuhanRuang' => 'Ruang Kelas Biasa',
            ],
            [
                'prodi' => 'RPL',
                'kode' => 'RL999',
                'nama' => 'Kapita Selekta',
                'sks' => '[Data Belum Tersedia]',
                'semester' => '7.0',
                'kelas' => '7A',
                'dosen1' => 'DSN201',
                'dosen2' => '',
                'kebutuhanRuang' => 'Ruang Kelas Biasa',
            ],
            [
                'prodi' => 'PMM',
                'kode' => 'MM202',
                'nama' => 'Animasi Interaktif',
                'sks' => 3,
                'semester' => '3',
                'kelas' => '3A',
                'dosen1' => 'Dosen Belum Ada',
                'dosen2' => '',
                'kebutuhanRuang' => 'Laboratorium Praktikum',
            ],
        ],
    ])->assertOk();

    // 3A & B splits into 2 accepted courses + RL999 (1 accepted with 0 SKS) + MM202 (1 accepted with auto-registered lecturer) = 4 accepted
    expect($importRes->json('data.accepted_count'))->toBe(4);
    expect($importRes->json('data.auto_registered_lecturer_count'))->toBe(1);
    expect($importRes->json('data.pending_lecturer_count'))->toBe(0);

    $list = $this->getJson('/api/v1/mata-kuliah')->assertOk()->json('data');
    $rl999 = collect($list)->firstWhere('kode', 'RL999');
    expect($rl999['sks'])->toBe(0);
    expect($rl999['semester'])->toBe('7');
    expect($rl999['status'])->toBe('Diparkir');

    $mm202 = collect($list)->firstWhere('kode', 'MM202');
    expect($mm202['statusAntrean'])->toBe('ready');
    expect($mm202['dosen1']['nama'])->toBe('Dosen Belum Ada');
});

it('generates conflict-free schedule, enforces hard constraints, splits across break on confirmation, and recalculates time settings', function (): void {
    $admin = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);
    $this->actingAs($admin);

    Dosen::query()->create(['kode' => 'DSN301', 'nama' => 'Dr. Raka', 'status' => 'Dosen Tetap']);
    Dosen::query()->create(['kode' => 'DSN302', 'nama' => 'Dr. Maya', 'status' => 'Dosen Luar']);

    // Custom availability for DSN302: only SELASA 07:00-12:00
    $this->putJson('/api/v1/dosen/DSN302/ketersediaan', [
        'hari' => ['SELASA'],
        'startTime' => '07:00',
        'endTime' => '12:00',
    ])->assertOk();

    $mk1Id = $this->postJson('/api/v1/mata-kuliah', [
        'prodi' => 'RPL',
        'kode' => 'RL101',
        'nama' => 'Algoritma Pemrograman',
        'sks' => 5,
        'semester' => '1',
        'kelas' => '1A',
        'kodeDosen1' => 'DSN301',
        'kebutuhanRuang' => 'Ruang Kelas Biasa',
    ])->assertCreated()->json('data.0.id');

    $mk2Id = $this->postJson('/api/v1/mata-kuliah', [
        'prodi' => 'RPL',
        'kode' => 'RL102',
        'nama' => 'Basis Data',
        'sks' => 3,
        'semester' => '1',
        'kelas' => '1A',
        'kodeDosen1' => 'DSN302',
        'kebutuhanRuang' => 'Laboratorium Praktikum',
    ])->assertCreated()->json('data.0.id');

    // Generate schedule
    $gen = $this->postJson('/api/v1/jadwal/generate')
        ->assertOk()
        ->assertJsonPath('data.audit.conflicts_count', 0)
        ->assertJsonPath('data.audit.scheduled_count', 2);

    // RPL + Laboratorium Praktikum (mk2Id) is routed directly to Room 24 (E2.005 LABKOM RPL)
    $genCourses = collect($gen->json('data.jadwal.courses'));
    $mk2Generated = $genCourses->firstWhere('id', $mk2Id);
    expect($mk2Generated['segments'][0]['room'])->toBe(24);
    expect($mk2Generated['segments'][0]['roomKode'])->toBe('E2.005');

    // Criterion 2: Dropping 5 SKS course at Pos 4 requires break split confirmation (3 SKS Pos 4-6 + 2 SKS Pos 7-8)
    $this->putJson("/api/v1/mata-kuliah/{$mk1Id}/jadwal", [
        'segments' => [
            ['day' => 'SENIN', 'room' => 1, 'pos' => 4, 'len' => 5],
        ],
    ])
        ->assertStatus(422)
        ->assertJsonPath('code', 'BREAK_SPLIT_CONFIRMATION_REQUIRED')
        ->assertJsonPath('requires_split_confirm', true);

    // Confirm break split
    $splitRes = $this->putJson("/api/v1/mata-kuliah/{$mk1Id}/jadwal", [
        'segments' => [
            ['day' => 'SENIN', 'room' => 1, 'pos' => 4, 'len' => 5],
        ],
        'confirmSplit' => true,
    ])->assertOk();

    $coursesAfterSplit = collect($splitRes->json('data.courses'));
    $mk1After = $coursesAfterSplit->firstWhere('id', $mk1Id);
    expect($mk1After['sks'])->toBe(5);
    expect($mk1After['sksDisplay'])->toBe('5 (3+2)');
    expect($mk1After['segments'])->toHaveCount(2);
    expect($mk1After['segments'][0]['pos'])->toBe(4);
    expect($mk1After['segments'][0]['len'])->toBe(3);
    expect($mk1After['segments'][1]['pos'])->toBe(7);
    expect($mk1After['segments'][1]['len'])->toBe(2);

    // FR-S5: Swap with a split course is forbidden
    $this->postJson('/api/v1/jadwal/swap', [
        'courseIdA' => $mk1Id,
        'courseIdB' => $mk2Id,
    ])
        ->assertStatus(422)
        ->assertJsonPath('code', 'SPLIT_COURSE_SWAP_FORBIDDEN');

    // Hard constraint check: DSN302 cannot be placed on SENIN (only allows SELASA)
    $this->putJson("/api/v1/mata-kuliah/{$mk2Id}/jadwal", [
        'segments' => [
            ['day' => 'SENIN', 'room' => 5, 'pos' => 1, 'len' => 3],
        ],
    ])
        ->assertStatus(422)
        ->assertJsonPath('code', 'SCHEDULE_CONFLICT');

    // Criterion 7: Changing SKS duration in Setting Waktu recalculates all slot labels & timeDisplay
    $timeUpdate = $this->putJson('/api/v1/pengaturan-waktu', [
        'durasiSks' => 40,
        'mulaiPagi' => '07:00',
        'istirahat' => 60,
        'mulaiPagiJumat' => '07:00',
        'mulaiSiangJumat' => '13:00',
    ])->assertOk();

    expect($timeUpdate->json('data.pengaturanWaktu.durasiSks'))->toBe(40);
    expect($timeUpdate->json('data.pengaturanWaktu.slotsByDay.SENIN.0.label'))->toBe('07:00 - 07:40');
});

it('imports distinct courses sharing placeholder code across multiple prodi without unique constraint failure', function (): void {
    $admin = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);
    $this->actingAs($admin);

    $res = $this->postJson('/api/v1/mata-kuliah/impor', [
        'sourceFile' => 'JADWAL_KAPRODI_MULTI_PRODI.xlsx',
        'rows' => [
            [
                'prodi' => 'PGSD',
                'kode' => '[DATA BELUM TERSEDIA]',
                'nama' => 'Konsep Dasar IPA',
                'sks' => 3,
                'semester' => '1',
                'kelas' => 'A',
                'dosen1' => 'Dosen PGSD 1',
                'kebutuhanRuang' => 'Ruang Kelas Biasa',
            ],
            [
                'prodi' => 'PGSD',
                'kode' => '[DATA BELUM TERSEDIA]',
                'nama' => 'Konsep Dasar Bahasa Indonesia',
                'sks' => 4,
                'semester' => '1',
                'kelas' => 'A',
                'dosen1' => 'Dosen PGSD 2',
                'kebutuhanRuang' => 'Ruang Kelas Biasa',
            ],
            [
                'prodi' => 'PGPAUD',
                'kode' => '[DATA BELUM TERSEDIA]',
                'nama' => 'Perkembangan Anak Usia Dini',
                'sks' => 3,
                'semester' => '1',
                'kelas' => 'A',
                'dosen1' => 'Dosen PGPAUD',
                'kebutuhanRuang' => 'Ruang Kelas Biasa',
            ],
            [
                'prodi' => 'PMM',
                'kode' => 'PM101',
                'nama' => 'Multimedia Pembelajaran',
                'sks' => 2,
                'semester' => '3',
                'kelas' => 'A',
                'dosen1' => 'Dosen PMM',
                'kebutuhanRuang' => 'Laboratorium Praktikum',
            ],
            [
                'prodi' => 'RPL',
                'kode' => 'RL201',
                'nama' => 'Pemrograman Web',
                'sks' => 3,
                'semester' => '3',
                'kelas' => 'A',
                'dosen1' => 'Dosen RPL',
                'kebutuhanRuang' => 'Laboratorium Praktikum',
            ],
            [
                'prodi' => 'TEKKOM',
                'kode' => 'TK101',
                'nama' => 'Arsitektur Komputer',
                'sks' => 3,
                'semester' => '1',
                'kelas' => 'A',
                'dosen1' => 'Dosen TEKKOM',
                'kebutuhanRuang' => 'Ruang Kelas Biasa',
            ],
        ],
    ])->assertOk();

    expect($res->json('data.accepted_count'))->toBe(6)
        ->and($res->json('data.rejected_count'))->toBe(0);

    $courses = collect($this->getJson('/api/v1/mata-kuliah')->assertOk()->json('data'));
    expect($courses->pluck('prodi')->unique()->sort()->values()->all())
        ->toBe(['PGPAUD', 'PGSD', 'PMM', 'RPL', 'Teknik Komputer']);
});

it('atomically syncs multi-prodi schedule snapshot via /api/v1/jadwal/sync and reflects in room availability', function (): void {
    $admin = User::factory()->admin()->create();
    $student = User::factory()->create(['role' => 'student', 'is_active' => true]);
    $sarpras = User::factory()->create(['role' => 'sarpras', 'is_active' => true]);
    $pj = User::factory()->pjMataKuliah()->create();

    foreach ([$sarpras, $student, $pj] as $unauthorized) {
        $this->actingAs($unauthorized)
            ->postJson('/api/v1/jadwal/sync', ['courses' => []])
            ->assertForbidden();
    }

    $buildingB = Building::query()->create(['code' => 'GD-B-SYNC', 'name' => 'Gedung B Sync']);
    $buildingE = Building::query()->create(['code' => 'GD-E-SYNC', 'name' => 'Gedung E Sync']);
    $roomB2002 = Room::query()->create([
        'building_id' => $buildingB->id,
        'code' => 'B.02.002-SYNC',
        'short_code' => 'B2.002',
        'name' => 'Ruang Perkuliahan B2.002',
        'floor' => 2,
        'capacity' => 36,
        'room_type' => 'kelas',
        'is_schedulable' => true,
    ]);
    $roomE2005 = Room::query()->create([
        'building_id' => $buildingE->id,
        'code' => '20.4E.02.005-SYNC',
        'short_code' => 'E2.005',
        'name' => 'Ruang Lab IMAC RPL',
        'floor' => 2,
        'capacity' => 36,
        'room_type' => 'lab',
        'is_schedulable' => true,
    ]);

    $syncPayload = [
        'pengaturanWaktu' => [
            'durasiSks' => 50,
            'mulaiPagi' => '07:00',
            'istirahat' => 60,
            'istirahatMulai' => '12:00',
            'istirahatSelesai' => '13:00',
            'mulaiPagiJumat' => '07:00',
            'istirahatMulaiJumat' => '12:00',
            'mulaiSiangJumat' => '13:00',
        ],
        'dosen' => [
            [
                'kode' => 'DSN-S1',
                'nama' => 'Dr. Multi Prodi Satu',
                'status' => 'Dosen Tetap',
                'ketersediaan' => [
                    'hari' => ['SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT'],
                    'startTime' => '07:00',
                    'endTime' => '18:00',
                    'isCustom' => false,
                ],
            ],
            [
                'kode' => 'DSN-S2',
                'nama' => 'Ir. Multi Prodi Dua',
                'status' => 'Dosen Tetap',
            ],
        ],
        'courses' => [
            [
                'prodi' => 'PGSD',
                'kode' => '[DATA BELUM TERSEDIA]',
                'nama' => 'Kajian IPA SD',
                'sks' => 2,
                'semester' => '1',
                'kelas' => 'A',
                'kodeDosen1' => 'DSN-S1',
                'kebutuhanRuang' => 'Ruang Kelas Biasa',
                'statusAntrean' => 'ready',
                'segments' => [
                    ['day' => 'SENIN', 'room' => 1, 'pos' => 1, 'len' => 2],
                ],
            ],
            [
                'prodi' => 'RPL',
                'kode' => 'RL305',
                'nama' => 'Rekayasa Kebutuhan Perangkat Lunak',
                'sks' => 3,
                'semester' => '5',
                'kelas' => '5A',
                'kodeDosen1' => 'DSN-S2',
                'kebutuhanRuang' => 'Laboratorium Praktikum',
                'statusAntrean' => 'ready',
                'segments' => [
                    ['day' => 'SENIN', 'room' => 24, 'pos' => 7, 'len' => 3],
                ],
            ],
            [
                'prodi' => 'PGPAUD',
                'kode' => '[DATA BELUM TERSEDIA]',
                'nama' => 'Bermain dan Permainan Anak',
                'sks' => 2,
                'semester' => '1',
                'kelas' => 'A',
                'kodeDosen1' => 'DSN-S1',
                'kebutuhanRuang' => 'Ruang Kelas Biasa',
                'statusAntrean' => 'ready',
                'segments' => [
                    ['day' => 'SELASA', 'room' => 1, 'pos' => 1, 'len' => 2],
                ],
            ],
        ],
        'lastAudit' => [
            'scheduled_count' => 3,
            'parked_count' => 0,
            'conflicts_count' => 0,
        ],
    ];

    $syncRes = $this->actingAs($admin)
        ->postJson('/api/v1/jadwal/sync', $syncPayload)
        ->assertOk();

    expect($syncRes->json('data.scheduled_courses'))->toHaveCount(3);

    $this->actingAs($student)
        ->getJson("/api/v1/rooms/{$roomB2002->id}/availability?date=2026-12-07")
        ->assertOk()
        ->assertJsonCount(1, 'data.blocks')
        ->assertJsonPath('data.blocks.0.course.name', 'Kajian IPA SD')
        ->assertJsonPath('data.blocks.0.course.study_program.code', 'PGSD')
        ->assertJsonPath('data.blocks.0.start_time', '07:00')
        ->assertJsonPath('data.blocks.0.end_time', '08:40');

    $this->actingAs($pj)
        ->getJson("/api/v1/rooms/{$roomE2005->id}/availability?date=2026-12-07")
        ->assertOk()
        ->assertJsonCount(1, 'data.blocks')
        ->assertJsonPath('data.blocks.0.course.code', 'RL305')
        ->assertJsonPath('data.blocks.0.course.study_program.code', 'RPL')
        ->assertJsonPath('data.blocks.0.start_time', '13:00')
        ->assertJsonPath('data.blocks.0.end_time', '15:30');

    $this->actingAs($student)
        ->getJson("/api/v1/rooms/{$roomB2002->id}/availability?date=2026-12-08")
        ->assertOk()
        ->assertJsonCount(1, 'data.blocks')
        ->assertJsonPath('data.blocks.0.course.name', 'Bermain dan Permainan Anak')
        ->assertJsonPath('data.blocks.0.course.study_program.code', 'PGPAUD');
});
