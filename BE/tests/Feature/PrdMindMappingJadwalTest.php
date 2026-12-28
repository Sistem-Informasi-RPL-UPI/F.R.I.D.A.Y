<?php

use App\Models\User;
use App\Modules\Academic\Models\StudyProgram;
use App\Modules\Dosen\Models\Dosen;
use App\Modules\Facilities\Models\Building;
use App\Modules\Facilities\Models\Room;
use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Models\RoomLoan;
use App\Modules\MataKuliah\Models\JadwalSegmen;
use App\Modules\MataKuliah\Models\MataKuliah;
use App\Modules\Penjadwalan\Services\PenjadwalanSchedulingBridge;
use App\Modules\Ruangan\Models\Ruangan;
use App\Modules\ScheduleChanges\Models\PjAssignment;
use App\Modules\ScheduleChanges\Models\ScheduleChange;
use App\Modules\Scheduling\Models\ScheduleEntry;
use App\Modules\Scheduling\Models\ScheduleRequirement;
use Illuminate\Foundation\Testing\DatabaseTransactions;

uses(DatabaseTransactions::class);

it('returns 48 reference rooms including 11 student-booking rooms', function (): void {
    $user = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);
    $response = $this->actingAs($user)->getJson('/api/v1/ruangan')->assertOk();

    $rooms = $response->json('data');
    expect($rooms)->toHaveCount(48);
    expect($rooms[0]['kode'])->toBe('B.02.002');
    expect($rooms[0]['label'])->toBe('Labkom Bahasa');
    expect($rooms[0]['gedung'])->toBe('Gedung B');
    expect($rooms[18]['kode'])->toBe('20.4E.03.000');
    expect($rooms[18]['gedung'])->toBe('Gedung E');
    expect($rooms[22]['kode'])->toBe('F1.001');
    expect($rooms[22]['label'])->toBe('SMART CLASS');
    expect($rooms[36]['kode'])->toBe('A3.010');
    expect($rooms[37]['kode'])->toBe('B.01.LOBBY');
    expect($rooms[37]['gedung'])->toBe('Ruang Peminjaman');
    expect($rooms[47]['kode'])->toBe('20.4E.02.006');
    expect($rooms[47]['gedung'])->toBe('Ruang Peminjaman');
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
    $mk1Generated = $genCourses->firstWhere('id', $mk1Id);
    expect(Ruangan::query()->findOrFail($mk1Generated['segments'][0]['room'])->isLectureRoom())->toBeTrue();
    $mk2Generated = $genCourses->firstWhere('id', $mk2Id);
    expect($mk2Generated['segments'][0]['room'])->toBe(24);
    expect($mk2Generated['segments'][0]['roomKode'])->toBe('20.4E.02.005');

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

    Ruangan::query()->where('kode', '20.4E.02.005')->update(['kode' => 'IMAC-UNAVAILABLE']);
    $fallback = $this->postJson('/api/v1/jadwal/generate')->assertOk();
    $rplPractical = collect($fallback->json('data.jadwal.courses'))->firstWhere('id', $mk2Id);
    expect($rplPractical['segments'][0]['roomKode'])->toBe('20.4E.02.006');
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

function createRplScheduleStudent(): User
{
    $program = StudyProgram::firstOrCreate(
        ['code' => 'RPL'],
        ['name' => 'Rekayasa Perangkat Lunak', 'degree' => 'S1', 'color_hex' => '#0101B7'],
    );

    return User::factory()->create([
        'role' => 'student',
        'study_program_id' => $program->id,
        'semester' => 5,
        'is_active' => true,
        'email_verified_at' => now(),
        'profile_completed_at' => now(),
    ]);
}

it('preserves existing pjmk_token and pj_assignments when /api/v1/jadwal/sync is called again', function (): void {
    $admin = User::factory()->admin()->create();
    $student = createRplScheduleStudent();

    $firstPayload = [
        'courses' => [
            [
                'prodi' => 'RPL',
                'kode' => 'RL301',
                'nama' => 'Kualitas, Verifikasi, dan Validasi Perangkat Lunak',
                'sks' => 3,
                'semester' => '5',
                'kelas' => '5A',
                'kebutuhanRuang' => 'Ruang Kelas Biasa',
                'statusAntrean' => 'ready',
                'pjmkToken' => 'RPL3A7K2',
                'segments' => [
                    ['day' => 'SENIN', 'room' => 1, 'pos' => 1, 'len' => 3],
                ],
            ],
        ],
    ];

    $this->actingAs($admin)
        ->postJson('/api/v1/jadwal/sync', $firstPayload)
        ->assertOk();

    $mk = MataKuliah::query()
        ->where('kode', 'RL301')
        ->where('kelas', '5A')
        ->firstOrFail();

    expect($mk->pjmk_token)->toBe('RPL3A7K2');

    $this->actingAs($student)
        ->postJson('/api/v1/pj/claim-token', ['token' => $mk->pjmk_token])
        ->assertCreated();

    expect(PjAssignment::query()->where('user_id', $student->id)->where('mata_kuliah_id', $mk->id)->exists())->toBeTrue();

    // Admin triggers sync again (e.g. moving the segment to SELASA)
    $secondPayload = [
        'courses' => [
            [
                'prodi' => 'RPL',
                'kode' => 'RL301',
                'nama' => 'Kualitas, Verifikasi, dan Validasi Perangkat Lunak',
                'sks' => 3,
                'semester' => '5',
                'kelas' => '5A',
                'kebutuhanRuang' => 'Ruang Kelas Biasa',
                'statusAntrean' => 'ready',
                'pjmkToken' => 'ZZZZ9999', // Even if client sends a different token, DB token must be preserved
                'segments' => [
                    ['day' => 'SELASA', 'room' => 1, 'pos' => 2, 'len' => 3],
                ],
            ],
        ],
    ];

    $this->actingAs($admin)
        ->postJson('/api/v1/jadwal/sync', $secondPayload)
        ->assertOk();

    $mkAfter = MataKuliah::query()->find($mk->id);
    expect($mkAfter)->not->toBeNull();
    expect($mkAfter->pjmk_token)->toBe('RPL3A7K2');
    expect(PjAssignment::query()->where('user_id', $student->id)->where('mata_kuliah_id', $mk->id)->exists())->toBeTrue();

    $this->actingAs($student)
        ->getJson('/api/v1/auth/me')
        ->assertOk()
        ->assertJsonPath('data.active_pj_assignment.mata_kuliah_id', $mk->id);

    $this->actingAs($student)
        ->getJson('/api/v1/pj/my-schedules')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.course.code', 'RL301')
        ->assertJsonPath('data.0.student_class.name', '5A')
        ->assertJsonPath('data.0.effective_slot.day_name', 'Selasa')
        ->assertJsonPath('data.0.effective_slot.day_of_week', 2);
});

it('integrates Mind Mapping schedules end-to-end with PJ claim, temporary room change, admin approval, and re-sync preservation', function (): void {
    $admin = User::factory()->admin()->create();
    $student = createRplScheduleStudent();

    $building = Building::query()->create(['code' => 'GD-B-E2E', 'name' => 'Gedung B E2E']);
    $originRoom = Room::query()->create([
        'building_id' => $building->id,
        'code' => 'B.02.002-E2E',
        'short_code' => 'B2.002',
        'name' => 'Ruang Perkuliahan B2.002',
        'floor' => 2,
        'capacity' => 40,
        'room_type' => 'kelas',
        'is_schedulable' => true,
    ]);
    $targetRoom = Room::query()->create([
        'building_id' => $building->id,
        'code' => 'B.02.003-E2E',
        'short_code' => 'B2.003',
        'name' => 'Ruang Perkuliahan B2.003',
        'floor' => 2,
        'capacity' => 40,
        'room_type' => 'kelas',
        'is_schedulable' => true,
    ]);

    $syncPayload = [
        'courses' => [
            [
                'prodi' => 'RPL',
                'kode' => 'RL301',
                'nama' => 'Kualitas, Verifikasi, dan Validasi Perangkat Lunak',
                'sks' => 3,
                'semester' => '5',
                'kelas' => '5A',
                'kebutuhanRuang' => 'Ruang Kelas Biasa',
                'statusAntrean' => 'ready',
                'pjmkToken' => 'RPL3A7K2',
                'segments' => [
                    ['day' => 'SENIN', 'room' => 1, 'pos' => 1, 'len' => 3],
                ],
            ],
        ],
    ];

    $this->actingAs($admin)
        ->postJson('/api/v1/jadwal/sync', $syncPayload)
        ->assertOk();

    $mk = MataKuliah::query()
        ->where('kode', 'RL301')
        ->where('kelas', '5A')
        ->firstOrFail();

    $this->actingAs($student)
        ->postJson('/api/v1/pj/claim-token', ['token' => 'RPL3A7K2'])
        ->assertCreated();

    $schedulesRes = $this->actingAs($student)
        ->getJson('/api/v1/pj/my-schedules')
        ->assertOk()
        ->assertJsonCount(1, 'data');

    $entryId = (int) $schedulesRes->json('data.0.schedule_entry_id');
    $requirementId = (int) $schedulesRes->json('data.0.schedule_requirement_id');

    expect(ScheduleEntry::query()->whereKey($entryId)->exists())->toBeTrue();
    expect(ScheduleRequirement::query()->whereKey($requirementId)->exists())->toBeTrue();

    $targetDate = now()->next('Monday')->toDateString();

    $changeRes = $this->actingAs($student)
        ->postJson('/api/v1/pj/schedule-changes', [
            'schedule_entry_id' => $entryId,
            'change_type' => 'temporary',
            'target_room_id' => $targetRoom->id,
            'target_date' => $targetDate,
            'time_input_mode' => 'manual',
            'target_start_time' => '13:00',
            'target_end_time' => '15:30',
            'reason' => 'Testing PJ pindah sementara',
        ])
        ->assertCreated();

    $changeId = (int) $changeRes->json('data.id');

    $this->actingAs($admin)
        ->postJson("/api/v1/admin/schedule-changes/{$changeId}/review", [
            'decision' => 'approved',
        ])
        ->assertOk()
        ->assertJsonPath('data.status', 'approved');

    $this->actingAs($student)
        ->getJson("/api/v1/rooms/{$targetRoom->id}/availability?date={$targetDate}")
        ->assertOk()
        ->assertJsonPath('data.blocks.0.course.code', 'RL301')
        ->assertJsonPath('data.blocks.0.start_time', '13:00')
        ->assertJsonPath('data.blocks.0.end_time', '15:30');

    $this->actingAs($admin)
        ->postJson('/api/v1/jadwal/sync', $syncPayload)
        ->assertOk();

    expect(MataKuliah::query()->find($mk->id)?->pjmk_token)->toBe('RPL3A7K2');
    expect(PjAssignment::query()->where('user_id', $student->id)->where('mata_kuliah_id', $mk->id)->where('schedule_requirement_id', $requirementId)->exists())->toBeTrue();
    expect(ScheduleEntry::query()->whereKey($entryId)->exists())->toBeTrue();
    expect(ScheduleChange::query()->whereKey($changeId)->where('status', 'approved')->exists())->toBeTrue();
    expect($originRoom->id)->not->toBe($targetRoom->id);
});

it('syncs approved permanent schedule change back to jadwal_segmen and frees original slot for other PJs', function (): void {
    $admin = User::factory()->admin()->create();
    $pjA = createRplScheduleStudent();
    $pjB = createRplScheduleStudent();

    $building = Building::query()->create(['code' => 'GD-B-PERM', 'name' => 'Gedung B Perm']);
    $roomB2002 = Room::query()->create([
        'building_id' => $building->id,
        'code' => 'B.02.002-PERM',
        'short_code' => 'B2.002',
        'name' => 'Ruang Perkuliahan B2.002',
        'floor' => 2,
        'capacity' => 40,
        'room_type' => 'kelas',
        'is_bookable' => true,
        'is_schedulable' => true,
    ]);
    $roomB2006 = Room::query()->create([
        'building_id' => $building->id,
        'code' => 'B.02.006-PERM',
        'short_code' => 'B2.006',
        'name' => 'Ruang Perkuliahan B2.006',
        'floor' => 2,
        'capacity' => 40,
        'room_type' => 'kelas',
        'is_bookable' => true,
        'is_schedulable' => true,
    ]);
    Room::query()->create([
        'building_id' => $building->id,
        'code' => 'B.02.007-PERM',
        'short_code' => 'B2.007',
        'name' => 'Ruang Perkuliahan B2.007',
        'floor' => 2,
        'capacity' => 40,
        'room_type' => 'kelas',
        'is_bookable' => true,
        'is_schedulable' => true,
    ]);

    $syncPayload = [
        'courses' => [
            [
                'prodi' => 'RPL',
                'kode' => 'RL301',
                'nama' => 'Kualitas Perangkat Lunak',
                'sks' => 3,
                'semester' => '5',
                'kelas' => '5A',
                'kebutuhanRuang' => 'Ruang Kelas Biasa',
                'statusAntrean' => 'ready',
                'pjmkToken' => 'RPL3A7K2',
                'segments' => [
                    ['day' => 'SELASA', 'room' => 1, 'pos' => 1, 'len' => 3],
                ],
            ],
            [
                'prodi' => 'RPL',
                'kode' => 'RL302',
                'nama' => 'Arsitektur Perangkat Lunak',
                'sks' => 3,
                'semester' => '5',
                'kelas' => '5B',
                'kebutuhanRuang' => 'Ruang Kelas Biasa',
                'statusAntrean' => 'ready',
                'pjmkToken' => 'RPL3B8M4',
                'segments' => [
                    ['day' => 'KAMIS', 'room' => 3, 'pos' => 1, 'len' => 3],
                ],
            ],
        ],
    ];

    $this->actingAs($admin)
        ->postJson('/api/v1/jadwal/sync', $syncPayload)
        ->assertOk();

    $mkA = MataKuliah::query()->where('kode', 'RL301')->where('kelas', '5A')->firstOrFail();

    $this->actingAs($pjA)->postJson('/api/v1/pj/claim-token', ['token' => 'RPL3A7K2'])->assertCreated();
    $this->actingAs($pjB)->postJson('/api/v1/pj/claim-token', ['token' => 'RPL3B8M4'])->assertCreated();

    $schedulesA = $this->actingAs($pjA)->getJson('/api/v1/pj/my-schedules')->assertOk();
    $entryIdA = (int) $schedulesA->json('data.0.schedule_entry_id');

    $schedulesB = $this->actingAs($pjB)->getJson('/api/v1/pj/my-schedules')->assertOk();
    $entryIdB = (int) $schedulesB->json('data.0.schedule_entry_id');

    // PJ A requests permanent move from Selasa (B2.002) to Rabu (B2.006 09:30-12:00)
    $changeRes = $this->actingAs($pjA)
        ->postJson('/api/v1/pj/schedule-changes', [
            'schedule_entry_id' => $entryIdA,
            'change_type' => 'permanent',
            'target_room_id' => $roomB2006->id,
            'target_day_of_week' => 3,
            'time_input_mode' => 'manual',
            'target_start_time' => '09:30',
            'target_end_time' => '12:00',
            'reason' => 'Pindah permanen ke hari Rabu',
        ])
        ->assertCreated();

    $changeIdA = (int) $changeRes->json('data.id');

    // Admin approves PJ A's permanent move
    $this->actingAs($admin)
        ->postJson("/api/v1/admin/schedule-changes/{$changeIdA}/review", [
            'decision' => 'approved',
        ])
        ->assertOk()
        ->assertJsonPath('data.status', 'approved');

    // 1. jadwal_segmen for PJ A's course must reflect Rabu, B2.006 (id 2), pos_awal 4, panjang 3
    $segA = JadwalSegmen::query()->where('mata_kuliah_id', $mkA->id)->firstOrFail();
    expect($segA->hari)->toBe('RABU');
    expect($segA->ruangan_id)->toBe(2);
    expect($segA->pos_awal)->toBe(4);
    expect($segA->panjang)->toBe(3);

    // 2. /api/v1/jadwal reflects PJ A's course moved to RABU in B2.006
    $jadwalRes = $this->actingAs($pjB)->getJson('/api/v1/jadwal')->assertOk();
    $courseAFromApi = collect($jadwalRes->json('data.scheduled_courses'))
        ->firstWhere('kode', 'RL301');
    expect($courseAFromApi)->not->toBeNull();
    expect($courseAFromApi['segments'][0]['day'])->toBe('RABU');
    expect($courseAFromApi['segments'][0]['roomKode'])->toBe('B2.006');
    expect($courseAFromApi['segments'][0]['startTime'])->toBe('09:30');
    expect($courseAFromApi['segments'][0]['endTime'])->toBe('12:00');

    // 2b. /api/v1/pj/claimed-course-schedule for PJ A immediately reflects RABU in B2.006
    $this->actingAs($pjA)
        ->getJson('/api/v1/pj/claimed-course-schedule')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.day', 'RABU')
        ->assertJsonPath('data.0.roomKode', 'B2.006')
        ->assertJsonPath('data.0.startTime', '09:30')
        ->assertJsonPath('data.0.endTime', '12:00');

    // 3. Original Tuesday slot in B2.002 is now free
    $nextTuesday = now()->next('Tuesday')->toDateString();
    $this->actingAs($pjB)
        ->getJson("/api/v1/rooms/{$roomB2002->id}/availability?date={$nextTuesday}")
        ->assertOk()
        ->assertJsonCount(0, 'data.blocks');

    // 4. New Wednesday slot in B2.006 shows PJ A's course
    $nextWednesday = now()->next('Wednesday')->toDateString();
    $this->actingAs($pjB)
        ->getJson("/api/v1/rooms/{$roomB2006->id}/availability?date={$nextWednesday}")
        ->assertOk()
        ->assertJsonCount(1, 'data.blocks')
        ->assertJsonPath('data.blocks.0.course.code', 'RL301')
        ->assertJsonPath('data.blocks.0.start_time', '09:30')
        ->assertJsonPath('data.blocks.0.end_time', '12:00');

    // 5. PJ B can successfully submit a move into PJ A's old Selasa B2.002 07:00-09:30 slot
    $this->actingAs($pjB)
        ->postJson('/api/v1/pj/schedule-changes', [
            'schedule_entry_id' => $entryIdB,
            'change_type' => 'permanent',
            'target_room_id' => $roomB2002->id,
            'target_day_of_week' => 2,
            'time_input_mode' => 'manual',
            'target_start_time' => '07:00',
            'target_end_time' => '09:30',
            'reason' => 'Menggunakan ruangan bekas PJ A di hari Selasa',
        ])
        ->assertCreated()
        ->assertJsonPath('data.status', 'pending');
});

it('reflects approved permanent move to non-penjadwalan room in /api/v1/pj/claimed-course-schedule', function (): void {
    $admin = User::factory()->admin()->create();
    $pj = createRplScheduleStudent();

    $building = Building::query()->create(['code' => 'GD-B-NON', 'name' => 'Gedung B Non']);
    Room::query()->create([
        'building_id' => $building->id,
        'code' => 'B.02.002-NON',
        'short_code' => 'B2.002',
        'name' => 'Ruang Perkuliahan B2.002',
        'floor' => 2,
        'capacity' => 40,
        'room_type' => 'kelas',
        'is_bookable' => true,
        'is_schedulable' => true,
    ]);
    $roomB04000 = Room::query()->create([
        'building_id' => $building->id,
        'code' => 'B.04.000',
        'short_code' => null,
        'name' => 'Ruang Perkuliahan',
        'floor' => 4,
        'capacity' => 40,
        'room_type' => 'kelas',
        'is_bookable' => true,
        'is_schedulable' => true,
    ]);

    $this->actingAs($admin)
        ->postJson('/api/v1/jadwal/sync', [
            'courses' => [
                [
                    'prodi' => 'RPL',
                    'kode' => 'RL301',
                    'nama' => 'Kualitas, Verifikasi, dan Validasi Perangkat Lunak',
                    'sks' => 3,
                    'semester' => '5',
                    'kelas' => '5A',
                    'kebutuhanRuang' => 'Ruang Kelas Biasa',
                    'statusAntrean' => 'ready',
                    'pjmkToken' => 'RPL3C9N5',
                    'segments' => [
                        ['day' => 'SENIN', 'room' => 1, 'pos' => 1, 'len' => 3],
                    ],
                ],
            ],
        ])
        ->assertOk();

    $this->actingAs($pj)->postJson('/api/v1/pj/claim-token', ['token' => 'RPL3C9N5'])->assertCreated();

    $entryId = (int) $this->actingAs($pj)
        ->getJson('/api/v1/pj/my-schedules')
        ->assertOk()
        ->json('data.0.schedule_entry_id');

    $changeId = (int) $this->actingAs($pj)
        ->postJson('/api/v1/pj/schedule-changes', [
            'schedule_entry_id' => $entryId,
            'change_type' => 'permanent',
            'target_room_id' => $roomB04000->id,
            'target_day_of_week' => 5,
            'time_input_mode' => 'manual',
            'target_start_time' => '07:00',
            'target_end_time' => '09:30',
            'reason' => 'Pindah ke B.04.000 hari Jumat',
        ])
        ->assertCreated()
        ->json('data.id');

    $this->actingAs($admin)
        ->postJson("/api/v1/admin/schedule-changes/{$changeId}/review", ['decision' => 'approved'])
        ->assertOk();

    $this->actingAs($pj)
        ->getJson('/api/v1/pj/claimed-course-schedule')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.day', 'JUMAT')
        ->assertJsonPath('data.0.roomKode', 'B.04.000')
        ->assertJsonPath('data.0.timeDisplay', '07:00 - 09:30');

    // Now PJ submits a temporary move from the new permanent Friday slot (B.04.000 07:00-09:30) to 15:30-18:00
    $nextFriday = now()->next('Friday')->toDateString();
    $tempRes = $this->actingAs($pj)
        ->postJson('/api/v1/pj/schedule-changes', [
            'schedule_entry_id' => $entryId,
            'change_type' => 'temporary',
            'target_room_id' => $roomB04000->id,
            'target_date' => $nextFriday,
            'time_input_mode' => 'manual',
            'target_start_time' => '15:30',
            'target_end_time' => '18:00',
            'reason' => 'Pindah sementara dari jadwal permanen Jumat',
        ])
        ->assertCreated();

    $tempId = (int) $tempRes->json('data.id');

    $historyRes = $this->actingAs($pj)
        ->getJson('/api/v1/pj/schedule-changes')
        ->assertOk();

    $tempItem = collect($historyRes->json('data'))->firstWhere('id', $tempId);
    $permItem = collect($historyRes->json('data'))->firstWhere('id', $changeId);

    expect($tempItem['original_slot']['day_name'])->toBe('Jumat');
    expect($tempItem['original_slot']['start_time'])->toBe('07:00');
    expect($tempItem['original_slot']['end_time'])->toBe('09:30');
    expect($tempItem['original_slot']['room']['code'])->toBe('B.04.000');

    // Prior permanent move still keeps its own original slot (Senin B2.002)
    expect($permItem['original_slot']['day_name'])->toBe('Senin');
    expect($permItem['original_slot']['room']['short_code'])->toBe('B2.002');

    // Room availability timeline reflects the prior permanent slot in origin_label
    $availRes = $this->actingAs($pj)
        ->getJson("/api/v1/rooms/{$roomB04000->id}/availability?date={$nextFriday}")
        ->assertOk();

    $pendingBlock = collect($availRes->json('data.blocks'))
        ->firstWhere('schedule_change_id', $tempId);
    expect($pendingBlock)->not->toBeNull();
    expect($pendingBlock['origin_label'])->toBe('Pindahan dari Jumat 07:00–09:30 (B.04.000)');
});

it('includes active organization room loans in /api/v1/jadwal roomLoans overlays', function (): void {
    $admin = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);
    $orgUser = User::factory()->create(['role' => 'organization', 'is_active' => true, 'name' => 'HIMARPL']);

    $building = Building::query()->create(['code' => 'GD-E-LOAN', 'name' => 'Gedung E']);
    $roomAula = Room::query()->create([
        'building_id' => $building->id,
        'code' => '20.4E.01.000',
        'short_code' => '20.4E.01.000',
        'name' => 'Ruang Aula Pertemuan',
        'floor' => 1,
        'capacity' => 120,
        'room_type' => 'aula',
        'is_bookable' => true,
        'is_schedulable' => false,
    ]);

    $nextWednesday = now()->next('Wednesday')->toDateString();
    $loan = RoomLoan::query()->create([
        'approval_code' => 'LN-MINDMAP-01',
        'user_id' => $orgUser->id,
        'room_id' => $roomAula->id,
        'event_name' => 'Seminar Nasional RPL',
        'organization_name' => 'HIMARPL UPI Cibiru',
        'pic_name' => 'Budi Santoso',
        'pic_phone' => '081234567890',
        'purpose' => 'Seminar Mahasiswa',
        'booking_date' => $nextWednesday,
        'start_time' => '09:30:00',
        'end_time' => '12:00:00',
        'start_at' => "{$nextWednesday} 09:30:00",
        'end_at' => "{$nextWednesday} 12:00:00",
        'time_input_mode' => 'slot',
        'attendee_count' => 80,
        'status' => RoomLoanStatus::AwaitingFinalDocument->value,
    ]);

    $jadwalRes = $this->actingAs($admin)->getJson('/api/v1/jadwal')->assertOk();
    $loanOverlay = collect($jadwalRes->json('data.roomLoans'))
        ->firstWhere('loanId', $loan->id);

    expect($loanOverlay)->not->toBeNull();
    expect($loanOverlay['room'])->toBe(45);
    expect($loanOverlay['roomKode'])->toBe('20.4E.01.000');
    expect($loanOverlay['day'])->toBe('RABU');
    expect($loanOverlay['pos'])->toBe(4);
    expect($loanOverlay['len'])->toBe(3);
    expect($loanOverlay['eventName'])->toBe('Seminar Nasional RPL');
    expect($loanOverlay['organizationName'])->toBe('HIMARPL UPI Cibiru');
    expect($loanOverlay['bookingDate'])->toBe($nextWednesday);
});

it('updates PJ effective schedule when admin drags a course back to another room after an approved permanent move', function (): void {
    $admin = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);
    $pj = User::factory()->create(['role' => 'student', 'is_active' => true]);

    $buildingB = Building::query()->create(['code' => 'GD-B-DRAG', 'name' => 'Gedung B']);
    $roomB2006 = Room::query()->create([
        'building_id' => $buildingB->id,
        'code' => 'B.02.006',
        'short_code' => 'B2.006',
        'name' => 'Ruang Perkuliahan B2.006',
        'floor' => 2,
        'capacity' => 45,
        'room_type' => 'classroom',
        'is_bookable' => true,
        'is_schedulable' => true,
    ]);
    $roomB3007 = Room::query()->create([
        'building_id' => $buildingB->id,
        'code' => 'B.03.007',
        'short_code' => 'B3.007',
        'name' => 'Ruang Perkuliahan B3.007',
        'floor' => 3,
        'capacity' => 45,
        'room_type' => 'classroom',
        'is_bookable' => true,
        'is_schedulable' => true,
    ]);

    Ruangan::ensureSeeded();
    $ruanganB3007 = Ruangan::query()->where('kode', 'B3.007')->firstOrFail();

    $mk = MataKuliah::query()->create([
        'prodi' => 'PGPAUD',
        'kode' => 'DK300',
        'nama' => 'LANDASAN PENDIDIKAN',
        'sks' => 2,
        'semester' => '1',
        'kelas' => 'A',
        'kebutuhan_ruang' => 'Ruang Kelas Biasa',
        'status_antrean' => 'ready',
    ]);
    $mk->segments()->create([
        'segmen_ke' => 1,
        'hari' => 'SENIN',
        'ruangan_id' => $ruanganB3007->id,
        'pos_awal' => 5,
        'panjang' => 2,
        'include_break' => false,
    ]);

    PjAssignment::query()->create([
        'user_id' => $pj->id,
        'mata_kuliah_id' => $mk->id,
        'status' => PjAssignment::STATUS_APPROVED,
    ]);

    $bridge = app(PenjadwalanSchedulingBridge::class);
    $bridge->syncFromPenjadwalan($admin);

    $entry = ScheduleEntry::query()->latest('id')->firstOrFail();

    // PJ moves permanently from B3.007 (10:20-12:00) to B2.006 (07:00-08:40) and Admin approves
    $change = ScheduleChange::query()->create([
        'schedule_entry_id' => $entry->id,
        'schedule_requirement_id' => $entry->schedule_requirement_id,
        'requested_by' => $pj->id,
        'change_type' => ScheduleChange::TYPE_PERMANENT,
        'target_room_id' => $roomB2006->id,
        'target_day_of_week' => 1,
        'target_start_time' => '07:00:00',
        'target_end_time' => '08:40:00',
        'effective_from' => now('Asia/Jakarta')->toDateString(),
        'effective_until' => now('Asia/Jakarta')->addMonths(4)->toDateString(),
        'reason' => 'Pindah ruang',
        'status' => ScheduleChange::STATUS_APPROVED,
        'reviewed_by' => $admin->id,
        'reviewed_at' => now(),
    ]);
    $bridge->applyApprovedPermanentChange($change);

    // Before admin drag back, PJ sees B2.006 07:00-08:40
    $beforeDrag = $this->actingAs($pj)->getJson('/api/v1/pj/my-schedules')->assertOk();
    expect($beforeDrag->json('data.0.effective_slot.room.short_code'))->toBe('B2.006');
    expect($beforeDrag->json('data.0.effective_slot.start_time'))->toBe('07:00');

    // Admin drags the course back to B3.007 (10:20-12:00) via Penjadwalan sync
    $mk->segments()->delete();
    $mk->segments()->create([
        'segmen_ke' => 1,
        'hari' => 'SENIN',
        'ruangan_id' => $ruanganB3007->id,
        'pos_awal' => 5,
        'panjang' => 2,
        'include_break' => false,
    ]);
    $bridge->syncFromPenjadwalan($admin);

    // User-side effective schedule now reflects B3.007 10:20-12:00 immediately
    $afterDrag = $this->actingAs($pj)->getJson('/api/v1/pj/my-schedules')->assertOk();
    expect($afterDrag->json('data.0.effective_slot.room.short_code'))->toBe('B3.007');
    expect($afterDrag->json('data.0.effective_slot.start_time'))->toBe('10:20');
    expect($afterDrag->json('data.0.effective_slot.end_time'))->toBe('12:00');

    // Historical approved ScheduleChange record is preserved with effective_until closed
    $change->refresh();
    expect($change->status)->toBe(ScheduleChange::STATUS_APPROVED);
    expect($change->effective_until?->toDateString())->toBe(now('Asia/Jakarta')->subDay()->toDateString());
});
