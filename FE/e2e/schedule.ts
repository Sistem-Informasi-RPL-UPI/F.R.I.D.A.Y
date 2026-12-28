import type { Page } from '@playwright/test';
import { loadInitialState } from '../src/shared/jadwal/initialState.fixtures';

export async function mockSchedule(page: Page) {
  await page.route('**/api/v1/jadwal', (route) =>
    route.fulfill({ json: { data: loadInitialState() } }),
  );
}

export async function dismissTour(page: Page) {
  const tour = page.getByTestId('onboarding-tour');
  await page.addLocatorHandler(tour, async () => {
    await tour.getByRole('button', { name: 'Tutup panduan' }).click();
  });
}
