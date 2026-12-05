<?php

use App\Modules\Penjadwalan\Models\PengaturanWaktu;
use App\Modules\Penjadwalan\Services\TimeSlotCalculator;

function makeDefaultTimeSettings(): PengaturanWaktu
{
    return new PengaturanWaktu([
        'durasi_sks' => 50,
        'mulai_pagi' => '07:00',
        'istirahat' => 60,
        'istirahat_mulai' => '12:00',
        'istirahat_selesai' => '13:00',
        'mulai_pagi_jumat' => '07:00',
        'istirahat_mulai_jumat' => '11:10',
        'mulai_siang_jumat' => '13:00',
    ]);
}

it('returns total Pos per day distinguishing Friday from regular days', function (): void {
    expect(TimeSlotCalculator::getTotalPosForDay('SENIN'))->toBe(12)
        ->and(TimeSlotCalculator::getTotalPosForDay('jumat'))->toBe(11);
});

it('converts between HH:MM strings and total minutes', function (): void {
    expect(TimeSlotCalculator::timeToMinutes('07:00'))->toBe(420)
        ->and(TimeSlotCalculator::timeToMinutes('07.50'))->toBe(470)
        ->and(TimeSlotCalculator::minutesToTime(420))->toBe('07:00')
        ->and(TimeSlotCalculator::minutesToTime(720))->toBe('12:00');
});

it('computes morning max Pos and builds day slots including break rows', function (): void {
    $settings = makeDefaultTimeSettings();

    expect(TimeSlotCalculator::getMorningMaxPos('SENIN', $settings))->toBe(6)
        ->and(TimeSlotCalculator::getMorningMaxPos('JUMAT', $settings))->toBe(5);

    $mondaySlots = TimeSlotCalculator::buildDaySlots('SENIN', $settings);
    $fridaySlots = TimeSlotCalculator::buildDaySlots('JUMAT', $settings);

    expect($mondaySlots)->toHaveCount(13)
        ->and($mondaySlots[6]['isBreak'])->toBeTrue()
        ->and($mondaySlots[6]['label'])->toBe('12:00 - 13:00')
        ->and($fridaySlots)->toHaveCount(12)
        ->and($fridaySlots[5]['isBreak'])->toBeTrue()
        ->and($fridaySlots[5]['label'])->toBe('11:10 - 13:00');
});

it('validates segment visual span across break boundary and resolves time ranges', function (): void {
    $settings = makeDefaultTimeSettings();

    $blockedSpan = TimeSlotCalculator::getSegmentVisualSpan('SENIN', 4, 5, false, $settings);
    $allowedBreakSpan = TimeSlotCalculator::getSegmentVisualSpan('SENIN', 4, 5, true, $settings);
    $morningRange = TimeSlotCalculator::getSegmentTimeRange('SENIN', 1, 2, $settings);

    expect($blockedSpan['valid'])->toBeFalse()
        ->and($allowedBreakSpan['valid'])->toBeTrue()
        ->and($morningRange)->toBe([
            'startTime' => '07:00',
            'endTime' => '08:40',
            'label' => '07:00 - 08:40',
        ]);
});
