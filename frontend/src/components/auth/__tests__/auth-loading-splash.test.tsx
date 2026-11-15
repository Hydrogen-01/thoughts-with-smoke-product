import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { AuthLoadingSplash } from '../AuthLoadingSplash';

describe('AuthLoadingSplash Component Suite', () => {
  it('renders loading splash with role="status" and accessible label', () => {
    render(<AuthLoadingSplash />);
    const splash = screen.getByTestId('auth-loading-splash');
    expect(splash).toBeInTheDocument();
    expect(splash).toHaveAttribute('role', 'status');
    expect(splash).toHaveAttribute('aria-live', 'polite');

    expect(screen.getByText(/loading application session\.\.\./i)).toBeInTheDocument();
  });

  it('renders official brand title and contemplative tagline', () => {
    render(<AuthLoadingSplash />);
    expect(
      screen.getByRole('heading', { level: 2, name: /thoughts with smoke/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/where thoughts take shape\./i)
    ).toBeInTheDocument();
  });
});
