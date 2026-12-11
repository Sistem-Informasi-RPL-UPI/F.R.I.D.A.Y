import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { DesignSystemPage } from './pages/DesignSystemPage';

describe('DesignSystemPage', () => {
  it('renders color palette, typography tokens, and all 12 v2.0 showcase sections', () => {
    render(
      <MemoryRouter>
        <DesignSystemPage />
      </MemoryRouter>,
    );

    expect(screen.getByText('Vibrant Blue')).toBeTruthy();
    expect(screen.getByText('#0101B7')).toBeTruthy();
    expect(screen.getByText('Dreamy')).toBeTruthy();
    expect(screen.getByText('#8DCCF1')).toBeTruthy();
    expect(screen.getByText('WarmY')).toBeTruthy();
    expect(screen.getByText('#FFD166')).toBeTruthy();
    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.getByText('#F2F7FF')).toBeTruthy();

    const expectedSections = [
      '01. Brand Identity',
      '02. Color Palette',
      '03. Typography',
      '04. Spacing',
      '05. Radius & Shadows',
      '06. Buttons',
      '07. Form Controls',
      '08. Navigation',
      '09. Overlays',
      '10. Data Display',
      '11. Feedback',
      '12. Specialized Components',
    ];

    for (const heading of expectedSections) {
      expect(screen.getByRole('heading', { name: heading })).toBeTruthy();
    }
  });
});
