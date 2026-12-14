import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeAll, describe, expect, it } from 'vitest';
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

    // Enter Gedung B -> opens Lantai 1 with clickable Lobby Gedung B
    fireEvent.click(
      screen.getByRole('button', { name: /Lihat Ruangan \(Gedung B\)/i }),
    );

    expect(await screen.findByText(/Denah Gedung B — Lantai 1/i)).toBeTruthy();
    expect(await screen.findByTestId('floorplan-room-B.01.LOBBY')).toBeTruthy();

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

    // Switch floor via Select dropdown to Lantai 2 -> Akses corridor removed, Microteaching shows 3 sub-zones
    await selectFloorOption(/Lantai 2/i);
    expect(screen.getByText(/Denah Gedung B — Lantai 2/i)).toBeTruthy();
    expect(screen.queryByText('Akses')).toBeNull();
    const microLt2 = screen.getByTestId('floorplan-room-B.02.009');
    expect(within(microLt2).getByText('Ruang OP')).toBeTruthy();
    expect(within(microLt2).getByText('Microteaching')).toBeTruthy();
    expect(within(microLt2).getByText('Observer')).toBeTruthy();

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
});
