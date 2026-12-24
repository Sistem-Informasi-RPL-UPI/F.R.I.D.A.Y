import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HeaderProfileMenu } from '../ui/HeaderProfileMenu';
import {
  OnboardingHintButton,
  OnboardingProvider,
  getOnboardingStorageKey,
  getOnboardingStepsForRole,
  getPageTourConfig,
  type OnboardingUser,
} from './index';

function makeUser(overrides: Partial<OnboardingUser> = {}): OnboardingUser {
  return {
    id: 42,
    role: 'student',
    profile_completed_at: '2026-12-24T00:01:00.000Z',
    ...overrides,
  };
}

describe('Onboarding Tour & Show Hint (Panduan)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('auto-opens onboarding tutorial once for a new user after profile completion and remembers dismissal', () => {
    const user = makeUser();
    const first = render(
      <MemoryRouter>
        <OnboardingProvider user={user} blocked={false}>
          <OnboardingHintButton />
        </OnboardingProvider>
      </MemoryRouter>,
    );

    expect(screen.getByTestId('onboarding-tour')).toBeTruthy();
    expect(screen.getByText('Selamat Datang di SIPPP!')).toBeTruthy();
    expect(screen.getByText('Langkah 1 dari 4')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Lanjut/i }));
    expect(screen.getByText('Langkah 2 dari 4')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Sebelumnya/i }));
    expect(screen.getByText('Langkah 1 dari 4')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Lewati/i }));
    expect(screen.queryByTestId('onboarding-tour')).toBeNull();
    expect(window.localStorage.getItem(getOnboardingStorageKey(user))).toBe(
      '1',
    );

    first.unmount();

    // Remounting for returning user does not auto-open again
    render(
      <MemoryRouter>
        <OnboardingProvider user={user} blocked={false}>
          <OnboardingHintButton />
        </OnboardingProvider>
      </MemoryRouter>,
    );
    expect(screen.queryByTestId('onboarding-tour')).toBeNull();
  });

  it('does not auto-open while ProfileCompletionModal is active (blocked=true or profile_completed_at=null)', () => {
    const incompleteUser = makeUser({ profile_completed_at: null });
    render(
      <MemoryRouter>
        <OnboardingProvider user={incompleteUser} blocked={true}>
          <OnboardingHintButton />
        </OnboardingProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByTestId('onboarding-tour')).toBeNull();
  });

  it('re-opens tutorial from step 1 for returning users via Show Hint button and HeaderProfileMenu', () => {
    const user = makeUser({ id: 77, role: 'organization' });
    window.localStorage.setItem(getOnboardingStorageKey(user), '1');

    render(
      <MemoryRouter>
        <OnboardingProvider user={user} blocked={false}>
          <OnboardingHintButton />
          <HeaderProfileMenu
            displayName="HIMARPL"
            metaLabel="Ormawa"
            settingsPath="/organisasi/pengaturan-akun"
            onLogout={vi.fn()}
          />
        </OnboardingProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByTestId('onboarding-tour')).toBeNull();

    // Re-open via header "Panduan" (Show Hint) button
    fireEvent.click(
      screen.getByRole('button', {
        name: /Tampilkan panduan penggunaan aplikasi/i,
      }),
    );
    expect(screen.getByTestId('onboarding-tour')).toBeTruthy();
    expect(screen.getByText('Selamat Datang di Portal ORMAWA SIPPP!')).toBeTruthy();

    // Step through to "Selesai"
    fireEvent.click(screen.getByRole('button', { name: /Lanjut/i }));
    fireEvent.click(screen.getByRole('button', { name: /Lanjut/i }));
    fireEvent.click(screen.getByRole('button', { name: /Lanjut/i }));
    expect(screen.getByText('Langkah 4 dari 4')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Selesai/i }));
    expect(screen.queryByTestId('onboarding-tour')).toBeNull();

    // Re-open via HeaderProfileMenu -> "Tampilkan Panduan"
    fireEvent.click(screen.getByRole('button', { name: /Menu profil HIMARPL/i }));
    fireEvent.click(screen.getByText('Tampilkan Panduan'));
    expect(screen.getByTestId('onboarding-tour')).toBeTruthy();
    expect(screen.getByText('Langkah 1 dari 4')).toBeTruthy();
  });

  it('provides role-tailored steps for super_admin, sarpras, student, and organization', () => {
    expect(getOnboardingStepsForRole('super_admin')[0]?.badge).toContain(
      'Admin',
    );
    expect(getOnboardingStepsForRole('sarpras')[0]?.badge).toContain('Sarpras');
    expect(getOnboardingStepsForRole('student')[0]?.badge).toContain('PJ');
    expect(getOnboardingStepsForRole('organization')[0]?.badge).toContain(
      'ORMAWA',
    );
  });

  it('opens page-specific detailed hints when clicking Panduan on a known page and supports switching to Portal mode', () => {
    const admin = makeUser({ id: 99, role: 'super_admin' });
    window.localStorage.setItem(getOnboardingStorageKey(admin), '1');

    render(
      <MemoryRouter initialEntries={['/admin/jadwal/matriks']}>
        <OnboardingProvider user={admin} blocked={false}>
          <OnboardingHintButton />
        </OnboardingProvider>
      </MemoryRouter>,
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: /Tampilkan panduan penggunaan aplikasi/i,
      }),
    );

    expect(
      screen.getByText('Toolbar Undo, KBK Malam, Ekspor & Generate'),
    ).toBeTruthy();
    expect(
      screen.getByRole('tab', { name: /Halaman Ini/i }),
    ).toBeTruthy();

    // Switch to Pengenalan Portal tab
    fireEvent.click(
      screen.getByRole('tab', { name: /Pengenalan Portal/i }),
    );
    expect(
      screen.getByText('Selamat Datang di Panel Admin SIPPP!'),
    ).toBeTruthy();
  });

  it('switches to mobile bottom-sheet mode on small viewports (< 768px) and covers key page configs', () => {
    const origWidth = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 375,
    });

    try {
      const user = makeUser({ id: 105, role: 'student' });
      render(
        <MemoryRouter initialEntries={['/pj/jadwal']}>
          <OnboardingProvider user={user} blocked={false}>
            <OnboardingHintButton />
          </OnboardingProvider>
        </MemoryRouter>,
      );

      expect(
        screen.getByTestId('onboarding-tour').getAttribute('data-mobile'),
      ).toBe('true');
      expect(getPageTourConfig('/admin/pengaturan/waktu')?.steps.length).toBe(2);
      expect(getPageTourConfig('/organisasi')?.steps.length).toBe(3);
      expect(getPageTourConfig('/pj/ruangan/ajukan')?.steps.length).toBe(1);
    } finally {
      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        writable: true,
        value: origWidth,
      });
    }
  });
});
