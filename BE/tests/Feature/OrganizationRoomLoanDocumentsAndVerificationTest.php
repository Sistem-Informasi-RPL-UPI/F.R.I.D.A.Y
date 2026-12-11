<?php

use App\Models\User;
use App\Modules\Facilities\Models\Building;
use App\Modules\Facilities\Models\Room;
use App\Modules\Loans\Enums\RoomLoanDocumentType;
use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Models\RoomLoan;
use App\Modules\Loans\Models\RoomLoanDocument;
use App\Modules\ScheduleChanges\Models\SystemSetting;
use App\Modules\ScheduleChanges\Services\BusinessDayCalculator;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

uses(DatabaseTransactions::class);

afterEach(function (): void {
    Carbon::setTestNow();
});

function makeDocPdf(string $name = 'dokumen.pdf', int $extraBytes = 0): UploadedFile
{
    $padding = $extraBytes > 0 ? str_repeat('A', $extraBytes) : '';

    return UploadedFile::fake()->createWithContent(
        $name,
        "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n{$padding}\ntrailer\n<<>>\n%%EOF",
    );
}

function makeMinimalPng(string $name = 'scan.png'): UploadedFile
{
    $pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    return UploadedFile::fake()->createWithContent($name, (string) base64_decode($pngBase64));
}

function makeMinimalJpg(string $name = 'scan.jpg'): UploadedFile
{
    if (function_exists('imagecreatetruecolor')) {
        return UploadedFile::fake()->image($name, 20, 20);
    }

    // Valid minimal 1x1 JPEG bytes fallback if GD is absent
    $jpgBase64 = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

    return UploadedFile::fake()->createWithContent($name, (string) base64_decode($jpgBase64));
}

/**
 * @return array{admin: User, orgA: User, orgB: User, pj: User, room: Room}
 */
function createVerificationFixture(): array
{
    Storage::fake('local');
    Carbon::setTestNow(Carbon::parse('2026-11-30 09:00:00'));

    $admin = User::factory()->admin()->create(['is_active' => true]);
    $orgA = User::factory()->organisasi()->create(['name' => 'HIMARPL', 'is_active' => true]);
    $orgB = User::factory()->organisasi()->create(['name' => 'UKM Musik', 'is_active' => true]);
    $pj = User::factory()->pjMataKuliah()->create(['is_active' => true]);

    $building = Building::query()->create(['code' => 'GD-DOC', 'name' => 'Gedung Dokumen']);
    $room = Room::query()->create([
        'building_id' => $building->id,
        'code' => 'B.03.005-DOC',
        'short_code' => 'B3.005',
        'name' => 'Aula Mini',
        'floor' => 3,
        'capacity' => 80,
        'room_type' => 'kelas',
        'is_bookable' => true,
    ]);

    return compact('admin', 'orgA', 'orgB', 'pj', 'room');
}

it('validates real file MIME content and 10 MB size limit while keeping storage private', function (): void {
    $fx = createVerificationFixture();
    $date = '2026-12-14';

    // Spoofed PDF (plain text renamed to .pdf) must be rejected by MIME content check
    $this->actingAs($fx['orgA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Upload File Palsu',
            'pic_name' => 'Nadia',
            'pic_phone' => '081234560000',
            'booking_date' => $date,
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 25,
            'spm_file' => UploadedFile::fake()->createWithContent('palsu.pdf', 'ini cuma teks biasa bukan pdf'),
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['spm_file']);

    // File > 10 MB (10,240 KB) must be rejected
    $this->actingAs($fx['orgA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Upload Terlalu Besar',
            'pic_name' => 'Nadia',
            'pic_phone' => '081234560000',
            'booking_date' => $date,
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 25,
            'spm_file' => makeDocPdf('besar.pdf', 10245 * 1024),
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['spm_file']);

    // Valid JPG & PNG are accepted, stored on private 'local' disk, and internal paths are never exposed
    $jpgResponse = $this->actingAs($fx['orgA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Rapat Scan JPG',
            'pic_name' => 'Nadia',
            'pic_phone' => '081234560000',
            'booking_date' => $date,
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 25,
            'spm_file' => makeMinimalJpg('spm.jpg'),
        ])
        ->assertCreated();

    $pngResponse = $this->actingAs($fx['orgB'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Rapat Scan PNG',
            'pic_name' => 'Bima',
            'pic_phone' => '081234560001',
            'booking_date' => '2026-12-15',
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 25,
            'spm_file' => makeMinimalPng('spm.png'),
        ])
        ->assertCreated();

    $docPayload = $jpgResponse->json('data.documents.0');
    expect($docPayload)->not->toHaveKey('storage_path');
    expect($docPayload)->not->toHaveKey('disk');
    expect($docPayload['document_type'])->toBe('spm');
    expect($docPayload['mime_type'])->toBe('image/jpeg');

    $pngPayload = $pngResponse->json('data.documents.0');
    expect($pngPayload['mime_type'])->toBe('image/png');

    $storedDoc = RoomLoanDocument::query()->findOrFail($docPayload['id']);
    Storage::disk('local')->assertExists($storedDoc->storage_path);
});

it('hides surat pengantar before admin upload and enforces document authorization', function (): void {
    $fx = createVerificationFixture();
    $date = '2026-12-16';

    $created = $this->actingAs($fx['orgA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Diskusi Publik',
            'pic_name' => 'Nadia',
            'pic_phone' => '081234560000',
            'booking_date' => $date,
            'start_time' => '09:00',
            'end_time' => '12:00',
            'attendee_count' => 40,
            'spm_file' => makeDocPdf('spm-diskusi.pdf'),
        ])
        ->assertCreated();

    $loanId = $created->json('data.id');
    $spmDocId = $created->json('data.documents.0.id');

    expect($created->json('data.has_surat_pengantar'))->toBeFalse();
    expect($created->json('data.approval_code'))->toBeNull();

    // Admin cannot approve initial verification without uploading surat_pengantar_file
    $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loanId}/verify-initial", [
            'decision' => 'approve',
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['surat_pengantar_file']);

    // Even if a premature surat_pengantar row exists while pending_verification, org owner cannot view or download it
    $prematureSp = RoomLoanDocument::query()->create([
        'room_loan_id' => $loanId,
        'document_type' => RoomLoanDocumentType::SuratPengantar->value,
        'version' => 1,
        'is_current' => true,
        'disk' => 'local',
        'storage_path' => "room-loans/{$loanId}/surat_pengantar/premature.pdf",
        'original_filename' => 'premature.pdf',
        'mime_type' => 'application/pdf',
        'size_bytes' => 50,
        'uploaded_by' => $fx['admin']->id,
    ]);
    Storage::disk('local')->put($prematureSp->storage_path, '%PDF-1.4');

    $this->actingAs($fx['orgA'])
        ->getJson("/api/v1/organisasi/room-loans/{$loanId}")
        ->assertOk()
        ->assertJsonPath('data.has_surat_pengantar', false);

    $this->actingAs($fx['orgA'])
        ->get("/api/v1/room-loan-documents/{$prematureSp->id}/download")
        ->assertStatus(403)
        ->assertJsonPath('code', 'document_not_available');

    // Admin approves initial stage & uploads Surat Pengantar
    $approvedInitial = $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loanId}/verify-initial", [
            'decision' => 'approve',
            'surat_pengantar_file' => makeDocPdf('surat-pengantar.pdf'),
        ])
        ->assertOk();

    $approvedInitial
        ->assertJsonPath('data.status', RoomLoanStatus::AwaitingSik->value)
        ->assertJsonPath('data.has_surat_pengantar', true)
        ->assertJsonPath('data.approval_code', null)
        ->assertJsonPath('data.is_approval_valid', false);

    $loanModel = RoomLoan::query()->findOrFail($loanId);
    $expectedSikDeadline = app(BusinessDayCalculator::class)
        ->addBusinessDays(now(), SystemSetting::getOrgSikDeadlineBusinessDays());
    expect($loanModel->sik_deadline_at?->toIso8601String())->toBe($expectedSikDeadline->toIso8601String());

    $spDoc = collect($approvedInitial->json('data.documents'))
        ->firstWhere('document_type', RoomLoanDocumentType::SuratPengantar->value);
    expect($spDoc)->not->toBeNull();

    // Owner and Admin can download both SPM and Surat Pengantar; other org & PJ receive 403
    $this->actingAs($fx['orgA'])
        ->get("/api/v1/room-loan-documents/{$spDoc['id']}/download")
        ->assertOk()
        ->assertHeader('X-Content-Type-Options', 'nosniff');

    $this->actingAs($fx['admin'])
        ->get("/api/v1/room-loan-documents/{$spDoc['id']}/download?inline=1")
        ->assertOk();

    $this->actingAs($fx['orgB'])
        ->get("/api/v1/room-loan-documents/{$spDoc['id']}/download")
        ->assertStatus(403)
        ->assertJsonPath('code', 'forbidden');

    $this->actingAs($fx['pj'])
        ->get("/api/v1/room-loan-documents/{$spmDocId}/download")
        ->assertStatus(403)
        ->assertJsonPath('code', 'forbidden');
});

it('handles needs_revision (holding slot + versioning) vs rejected (releasing slot) cleanly', function (): void {
    $fx = createVerificationFixture();
    $date = '2026-12-17';

    // Loan 1: Revision flow
    $loanRev = $this->actingAs($fx['orgA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Seminar Revisi',
            'pic_name' => 'Nadia',
            'pic_phone' => '081234560000',
            'booking_date' => $date,
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 30,
            'spm_file' => makeDocPdf('spm-v1.pdf'),
        ])
        ->assertCreated();

    $loanRevId = $loanRev->json('data.id');

    // Revision requires revision_note
    $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loanRevId}/verify-initial", [
            'decision' => 'needs_revision',
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['revision_note']);

    // Admin requests revision -> status becomes needs_revision, slot remains held, revision deadline = 3 business days
    $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loanRevId}/verify-initial", [
            'decision' => 'needs_revision',
            'revision_note' => 'Tanda tangan ketua himpunan belum ada pada SPM.',
        ])
        ->assertOk()
        ->assertJsonPath('data.status', RoomLoanStatus::NeedsRevision->value)
        ->assertJsonPath('data.revision_stage', RoomLoan::REVISION_STAGE_INITIAL)
        ->assertJsonPath('data.revision_note', 'Tanda tangan ketua himpunan belum ada pada SPM.')
        ->assertJsonPath('data.is_holding_slot', true);

    // Other org still blocked from booking that slot
    $this->actingAs($fx['orgB'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Bentrok Saat Revisi',
            'pic_name' => 'Bima',
            'pic_phone' => '081234560001',
            'booking_date' => $date,
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 20,
            'spm_file' => makeDocPdf(),
        ])
        ->assertStatus(409)
        ->assertJsonPath('code', 'slot_already_taken');

    // Organization B cannot revise Organization A's loan
    $this->actingAs($fx['orgB'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanRevId}/revise", [
            'spm_file' => makeDocPdf('spm-hack.pdf'),
        ])
        ->assertStatus(403)
        ->assertJsonPath('code', 'forbidden');

    // Organization A uploads revised SPM + updated metadata -> document version becomes 2, status back to pending_verification
    $revised = $this->actingAs($fx['orgA'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanRevId}/revise", [
            'event_name' => 'Seminar Revisi (Final)',
            'spm_file' => makeDocPdf('spm-v2.pdf'),
        ])
        ->assertOk();

    $revised
        ->assertJsonPath('data.status', RoomLoanStatus::PendingVerification->value)
        ->assertJsonPath('data.revision_stage', null)
        ->assertJsonPath('data.revision_note', null)
        ->assertJsonPath('data.documents.0.version', 2)
        ->assertJsonPath('data.documents.0.is_current', true);

    expect(RoomLoanDocument::query()->where('room_loan_id', $loanRevId)->where('document_type', 'spm')->count())->toBe(2);
    expect(RoomLoanDocument::query()->where('room_loan_id', $loanRevId)->where('document_type', 'spm')->where('is_current', true)->count())->toBe(1);

    // Rejection requires rejection_reason and immediately releases the slot
    $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loanRevId}/verify-initial", [
            'decision' => 'reject',
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['rejection_reason']);

    $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loanRevId}/verify-initial", [
            'decision' => 'reject',
            'rejection_reason' => 'Kegiatan komersial pihak eksternal tidak diperbolehkan.',
        ])
        ->assertOk()
        ->assertJsonPath('data.status', RoomLoanStatus::Rejected->value)
        ->assertJsonPath('data.is_holding_slot', false)
        ->assertJsonPath('data.rejection_reason', 'Kegiatan komersial pihak eksternal tidak diperbolehkan.');

    // Released slot can now be booked by Organization B
    $this->actingAs($fx['orgB'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Acara Pengganti Setelah Ditolak',
            'pic_name' => 'Bima',
            'pic_phone' => '081234560001',
            'booking_date' => $date,
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 20,
            'spm_file' => makeDocPdf(),
        ])
        ->assertCreated();
});

it('completes end-to-end SIK submission, SIK revision, unique approval_code issuance, and final archive upload', function (): void {
    $fx = createVerificationFixture();

    $submitLoan = function (string $date, User $org, string $eventName) use ($fx): int {
        return (int) $this->actingAs($org)
            ->postJson('/api/v1/organisasi/room-loans', [
                'room_id' => $fx['room']->id,
                'event_name' => $eventName,
                'pic_name' => 'Ketua Pelaksana',
                'pic_phone' => '081234560099',
                'booking_date' => $date,
                'start_time' => '13:00',
                'end_time' => '16:00',
                'attendee_count' => 45,
                'spm_file' => makeDocPdf('spm.pdf'),
            ])
            ->assertCreated()
            ->json('data.id');
    };

    $loan1Id = $submitLoan('2026-12-18', $fx['orgA'], 'Workshop Nasional');
    $loan2Id = $submitLoan('2026-12-19', $fx['orgB'], 'Pentas Seni');

    // Verify initial for both
    $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loan1Id}/verify-initial", [
            'decision' => 'approve',
            'surat_pengantar_file' => makeDocPdf('sp-1.pdf'),
        ])
        ->assertOk();

    $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loan2Id}/verify-initial", [
            'decision' => 'approve',
            'surat_pengantar_file' => makeDocPdf('sp-2.pdf'),
        ])
        ->assertOk();

    // OrgA uploads SIK + supporting files
    $sikSubmitted = $this->actingAs($fx['orgA'])
        ->postJson("/api/v1/organisasi/room-loans/{$loan1Id}/sik", [
            'sik_file' => makeDocPdf('sik-v1.pdf'),
            'supporting_files' => [makeMinimalPng('rundown.png')],
        ])
        ->assertOk();

    $sikSubmitted
        ->assertJsonPath('data.status', RoomLoanStatus::VerifyingSik->value)
        ->assertJsonPath('data.approval_code', null);

    // Admin requests SIK revision
    $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loan1Id}/verify-sik", [
            'decision' => 'needs_revision',
            'revision_note' => 'Cap stempel bagian akademik pada SIK kurang jelas.',
        ])
        ->assertOk()
        ->assertJsonPath('data.status', RoomLoanStatus::NeedsRevision->value)
        ->assertJsonPath('data.revision_stage', RoomLoan::REVISION_STAGE_SIK)
        ->assertJsonPath('data.is_holding_slot', true);

    // OrgA revises SIK scan via /revise -> returns to verifying_sik
    $this->actingAs($fx['orgA'])
        ->postJson("/api/v1/organisasi/room-loans/{$loan1Id}/revise", [
            'sik_file' => makeDocPdf('sik-v2.pdf'),
        ])
        ->assertOk()
        ->assertJsonPath('data.status', RoomLoanStatus::VerifyingSik->value)
        ->assertJsonPath('data.approval_code', null);

    // Admin approves SIK for loan 1 (with final archive file) -> issues approval_code
    $approved1 = $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loan1Id}/verify-sik", [
            'decision' => 'approve',
            'final_file' => makeDocPdf('final-arsip-1.pdf'),
        ])
        ->assertOk();

    $code1 = $approved1->json('data.approval_code');
    expect($code1)->toBeString()->toStartWith('ORG/RNG/2026/');
    $approved1
        ->assertJsonPath('data.status', RoomLoanStatus::Approved->value)
        ->assertJsonPath('data.is_approval_valid', true);

    // Loan 2 uploads SIK and gets approved too -> gets a distinct approval_code
    $this->actingAs($fx['orgB'])
        ->postJson("/api/v1/organisasi/room-loans/{$loan2Id}/sik", [
            'sik_file' => makeDocPdf('sik-2.pdf'),
        ])
        ->assertOk();

    $approved2 = $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loan2Id}/verify-sik", [
            'decision' => 'approve',
        ])
        ->assertOk();

    $code2 = $approved2->json('data.approval_code');
    expect($code2)->toBeString()->not->toBe($code1);

    // Admin uploads an updated final document after approval
    $finalUploaded = $this->actingAs($fx['admin'])
        ->postJson("/api/v1/admin/room-loans/{$loan2Id}/documents/final", [
            'final_file' => makeDocPdf('final-arsip-2.pdf'),
        ])
        ->assertOk();

    $finalDoc = collect($finalUploaded->json('data.documents'))
        ->firstWhere('document_type', RoomLoanDocumentType::FinalArchive->value);
    expect($finalDoc)->not->toBeNull();

    // OrgB can download its final doc; OrgA cannot download OrgB's final doc
    $this->actingAs($fx['orgB'])
        ->get("/api/v1/room-loan-documents/{$finalDoc['id']}/download")
        ->assertOk();

    $this->actingAs($fx['orgA'])
        ->get("/api/v1/room-loan-documents/{$finalDoc['id']}/download")
        ->assertStatus(403);

    // Admin queue prioritizes active verification items
    $this->actingAs($fx['admin'])
        ->getJson('/api/v1/admin/room-loans?search=Workshop')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.approval_code', $code1);
});
