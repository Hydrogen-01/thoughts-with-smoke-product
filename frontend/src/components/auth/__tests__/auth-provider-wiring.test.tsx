import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from '@/App';
import { MockAuthClient, MOCK_AUTH_SESSION_KEY } from '@/lib/auth/mock-auth-client';
import { MemoryStorageDriver } from '@/lib/api/storage/memory-storage-driver';
import { TooltipProvider } from '@/components/ui/tooltip';

describe('Root Auth Provider Wiring Integration Suite', () => {
  beforeEach(() => {
    window.location.hash = '';
  });

  it('orchestrates end-to-end flow: unauthenticated redirect -> quick fill -> sign in -> notes workspace -> sign out -> return to login', async () => {
    const memoryDriver = new MemoryStorageDriver();
    // Explicitly write null sentinel to guarantee unauthenticated initial state
    memoryDriver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(null));

    const authClient = new MockAuthClient({ driver: memoryDriver });

    render(
      <TooltipProvider delayDuration={0}>
        <App authClient={authClient} initialHash="#/notes" />
      </TooltipProvider>
    );

    // 1. Initial unauthenticated access to protected route redirects to LoginForm
    expect(
      await screen.findByRole('heading', { name: /welcome back/i })
    ).toBeInTheDocument();
    expect(screen.getByTestId('login-form')).toBeInTheDocument();

    // 2. Click Elena quick-fill button
    const quickFillElena = screen.getByRole('button', { name: /elena rostova/i });
    fireEvent.click(quickFillElena);

    const emailInput = screen.getByLabelText(/email address/i) as HTMLInputElement;
    const passwordInput = screen.getByTestId('login-password-input') as HTMLInputElement;

    expect(emailInput.value).toBe('elena@thoughtswithsmoke.dev');
    expect(passwordInput.value).toBe('password123');

    // 3. Submit login form
    const signInSubmit = screen.getByRole('button', { name: /^sign in$/i });
    fireEvent.click(signInSubmit);

    // 4. Pure Cigarette & Ashtray gateway renders first after login (no dashboard yet)
    expect(await screen.findByTestId('ritual-gateway-page')).toBeInTheDocument();
    expect(screen.queryByTestId('dashboard-workspace')).not.toBeInTheDocument();

    // Enter dashboard via Ashtray -> Dashboard
    fireEvent.click(screen.getByTestId('open-ashtray-view-button'));
    fireEvent.click(await screen.findByTestId('open-full-dashboard-button'));

    expect(await screen.findByTestId('dashboard-workspace')).toBeInTheDocument();
    expect(await screen.findByTestId('pinned-notes-grid')).toBeInTheDocument();

    // 5. Open user profile menu in TopBar and trigger Sign Out
    const profileTriggers = screen.getAllByTestId('user-menu-trigger-compact');
    expect(profileTriggers.length).toBeGreaterThan(0);
    const topBarTrigger = profileTriggers[0];

    fireEvent.pointerDown(topBarTrigger, { pointerType: 'mouse', button: 0 });
    fireEvent.click(topBarTrigger);

    const signOutButton = await screen.findByTestId('user-profile-signout-button');
    fireEvent.click(signOutButton);

    // 6. User is signed out and redirected back to LoginForm
    await waitFor(() => {
      expect(screen.queryByTestId('dashboard-workspace')).not.toBeInTheDocument();
      expect(
        screen.getByRole('heading', { name: /welcome back/i })
      ).toBeInTheDocument();
    });
  });
});
