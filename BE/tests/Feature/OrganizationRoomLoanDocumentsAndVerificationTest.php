<?php

use App\Models\User;
use App\Modules\Facilities\Models\Building;
use App\Modules\Facilities\Models\Item;
use App\Modules\Facilities\Models\Room;
use App\Modules\Loans\Enums\RoomLoanDocumentType;
use App\Modules\Loans\Enums\RoomLoanStatus;
use App\Modules\Loans\Models\RoomLoan;
use App\Modules\Loans\Models\RoomLoanDocument;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

uses(DatabaseTransactions::class);

afterEach(function (): void {
    Carbon::setTestNow();
});

function makeDocPdf(string $name = 'dokumen-final.pdf', int $extraBytes = 160 * 1024): UploadedFile
{
    $padding = $extraBytes > 0 ? str_repeat('A', $extraBytes) : '';

    return UploadedFile::fake()->createWithContent(
        $name,
        "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n{$padding}\ntrailer\n<<>>\n%%EOF",
    );
}

function makeMinimalPng(string $name = 'scan-final.png'): UploadedFile
{
    $pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    return UploadedFile::fake()->createWithContent($name, (string) base64_decode($pngBase64));
}

function makeMinimalJpg(string $name = 'scan-final.jpg'): UploadedFile
{
    if (function_exists('imagecreatetruecolor')) {
        return UploadedFile::fake()->image($name, 20, 20);
    }

    $jpgBase64 = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

    return UploadedFile::fake()->createWithContent($name, (string) base64_decode($jpgBase64));
}

/**
 * @return array{admin: User, akademik: User, sarpras: User, orgA: User, orgB: User, pj: User, room: Room, item: Item}
 */
function createVerificationFixture(): array
{
    Storage::fake('local');
    Carbon::setTestNow(Carbon::parse('2026-11-30 09:00:00'));

    $admin = User::factory()->admin()->create(['is_active' => true]);
    $akademik = User::factory()->akademik()->create(['name' => 'Petugas Akademik', 'is_active' => true]);
    $sarpras = User::factory()->sarpras()->create(['name' => 'Petugas Sarpras', 'is_active' => true]);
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

    $item = Item::query()->create([
        'code' => 'SND-DOC-01',
        'name' => 'Sound System Portable',
        'category' => 'Audio',
        'total_stock' => 3,
        'available_stock' => 3,
        'is_active' => true,
    ]);

    return compact('admin', 'akademik', 'sarpras', 'orgA', 'orgB', 'pj', 'room', 'item');
}

it('validates real file MIME content and 10 MB size limit on final document upload while keeping storage private', function (): void {
    $fx = createVerificationFixture();
    $date = '2026-12-14';

    $loanId = $this->actingAs($fx['orgA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Rapat Scan Final',
            'pic_name' => 'Nadia',
            'pic_phone' => '081234560000',
            'booking_date' => $date,
            'start_time' => '09:00',
            'end_time' => '11:00',
            'attendee_count' => 25,
        ])
        ->assertCreated()
        ->json('data.id');

    // Spoofed PDF rejected
    $this->actingAs($fx['orgA'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanId}/final-document", [
            'final_file' => UploadedFile::fake()->createWithContent('palsu.pdf', 'ini cuma teks biasa'),
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['final_file']);

    // File < 150 KB rejected
    $this->actingAs($fx['orgA'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanId}/final-document", [
            'final_file' => makeDocPdf('kecil.pdf', 10 * 1024),
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['final_file']);

    // File > 1 MB rejected
    $this->actingAs($fx['orgA'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanId}/final-document", [
            'final_file' => makeDocPdf('besar.pdf', 1100 * 1024),
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['final_file']);

    // Non-PDF (JPG) rejected for final document
    $this->actingAs($fx['orgA'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanId}/final-document", [
            'final_file' => makeMinimalJpg('final-ttd.jpg'),
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['final_file']);

    // Valid PDF upload (150 KB - 1 MB) accepted and stored privately
    $uploadResponse = $this->actingAs($fx['orgA'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanId}/final-document", [
            'final_file' => makeDocPdf('final-ttd.pdf'),
        ])
        ->assertOk()
        ->assertJsonPath('data.status', RoomLoanStatus::PendingArchiveVerification->value)
        ->assertJsonPath('data.documents.0.document_type', RoomLoanDocumentType::FinalArchive->value);

    $docId = $uploadResponse->json('data.documents.0.id');
    $doc = RoomLoanDocument::query()->findOrFail($docId);
    Storage::disk('local')->assertExists($doc->storage_path);
    expect(json_encode($uploadResponse->json('data')))->not->toContain($doc->storage_path);

    // Owner, akademik, sarpras, admin can download; other org & PJ get 403
    $this->actingAs($fx['orgA'])
        ->get("/api/v1/room-loan-documents/{$docId}/download")
        ->assertOk();

    $this->actingAs($fx['akademik'])
        ->get("/api/v1/room-loan-documents/{$docId}/download")
        ->assertOk();

    $this->actingAs($fx['sarpras'])
        ->get("/api/v1/room-loan-documents/{$docId}/download")
        ->assertOk();

    $this->actingAs($fx['orgB'])
        ->getJson("/api/v1/room-loan-documents/{$docId}/download")
        ->assertStatus(403);

    $this->actingAs($fx['pj'])
        ->getJson("/api/v1/room-loan-documents/{$docId}/download")
        ->assertStatus(403);
});

it('completes room-only workflow through akademik verification and supports revision versioning', function (): void {
    $fx = createVerificationFixture();
    $date = '2026-12-16';

    $loanId = $this->actingAs($fx['orgA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Musyawarah Kerja HIMARPL',
            'pic_name' => 'Nadia',
            'pic_phone' => '081234560000',
            'booking_date' => $date,
            'start_time' => '09:00',
            'end_time' => '13:00',
            'attendee_count' => 45,
        ])
        ->assertCreated()
        ->assertJsonPath('data.status', RoomLoanStatus::AwaitingFinalDocument->value)
        ->json('data.id');

    // Ormawa uploads final document v1
    $this->actingAs($fx['orgA'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanId}/final-document", [
            'final_file' => makeDocPdf('final-v1.pdf'),
        ])
        ->assertOk()
        ->assertJsonPath('data.status', RoomLoanStatus::PendingArchiveVerification->value)
        ->assertJsonPath('data.documents.0.version', 1);

    // Sarpras and Ormawa cannot verify archive (403), but Sarpras can read admin list
    $this->actingAs($fx['sarpras'])
        ->getJson('/api/v1/admin/room-loans')
        ->assertOk()
        ->assertJsonCount(1, 'data');

    $this->actingAs($fx['sarpras'])
        ->postJson("/api/v1/admin/room-loans/{$loanId}/verify-archive", [
            'decision' => 'approve',
        ])
        ->assertForbidden();

    $this->actingAs($fx['orgA'])
        ->postJson("/api/v1/admin/room-loans/{$loanId}/verify-archive", [
            'decision' => 'approve',
        ])
        ->assertForbidden();

    // Akademik requests revision without note -> 422
    $this->actingAs($fx['akademik'])
        ->postJson("/api/v1/admin/room-loans/{$loanId}/verify-archive", [
            'decision' => 'needs_revision',
        ])
        ->assertStatus(422);

    // Akademik requests revision with note -> needs_revision
    $this->actingAs($fx['akademik'])
        ->postJson("/api/v1/admin/room-loans/{$loanId}/verify-archive", [
            'decision' => 'needs_revision',
            'revision_note' => 'Cap Bagian Akademik belum terlihat jelas.',
        ])
        ->assertOk()
        ->assertJsonPath('data.status', RoomLoanStatus::NeedsRevision->value)
        ->assertJsonPath('data.revision_note', 'Cap Bagian Akademik belum terlihat jelas.');

    $this->actingAs($fx['orgA'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanId}/final-document", [
            'final_file' => makeMinimalPng('final-v2.png'),
        ])->assertUnprocessable()->assertJsonValidationErrors('final_file');

    // Ormawa re-uploads final document v2
    $this->actingAs($fx['orgA'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanId}/final-document", [
            'final_file' => makeDocPdf('final-v2.pdf'),
        ])
        ->assertOk()
        ->assertJsonPath('data.status', RoomLoanStatus::PendingArchiveVerification->value)
        ->assertJsonPath('data.documents.0.version', 2)
        ->assertJsonPath('data.revision_note', 'Cap Bagian Akademik belum terlihat jelas.');

    // Akademik approves -> directly completed & archived for room-only submission
    $approvedResponse = $this->actingAs($fx['akademik'])
        ->postJson("/api/v1/admin/room-loans/{$loanId}/verify-archive", [
            'decision' => 'approve',
        ])
        ->assertOk();

    $approvedResponse
        ->assertJsonPath('data.revision_note', null)
        ->assertJsonPath('data.status', RoomLoanStatus::Completed->value)
        ->assertJsonPath('data.archived_by.id', $fx['akademik']->id);

    $loan = RoomLoan::query()->findOrFail($loanId);
    expect($loan->archived_at)->not->toBeNull();

    // Admin archived_only filter returns archived submission
    $this->actingAs($fx['akademik'])
        ->getJson('/api/v1/admin/room-loans?archived_only=1')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $loanId);

    // Both v1 and v2 are recorded in document_versions
    $detail = $this->actingAs($fx['akademik'])
        ->getJson("/api/v1/admin/room-loans/{$loanId}")
        ->assertOk();

    expect($detail->json('data.document_versions'))->toHaveCount(2);
});

it('requires Ormawa item return checklist after archive approval before marking loan with items as completed', function (): void {
    $fx = createVerificationFixture();
    $date = '2026-12-18';

    $created = $this->actingAs($fx['orgA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Pentas Seni Dengan Barang',
            'pic_name' => 'Nadia',
            'pic_phone' => '081234560000',
            'booking_date' => $date,
            'start_time' => '10:00',
            'end_time' => '15:00',
            'attendee_count' => 60,
            'items' => [
                ['item_id' => $fx['item']->id, 'quantity' => 2],
            ],
        ])
        ->assertCreated();

    $loanId = $created->json('data.id');
    $itemLoanId = $created->json('data.items.0.id');

    $this->actingAs($fx['orgA'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanId}/final-document", [
            'final_file' => makeDocPdf('pentas-final.pdf'),
        ])
        ->assertOk();

    // Akademik verifies -> transitions to awaiting_item_return because items are not checked returned yet
    $this->actingAs($fx['akademik'])
        ->postJson("/api/v1/admin/room-loans/{$loanId}/verify-archive", [
            'decision' => 'approve',
        ])
        ->assertOk()
        ->assertJsonPath('data.status', RoomLoanStatus::AwaitingItemReturn->value)
        ->assertJsonPath('data.all_items_returned', false)
        ->assertJsonPath('data.archived_by.id', $fx['akademik']->id);

    // Another organization cannot check off items -> 403
    $this->actingAs($fx['orgB'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanId}/return-items", [
            'items' => [
                ['item_loan_id' => $itemLoanId, 'is_returned_checked' => true],
            ],
        ])
        ->assertForbidden();

    // Owner checks returned items -> transitions to completed & archived
    $this->actingAs($fx['orgA'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanId}/return-items", [
            'items' => [
                [
                    'item_loan_id' => $itemLoanId,
                    'is_returned_checked' => true,
                    'return_condition_note' => 'Lengkap dan kondisi baik',
                ],
            ],
        ])
        ->assertOk()
        ->assertJsonPath('data.status', RoomLoanStatus::Completed->value)
        ->assertJsonPath('data.all_items_returned', true)
        ->assertJsonPath('data.items.0.is_returned_checked', true)
        ->assertJsonPath('data.items.0.return_condition_note', 'Lengkap dan kondisi baik')
        ->assertJsonPath('data.items.0.returned_checked_by.id', $fx['orgA']->id);
});

it('keeps all files in a multi-file final document upload visible to both Ormawa and Admin', function (): void {
    $fx = createVerificationFixture();

    $loanId = $this->actingAs($fx['orgA'])
        ->postJson('/api/v1/organisasi/room-loans', [
            'room_id' => $fx['room']->id,
            'event_name' => 'Seminar Multi Dokumen',
            'pic_name' => 'Nadia',
            'pic_phone' => '081234560000',
            'booking_date' => '2026-12-20',
            'start_time' => '07:00',
            'end_time' => '15:00',
            'attendee_count' => 40,
        ])
        ->assertCreated()
        ->json('data.id');

    $uploadResponse = $this->actingAs($fx['orgA'])
        ->postJson("/api/v1/organisasi/room-loans/{$loanId}/final-document", [
            'final_files' => [
                makeDocPdf('surat-peminjaman.pdf'),
                makeDocPdf('cap-akademik.pdf'),
            ],
        ])
        ->assertOk();

    expect($uploadResponse->json('data.documents'))->toHaveCount(2);

    $adminList = $this->actingAs($fx['akademik'])
        ->getJson('/api/v1/admin/room-loans')
        ->assertOk();

    expect($adminList->json('data.0.documents'))->toHaveCount(2);
    expect(collect($adminList->json('data.0.documents'))->pluck('original_filename')->all())
        ->toEqualCanonicalizing(['surat-peminjaman.pdf', 'cap-akademik.pdf']);
});
