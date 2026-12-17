import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/client';
import * as apiClientModule from '../../shared/api/client';
import { authQueryKey, RoleGuard, type AuthUser } from '../auth';
import * as pjApi from './api/pjApi';
import { PjClaimForm } from './components/PjClaimForm';
import { PjMySchedulesPage } from './pages/PjMySchedulesPage';

function makeStudent(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: 10,
    name: 'Raden Mahasiswa',
    email: 'raden@upi.edu',
    role: 'student',
    nim_nip: '2301024',
    phone: '08123456789',
    is_active: true,
    email_verified_at: '2026-12-11T00:00:00.000Z',
    activated_at: '2026-12-11T00:00:00.000Z',
    profile_completed_at: '2026-12-11T00:05:00.000Z',
    active_pj_assignment: null,
    ...overrides,
  };
}

function renderWithClient(
  ui: React.ReactElement,
  initialEntries: string[] = ['/pj'],
  user?: AuthUser | null,
) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  if (user !== undefined) {
    client.setQueryData(authQueryKey, user);
  }
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('PJ Token Claim & Schedule Flow', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('validates token format, normalizes uppercase, surfaces 409/422 errors, and navigates on claim success', async () => {
    const claimSpy = vi
      .spyOn(pjApi, 'claimPjWithToken')
      .mockRejectedValueOnce(
        new ApiError(
          'Kelas ini sudah memiliki PJ.',
          409,
          'requirement_already_assigned',
        ),
      )
      .mockRejectedValueOnce(
        new ApiError(
          'Token mata kuliah tidak valid.',
          422,
          'invalid_course_token',
        ),
      )
      .mockResolvedValueOnce(undefined);

    renderWithClient(
      <Routes>
        <Route path="/pj" element={<PjClaimForm />} />
        <Route path="/pj/jadwal" element={<div>Jadwal PJ Tujuan</div>} />
      </Routes>,
      ['/pj'],
      makeStudent(),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Aktifkan PJ Kelas' }));
    expect(
      await screen.findByText('Token mata kuliah wajib diisi.'),
    ).toBeTruthy();

    const input = screen.getByLabelText(
      'Token Mata Kuliah',
    ) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aktifkan PJ Kelas' }));
    expect(
      await screen.findByText(
        'Token harus 8 karakter huruf kapital atau angka (tanpa I, O, 0, 1).',
      ),
    ).toBeTruthy();

    fireEvent.change(input, { target: { value: ' a7k9m2p4 ' } });
    expect(input.value).toBe('A7K9M2P4');
    expect(screen.getByText('8/8 karakter')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Aktifkan PJ Kelas' }));
    expect(
      await screen.findByText('Kelas ini sudah memiliki PJ.'),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Aktifkan PJ Kelas' }));
    expect(
      await screen.findByText('Token mata kuliah tidak valid.'),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Aktifkan PJ Kelas' }));
    await waitFor(() => {
      expect(claimSpy).toHaveBeenCalledTimes(3);
      expect(claimSpy).toHaveBeenLastCalledWith('A7K9M2P4');
    });
    expect(await screen.findByText('Jadwal PJ Tujuan')).toBeTruthy();
  });

  it('shows claim form before claiming, PJ Aktif when schedule is empty, and Hari/Jam/Ruangan when available', async () => {
    vi.spyOn(apiClientModule, 'shouldUseBackendApi').mockReturnValue(true);
    const scheduleSpy = vi
      .spyOn(pjApi, 'fetchClaimedCourseSchedule')
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 10,
          day: 'SENIN',
          timeDisplay: '07:00 - 08:40',
          roomKode: 'B2.002',
          roomLabel: 'Ruang Kelas',
          gedung: 'Gedung B',
        },
      ]);

    const unclaimedStudent = makeStudent({ active_pj_assignment: null });
    const firstRender = renderWithClient(
      <PjMySchedulesPage />,
      ['/pj/jadwal'],
      unclaimedStudent,
    );
    expect(
      screen.getByRole('heading', {
        name: 'Aktifkan Penugasan PJ Mata Kuliah',
      }),
    ).toBeTruthy();
    firstRender.unmount();

    const claimedStudent = makeStudent({
      active_pj_assignment: {
        id: 7,
        schedule_requirement_id: null,
        mata_kuliah_id: 55,
        status: 'approved',
        rejection_reason: null,
        course_code: 'RPL301',
        course_name: 'Verifikasi dan Validasi Perangkat Lunak',
        class_name: '3A',
        prodi: 'RPL',
        sks: 3,
        semester: '5',
        lecturer_name: null,
        lecturer_nip: null,
      },
    });

    renderWithClient(<PjMySchedulesPage />, ['/pj/jadwal'], claimedStudent);

    expect(screen.getAllByText('PJ Aktif').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('heading', {
        name: 'Verifikasi dan Validasi Perangkat Lunak',
      }),
    ).toBeTruthy();
    expect(
      await screen.findByRole('heading', {
        name: 'Jadwal kelas belum tersedia',
      }),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: 'Periksa Ulang Jadwal' }),
    );

    await waitFor(() => {
      expect(scheduleSpy).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText('07:00 - 08:40')).toBeTruthy();
    expect(screen.getByText('B2.002')).toBeTruthy();
    expect(screen.getByText(/Ruang Kelas \(Gedung B\)/)).toBeTruthy();
  });

  it('shows in-app biodata modal over PJ content inside RoleGuard when profile is incomplete', async () => {
    vi.stubEnv('VITE_API_ORIGIN', 'http://localhost:8000');

    const incompleteStudent = makeStudent({
      profile_completed_at: null,
    });

    renderWithClient(
      <Routes>
        <Route
          path="/pj"
          element={
            <RoleGuard allowedRoles={['pj_mata_kuliah', 'student']}>
              <div>Konten PJ</div>
            </RoleGuard>
          }
        />
      </Routes>,
      ['/pj'],
      incompleteStudent,
    );

    expect(await screen.findByText('Konten PJ')).toBeTruthy();
    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('Lengkapi Biodata Profil');
  });

  it('adds and releases PJ assignments individually from Jadwal Saya', async () => {
    vi.spyOn(apiClientModule, 'shouldUseBackendApi').mockReturnValue(true);
    vi.spyOn(pjApi, 'fetchClaimedCourseSchedule').mockResolvedValue([
      {
        id: 10,
        mataKuliahId: 56,
        scheduleEntryId: 42,
        day: 'RABU',
        timeDisplay: '09:40 - 12:10',
        roomLabel: 'Lab RPL',
      },
    ]);

    const firstAssignment = {
      id: 21,
      schedule_requirement_id: null,
      mata_kuliah_id: 55,
      status: 'approved' as const,
      rejection_reason: null,
      course_code: 'RPL301',
      course_name: 'Verifikasi dan Validasi Perangkat Lunak',
      class_name: '3A',
      prodi: 'RPL',
      sks: 3,
      semester: '5',
      lecturer_name: null,
      lecturer_nip: null,
    };
    const secondAssignment = {
      id: 22,
      schedule_requirement_id: null,
      mata_kuliah_id: 56,
      status: 'approved' as const,
      rejection_reason: null,
      course_code: 'RPL302',
      course_name: 'Arsitektur Perangkat Lunak',
      class_name: '3B',
      prodi: 'RPL',
      sks: 3,
      semester: '5',
      lecturer_name: null,
      lecturer_nip: null,
    };

    const multiCourseStudent = makeStudent({
      active_pj_assignment: firstAssignment,
      active_pj_assignments: [firstAssignment, secondAssignment],
    });
    const releaseSpy = vi
      .spyOn(pjApi, 'releasePjAssignment')
      .mockResolvedValue(undefined);
    vi.spyOn(apiClientModule, 'apiRequest').mockResolvedValue({
      data: makeStudent({
        active_pj_assignment: secondAssignment,
        active_pj_assignments: [secondAssignment],
      }),
    });

    renderWithClient(<PjMySchedulesPage />, ['/pj/jadwal'], multiCourseStudent);

    expect(screen.getByText('2 Kelas Aktif')).toBeTruthy();
    const cards = within(
      screen.getByRole('list', { name: 'Jadwal kelas' }),
    ).getAllByRole('listitem');
    expect(await within(cards[1]).findByText('Lab RPL')).toBeTruthy();
    expect(
      within(cards[0]).getByText('Jadwal kelas belum tersedia'),
    ).toBeTruthy();
    expect(
      within(cards[1]).getByRole('button', { name: 'Ajukan Pemindahan Kelas' }),
    ).toBeTruthy();

    expect(
      screen.getByRole('heading', {
        name: 'Verifikasi dan Validasi Perangkat Lunak',
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', {
        name: 'Arsitektur Perangkat Lunak',
      }),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /Tambah Mata Kuliah/i }),
    );

    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('Tambah Mata Kuliah');
    expect(screen.getByLabelText('Token Mata Kuliah')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Batal' }));

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Lepas Status PJ untuk Verifikasi dan Validasi Perangkat Lunak kelas 3A',
      }),
    );
    const confirmation = await screen.findByRole('alertdialog');
    fireEvent.click(
      within(confirmation).getByRole('button', { name: 'Lepas Status PJ' }),
    );

    await waitFor(() => {
      expect(releaseSpy.mock.calls.map(([id]) => id)).toEqual([
        firstAssignment.id,
      ]);
      expect(
        screen.queryByRole('heading', { name: firstAssignment.course_name }),
      ).toBeNull();
    });
    expect(
      screen.getByRole('heading', { name: secondAssignment.course_name }),
    ).toBeTruthy();
  });
});
