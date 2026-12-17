<?php

namespace App\Modules\Loans\Http\Requests;

use App\Modules\Loans\Services\RoomLoanDocumentService;
use Illuminate\Foundation\Http\FormRequest;

class UploadFinalRoomLoanDocumentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'final_file' => [
                'required_without:final_files',
                ...RoomLoanDocumentService::finalDocumentFileRulesOnly(),
            ],
            'final_files' => ['required_without:final_file', 'array', 'min:1', 'max:10'],
            'final_files.*' => RoomLoanDocumentService::finalDocumentFileRulesOnly(),
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'final_file.min' => 'Ukuran file dokumen final minimal 150 KB.',
            'final_file.max' => 'Ukuran file dokumen final maksimal 1 MB.',
            'final_file.mimes' => 'Format file dokumen final harus PDF (.pdf).',
            'final_file.mimetypes' => 'Tipe file dokumen final harus PDF (application/pdf).',
            'final_files.*.min' => 'Ukuran setiap file dokumen final minimal 150 KB.',
            'final_files.*.max' => 'Ukuran setiap file dokumen final maksimal 1 MB.',
            'final_files.*.mimes' => 'Format setiap file dokumen final harus PDF (.pdf).',
            'final_files.*.mimetypes' => 'Tipe setiap file dokumen final harus PDF (application/pdf).',
        ];
    }
}
