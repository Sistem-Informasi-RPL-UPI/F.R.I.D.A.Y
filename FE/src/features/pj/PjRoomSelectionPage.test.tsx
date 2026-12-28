vi.mock(import('./api/pjApi'), async (original) => ({
  ...(await original()),
  ...(await import('./api/pjApi.fixtures')),
  fetchRoomAvailability: async (id: number, params: { date?: string }) =>
    (await import('./api/pjApi.fixtures')).buildDemoRoomAvailability(
      {
        id,
        code: 'B.03.001',
        name: 'Ruang Kelas',
        floor: 3,
        capacity: 30,
        short_code: 'B3.001',
        building_code: 'GD-B',
        building_name: 'Gedung B',
        room_type: 'kelas',
      },
      params,
    ),
}));
vi.stubEnv('VITE_API_ORIGIN', '');
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { JadwalProvider } from '../../shared/jadwal';
import { PjRoomSelectionPage } from './pages/PjRoomSelectionPage';

function renderRoomSelectionPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <JadwalProvider>
        <MemoryRouter>
          <PjRoomSelectionPage />
        </MemoryRouter>
      </JadwalProvider>
    </QueryClientProvider>,
  );
}

async function selectFloorOption(optionName: RegExp) {
  fireEvent.click(screen.getByLabelText(/Pilih lantai gedung/i));
  const option = await screen.findByRole('option', { name: optionName });
  fireEvent.pointerDown(option, { pointerType: 'mouse' });
  fireEvent.click(option);
}

describe('PjRoomSelectionPage (CampusMapSelector -> FloorPlanViewer -> RoomScheduleTimeline)', () => {
  beforeAll(() => {
    if (typeof window.ResizeObserver === 'undefined') {
      window.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
  });

  it('navigates via pill breadcrumb, embedded floor dropdown & search, Lobby B Lt.1, and direct click-to-schedule on floor plan', async () => {
    renderRoomSelectionPage();

    // Pill breadcrumb appears with 4 steps and no move-type toggle outside form
    const breadcrumb = screen.getByRole('navigation', {
      name: /Tahapan pemilihan ruangan PJ/i,
    });
    expect(within(breadcrumb).getByText('Pilih Gedung')).toBeTruthy();
    expect(within(breadcrumb).getByText('Lantai & Ruangan')).toBeTruthy();
    expect(within(breadcrumb).getByText('Jadwal Ruangan')).toBeTruthy();
    expect(within(breadcrumb).getByText('Ajukan Perubahan')).toBeTruthy();
    expect(
      screen.queryByRole('group', { name: /Tipe perpindahan/i }),
    ).toBeNull();

    // Step 1: CampusMapSelector & building cards appear
    expect(
      screen.getByText(/Peta UPI Kampus Cibiru — Pilih Gedung/i),
    ).toBeTruthy();

    const gedungBCard = screen.getByTestId('map-building-B');
    fireEvent.click(gedungBCard);

    // Enter Gedung B -> opens Lantai 1 with Lobby Gedung B locked for UKM/ORMAWA in PJ portal
    fireEvent.click(
      screen.getByRole('button', { name: /Lihat Ruangan \(Gedung B\)/i }),
    );

    expect(await screen.findByText(/Denah Gedung B — Lantai 1/i)).toBeTruthy();
    const lobbyB = await screen.findByTestId('floorplan-room-B.01.LOBBY');
    expect(lobbyB).toBeTruthy();
    expect(lobbyB.getAttribute('aria-disabled')).toBe('true');

    // Context card & duplicate room cards grid below floorplan are removed
    expect(screen.queryByText(/Pilih Ruangan — Gedung B/i)).toBeNull();
    expect(screen.queryByTestId('pj-room-card-B.02.002')).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Ajukan Peminjaman/i }),
    ).toBeNull();

    // Search input, floor dropdown, and DatePicker live inside the Denah card
    expect(screen.getByLabelText(/Pilih lantai gedung/i)).toBeTruthy();
    expect(screen.getByLabelText(/Cari ruangan tujuan/i)).toBeTruthy();
    expect(document.getElementById('pj-target-date')).toBeTruthy();

    // Switch floor via Select dropdown to Lantai 2 -> B.02.005 is Not Available, Microteaching has 3 sub-zones & NO UKM/ORMAWA label
    await selectFloorOption(/Lantai 2/i);
    expect(screen.getByText(/Denah Gedung B — Lantai 2/i)).toBeTruthy();
    expect(screen.queryByText('Akses')).toBeNull();
    expect(screen.queryByTestId('floorplan-room-B.02.005')).toBeNull();
    const microLt2 = screen.getByTestId('floorplan-room-B.02.009');
    expect(within(microLt2).getByText('Ruang OP')).toBeTruthy();
    expect(within(microLt2).getByText('Microteaching')).toBeTruthy();
    expect(within(microLt2).getByText('Observer')).toBeTruthy();
    expect(within(microLt2).queryByText(/Khusus UKM/i)).toBeNull();

    // Switch floor to Lantai 4 -> B.04.005 is Ruang Perkuliahan (not Laboratorium Audio Visual)
    await selectFloorOption(/Lantai 4/i);
    expect(screen.getByText(/Denah Gedung B — Lantai 4/i)).toBeTruthy();
    expect(screen.queryByText(/Laboratorium Audio Visual/i)).toBeNull();

    // Switch floor to Lantai 3 -> Akses removed, B.03.009 shows 3 sub-zones, click B.03.001 directly to open Step 3
    await selectFloorOption(/Lantai 3/i);
    expect(screen.getByText(/Denah Gedung B — Lantai 3/i)).toBeTruthy();
    expect(screen.queryByText('Akses')).toBeNull();
    const microLt3 = screen.getByTestId('floorplan-room-B.03.009');
    expect(within(microLt3).getByText('Ruang OP')).toBeTruthy();
    expect(within(microLt3).getByText('Microteaching')).toBeTruthy();
    expect(within(microLt3).getByText('Observer')).toBeTruthy();

    const roomOnFloorPlan = await screen.findByTestId(
      'floorplan-room-B.03.001',
    );
    fireEvent.click(roomOnFloorPlan);

    // Step 3: RoomScheduleTimeline & 4 markers legend (Permanen, Sementara, Menunggu, Kosong)
    const legend = await screen.findByRole('list', {
      name: /Legenda penanda slot ruangan/i,
    });
    expect(within(legend).getByText('Permanen')).toBeTruthy();
    expect(within(legend).getByText('Sementara')).toBeTruthy();
    expect(within(legend).getByText('Menunggu')).toBeTruthy();
    expect(within(legend).getByText('Kosong')).toBeTruthy();
    expect(within(legend).queryByText('Gabungan')).toBeNull();
    expect(within(legend).queryByText('Acara Ormawa')).toBeNull();
    expect(within(legend).queryByText('Proses Ormawa')).toBeNull();
  });

  it('supports quick-floor shortcut directly to Gedung E Lantai 2 without Ruang Gudang', async () => {
    renderRoomSelectionPage();

    fireEvent.click(screen.getByTestId('map-building-E'));
    fireEvent.click(screen.getByRole('button', { name: /Lt\. 2/i }));

    expect(await screen.findByText(/Denah Gedung E — Lantai 2/i)).toBeTruthy();
    expect(screen.queryByText(/Ruang Gudang/i)).toBeNull();
  });

  it('renders Gedung A with Lantai 1 Not Available, Lantai 2 (3 rooms + penjaga notice), and Lantai 3 (Auditorium restricted to UKM/ORMAWA)', async () => {
    renderRoomSelectionPage();

    fireEvent.click(screen.getByTestId('map-building-A'));
    fireEvent.click(
      screen.getByRole('button', { name: /Lihat Ruangan \(Gedung A\)/i }),
    );

    // Defaults to Lantai 2 since Lantai 1 has 0 bookable rooms
    expect(await screen.findByText(/Denah Gedung A — Lantai 2/i)).toBeTruthy();
    expect(screen.getByTestId('floorplan-room-20.1A.02.JURNAL')).toBeTruthy();
    expect(screen.getByTestId('floorplan-room-20.1A.02.CAWALOKA')).toBeTruthy();
    expect(screen.getByTestId('floorplan-room-20.1A.02.007')).toBeTruthy();

    // Lantai 1 renders Not Available banner with 0 clickable rooms
    await selectFloorOption(/Lantai 1/i);
    expect(screen.getByText(/Denah Gedung A — Lantai 1/i)).toBeTruthy();
    expect(screen.getByTestId('floorplan-unavailable-banner')).toBeTruthy();
    expect(screen.queryAllByTestId(/^floorplan-room-/)).toHaveLength(0);

    // Lantai 3 locks Auditorium Bumi Siliwangi for UKM/ORMAWA and shows contact confirmation modal on LabKom Multimedia
    await selectFloorOption(/Lantai 3/i);
    expect(screen.getByText(/Denah Gedung A — Lantai 3/i)).toBeTruthy();
    const auditSlot = screen.getByTestId('floorplan-room-20.1A.03.AUDIT');
    expect(auditSlot.getAttribute('aria-disabled')).toBe('true');

    fireEvent.click(screen.getByTestId('floorplan-room-20.1A.03.005'));
    expect(
      await screen.findByRole('heading', {
        name: /Konfirmasi penanggung jawab/i,
      }),
    ).toBeTruthy();
    fireEvent.change(screen.getByTestId('room-contact-proof-input'), {
      target: {
        files: [new File(['bukti'], 'bukti-a3.png', { type: 'image/png' })],
      },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Kirim bukti & lanjutkan/i }),
    );
    expect(
      await screen.findByText(/Wajib izin ke penanggung jawab ruangan/i),
    ).toBeTruthy();
  });

  it('renders Gedung F with Probumsil, KSR, Poliklinik Not Available and shows contact popup on bookable rooms', async () => {
    renderRoomSelectionPage();

    fireEvent.click(screen.getByTestId('map-building-F'));
    fireEvent.click(
      screen.getByRole('button', { name: /Lihat Ruangan \(Gedung F\)/i }),
    );

    expect(await screen.findByText(/Denah Gedung F — Lantai 1/i)).toBeTruthy();
    expect(screen.getByText('Probumsil')).toBeTruthy();
    expect(screen.getByText('KSR')).toBeTruthy();
    expect(screen.getByText('Poliklinik')).toBeTruthy();
    expect(screen.queryByTestId('floorplan-room-20.4F.01.005')).toBeNull();
    expect(screen.queryByTestId('floorplan-room-20.4F.01.004')).toBeNull();
    expect(screen.queryByTestId('floorplan-room-20.4F.01.000')).toBeNull();

    // Clicking Laboratorium IPA opens contact confirmation popup with required proof upload
    fireEvent.click(screen.getByTestId('floorplan-room-20.4F.01.003'));
    expect(
      await screen.findByRole('heading', {
        name: /Konfirmasi penanggung jawab/i,
      }),
    ).toBeTruthy();
    expect(screen.getByText(/Hubungi penanggung jawab ruangan/i)).toBeTruthy();
    expect(screen.getByText(/Ruangan yang diajukan/i)).toBeTruthy();

    const submitProofBtn = screen.getByRole('button', {
      name: /Kirim Bukti & Lanjutkan/i,
    });
    expect((submitProofBtn as HTMLButtonElement).disabled).toBe(true);

    const proofFile = new File(['bukti-wa'], 'bukti-konfirmasi.png', {
      type: 'image/png',
    });
    fireEvent.change(screen.getByTestId('room-contact-proof-input'), {
      target: { files: [proofFile] },
    });
    expect((submitProofBtn as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(submitProofBtn);
    expect(
      await screen.findByRole('heading', { name: /Laboratorium IPA/i }),
    ).toBeTruthy();
    expect(screen.getByText(/bukti-konfirmasi\.png/i)).toBeTruthy();
  });
});
