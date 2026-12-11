<?php

namespace App\Modules\Loans\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Loans\Models\RoomLoanDocument;
use App\Modules\Loans\Services\RoomLoanDocumentService;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class RoomLoanDocumentController extends Controller
{
    public function __construct(
        private readonly RoomLoanDocumentService $documentService,
    ) {}

    public function download(Request $request, RoomLoanDocument $document): StreamedResponse
    {
        return $this->documentService->streamDownload(
            user: $request->user(),
            document: $document,
            inline: $request->boolean('inline'),
        );
    }
}
