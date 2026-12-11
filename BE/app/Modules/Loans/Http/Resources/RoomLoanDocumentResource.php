<?php

namespace App\Modules\Loans\Http\Resources;

use App\Modules\Loans\Enums\RoomLoanDocumentType;
use App\Modules\Loans\Models\RoomLoanDocument;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Route;

/** @mixin RoomLoanDocument */
class RoomLoanDocumentResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $typeEnum = RoomLoanDocumentType::tryFrom((string) $this->document_type);
        $uploader = $this->relationLoaded('uploader') ? $this->uploader : null;

        return [
            'id' => $this->id,
            'room_loan_id' => $this->room_loan_id,
            'document_type' => $this->document_type,
            'document_type_label' => $typeEnum?->label() ?? (string) $this->document_type,
            'version' => $this->version,
            'is_current' => $this->is_current,
            'original_filename' => $this->original_filename,
            'mime_type' => $this->mime_type,
            'size_bytes' => $this->size_bytes,
            'download_url' => Route::has('v1.room-loan-documents.download')
                ? route('v1.room-loan-documents.download', ['document' => $this->id], false)
                : "/api/v1/room-loan-documents/{$this->id}/download",
            'uploaded_by' => $uploader ? [
                'id' => $uploader->id,
                'name' => $uploader->name,
            ] : null,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
