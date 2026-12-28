import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(cleanup);

// Existing scheduling scenarios exercise a populated semester without a live server.
vi.mock(import('../shared/jadwal/initialState'), async (original) => ({
  ...(await original()),
  loadInitialState: (await import('../shared/jadwal/initialState.fixtures'))
    .loadInitialState,
}));
