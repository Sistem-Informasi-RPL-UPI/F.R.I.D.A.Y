<?php

use App\Modules\MataKuliah\Services\CourseNormalizer;

it('normalizes lecturer codes by trimming and uppercasing', function (): void {
    expect(CourseNormalizer::normalizeKodeDosen(' dsn01 '))->toBe('DSN01')
        ->and(CourseNormalizer::normalizeKodeDosen('Dsn-204'))->toBe('DSN-204');
});

it('normalizes decimal strings without altering non-zero fractions', function (): void {
    expect(CourseNormalizer::normalizeDecimal('7.0'))->toBe('7')
        ->and(CourseNormalizer::normalizeDecimal('3.00'))->toBe('3')
        ->and(CourseNormalizer::normalizeDecimal('3.5'))->toBe('3.5')
        ->and(CourseNormalizer::normalizeDecimal('   '))->toBe('');
});

it('normalizes SKS values with zero fallback and 0..6 clamping', function (): void {
    expect(CourseNormalizer::normalizeSks('[Data Belum Tersedia]'))->toBe(0)
        ->and(CourseNormalizer::normalizeSks(''))->toBe(0)
        ->and(CourseNormalizer::normalizeSks(null))->toBe(0)
        ->and(CourseNormalizer::normalizeSks('3'))->toBe(3)
        ->and(CourseNormalizer::normalizeSks('8'))->toBe(6)
        ->and(CourseNormalizer::normalizeSks('-2'))->toBe(0);
});

it('normalizes study program aliases consistently', function (): void {
    expect(CourseNormalizer::normalizeProdi('tekkom'))->toBe('Teknik Komputer')
        ->and(CourseNormalizer::normalizeProdi('Rekayasa Perangkat Lunak'))->toBe('RPL')
        ->and(CourseNormalizer::normalizeProdi('PMM'))->toBe('PMM')
        ->and(CourseNormalizer::normalizeProdi(''))->toBe('RPL');
});

it('normalizes room requirement categories', function (): void {
    expect(CourseNormalizer::normalizeKebutuhanRuang('Daring'))->toBe('Online')
        ->and(CourseNormalizer::normalizeKebutuhanRuang('Lab Komputer'))->toBe('Laboratorium Praktikum')
        ->and(CourseNormalizer::normalizeKebutuhanRuang('Kelas'))->toBe('Ruang Kelas Biasa');
});

it('splits combined class strings into normalized tokens', function (): void {
    expect(CourseNormalizer::splitCombinedClasses('3A & B'))->toBe(['3A', '3B'])
        ->and(CourseNormalizer::splitCombinedClasses('3A, 3B'))->toBe(['3A', '3B'])
        ->and(CourseNormalizer::splitCombinedClasses('1A + 1B'))->toBe(['1A', '1B'])
        ->and(CourseNormalizer::splitCombinedClasses('A dan B'))->toBe(['A', 'B'])
        ->and(CourseNormalizer::splitCombinedClasses(''))->toBe(['A']);
});

it('compacts lecturer names for case and whitespace insensitive matching', function (): void {
    expect(CourseNormalizer::compactText('  Dr. Budi   Santoso '))->toBe('dr.budisantoso');
});
