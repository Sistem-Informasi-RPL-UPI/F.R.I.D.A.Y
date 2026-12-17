import type { Page } from '@playwright/test';
import { loadInitialState } from '../src/shared/jadwal/initialState';

export async function mockSchedule(page: Page) {
  await page.route('**/api/v1/jadwal', (route) =>
    route.fulfill({ json: { data: loadInitialState() } }),
  );
}
