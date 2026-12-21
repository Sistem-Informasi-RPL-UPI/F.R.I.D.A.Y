import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SettingWaktuPage } from './pages/SettingWaktuPage';

vi.mock('../../shared/jadwal', async () => {
  const actual = await vi.importActual<typeof import('../../shared/jadwal')>(
    '../../shared/jadwal',
  );
  return {
    ...actual,
    useJadwalTime: () => ({
      pengaturanWaktu: {
        durasiSks: 50,
        mulaiPagi: '07:00',
        istirahatMulai: '12:00',
        istirahatSelesai: '13:00',
        mulaiPagiJumat: '07:00',
        istirahatMulaiJumat: '11:30',
        mulaiSiangJumat: '13:00',
      },
      updatePengaturanWaktu: vi.fn(),
    }),
  };
});

describe('SettingWaktuPage — Automated Input Domain Testing (BVA)', () => {
  it('shows inline validation error onBlur for durasiSks below minimum boundary (14)', () => {
    render(<SettingWaktuPage />);
    const input = screen.getByLabelText(/Lama Waktu Tiap SKS/i);

    fireEvent.change(input, { target: { value: '14' } });
    fireEvent.blur(input);

    expect(
      screen.getByText('Durasi SKS harus berupa angka bulat 15–120 menit.'),
    ).toBeTruthy();
  });

  it('shows inline validation error onBlur for durasiSks above maximum boundary (121)', () => {
    render(<SettingWaktuPage />);
    const input = screen.getByLabelText(/Lama Waktu Tiap SKS/i);

    fireEvent.change(input, { target: { value: '121' } });
    fireEvent.blur(input);

    expect(
      screen.getByText('Durasi SKS harus berupa angka bulat 15–120 menit.'),
    ).toBeTruthy();
  });

  it.each([15, 50, 120])(
    'accepts valid boundary/nominal durasiSks (%i minutes) without error',
    (validMinutes) => {
      render(<SettingWaktuPage />);
      const input = screen.getByLabelText(/Lama Waktu Tiap SKS/i);

      fireEvent.change(input, { target: { value: String(validMinutes) } });
      fireEvent.blur(input);

      expect(
        screen.queryByText('Durasi SKS harus berupa angka bulat 15–120 menit.'),
      ).toBeNull();
    },
  );
});
