import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { PasswordInput } from '../PasswordInput';

describe('PasswordInput Component Suite', () => {
  it('renders as password input by default with show toggle button', () => {
    render(<PasswordInput placeholder="Enter password" />);
    const input = screen.getByPlaceholderText('Enter password');
    const toggleButton = screen.getByRole('button', { name: /show password/i });

    expect(input).toHaveAttribute('type', 'password');
    expect(toggleButton).toBeInTheDocument();
  });

  it('toggles password visibility when eye button is clicked', () => {
    render(<PasswordInput placeholder="Enter password" />);
    const input = screen.getByPlaceholderText('Enter password');
    const toggleButton = screen.getByRole('button', { name: /show password/i });

    // Click to show
    fireEvent.click(toggleButton);
    expect(input).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: /hide password/i })).toBeInTheDocument();

    // Click to hide again
    fireEvent.click(screen.getByRole('button', { name: /hide password/i }));
    expect(input).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: /show password/i })).toBeInTheDocument();
  });

  it('does not trigger form submission when toggle button is clicked', () => {
    const onSubmit = vi.fn((e) => e.preventDefault());

    render(
      <form onSubmit={onSubmit}>
        <PasswordInput placeholder="Password" />
        <button type="submit">Submit</button>
      </form>
    );

    const toggleButton = screen.getByRole('button', { name: /show password/i });
    fireEvent.click(toggleButton);

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('respects disabled prop on both input and toggle button', () => {
    render(<PasswordInput placeholder="Password" disabled />);
    const input = screen.getByPlaceholderText('Password');
    const toggleButton = screen.getByRole('button', { name: /show password/i });

    expect(input).toBeDisabled();
    expect(toggleButton).toBeDisabled();
  });
});
