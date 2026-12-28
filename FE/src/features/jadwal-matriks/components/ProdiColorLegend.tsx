export interface ProdiLegendEntry {
  key: 'TEKKOM' | 'RPL' | 'PMM' | 'PGPAUD' | 'PGSD' | 'MKDU';
  label: string;
  colorName: string;
  bgVar: string;
  borderVar: string;
  textVar: string;
}

export const PRODI_COLOR_LEGEND: readonly ProdiLegendEntry[] = [
  {
    key: 'TEKKOM',
    label: 'TEKKOM',
    colorName: 'Oren',
    bgVar: 'var(--color-prodi-tekkom-soft)',
    borderVar: 'var(--color-prodi-tekkom-border)',
    textVar: 'var(--color-prodi-tekkom)',
  },
  {
    key: 'RPL',
    label: 'RPL',
    colorName: 'Biru',
    bgVar: 'var(--color-prodi-rpl-soft)',
    borderVar: 'var(--color-prodi-rpl-border)',
    textVar: 'var(--color-prodi-rpl)',
  },
  {
    key: 'PMM',
    label: 'PMM',
    colorName: 'Pink',
    bgVar: 'var(--color-prodi-pmm-soft)',
    borderVar: 'var(--color-prodi-pmm-border)',
    textVar: 'var(--color-prodi-pmm)',
  },
  {
    key: 'PGPAUD',
    label: 'PGPAUD',
    colorName: 'Kuning',
    bgVar: 'var(--color-prodi-pgpaud-soft)',
    borderVar: 'var(--color-prodi-pgpaud-border)',
    textVar: 'var(--color-prodi-pgpaud)',
  },
  {
    key: 'PGSD',
    label: 'PGSD',
    colorName: 'Hijau',
    bgVar: 'var(--color-prodi-pgsd-soft)',
    borderVar: 'var(--color-prodi-pgsd-border)',
    textVar: 'var(--color-prodi-pgsd)',
  },
  {
    key: 'MKDU',
    label: 'MKDU',
    colorName: 'Indigo',
    bgVar: 'var(--color-prodi-mkdu-soft)',
    borderVar: 'var(--color-prodi-mkdu-border)',
    textVar: 'var(--color-prodi-mkdu)',
  },
] as const;

export const PRODI_LEGEND_BY_KEY = new Map<string, ProdiLegendEntry>(
  PRODI_COLOR_LEGEND.map((item) => [item.key, item]),
);
