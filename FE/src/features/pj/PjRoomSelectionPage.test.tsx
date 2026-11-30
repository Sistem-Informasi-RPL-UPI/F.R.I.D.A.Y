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

  it('navigates from interactive campus map to floor plan tabs and room schedule timeline with 5 markers', async () => {
    renderRoomSelectionPage();

    // Step 1: CampusMapSelector & building cards appear
    expect(
      screen.getByText(/Peta UPI Kampus Cibiru — Pilih Gedung/i),
    ).toBeTruthy();

    const gedungBCard = screen.getByTestId('map-building-B');
    fireEvent.click(gedungBCard);

    // Enter Gedung B -> auto-opens Lantai 2 (skipping non-bookable Lantai 1)
    fireEvent.click(
      screen.getByRole('button', { name: /Lihat Ruangan \(Gedung B\)/i }),
    );

    expect(
      await screen.findByText(/Pilih Ruangan — Gedung B, Lantai 2/i),
    ).toBeTruthy();

    // Floor tabs can switch floors (e.g. Lantai 3)
    fireEvent.click(screen.getByRole('button', { name: /Lantai 3/i }));
    expect(
      screen.getByText(/Pilih Ruangan — Gedung B, Lantai 3/i),
    ).toBeTruthy();

    // Pick first room card and view schedule timeline
    const firstRoomCard = await screen.findByTestId('pj-room-card-B.03.001');
    fireEvent.click(
      within(firstRoomCard).getByRole('button', {
        name: /Lihat Jadwal Ruangan/i,
      }),
    );

    // Step 3: RoomScheduleTimeline & 5 markers legend
    const legend = await screen.findByRole('list', {
      name: /Legenda penanda slot ruangan/i,
    });
    expect(within(legend).getByText('Permanen')).toBeTruthy();
    expect(within(legend).getByText('Sementara')).toBeTruthy();
    expect(within(legend).getByText('Menunggu')).toBeTruthy();
    expect(within(legend).getByText('Gabungan')).toBeTruthy();
    expect(within(legend).getByText('Kosong')).toBeTruthy();
  });

  it('supports quick-floor shortcut directly to Gedung E Lantai 1', async () => {
    renderRoomSelectionPage();

    fireEvent.click(screen.getByTestId('map-building-E'));
    fireEvent.click(screen.getByRole('button', { name: /Lt\. 1/i }));

    expect(
      await screen.findByText(/Pilih Ruangan — Gedung E, Lantai 1/i),
    ).toBeTruthy();
  });
});
