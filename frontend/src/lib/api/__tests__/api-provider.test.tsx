/**
 * API Provider Component and useApiClient Hook Tests
 */

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ApiProvider, useApiClient } from '../api-provider';
import { createApiClient } from '../api-client.factory';

function ConsumerComponent() {
  const client = useApiClient();
  return <div data-testid="client-present">{client ? 'present' : 'missing'}</div>;
}

describe('ApiProvider & useApiClient', () => {
  it('throws an error when useApiClient is invoked outside ApiProvider', () => {
    // Suppress console.error for expected render failure
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(() => {
        render(<ConsumerComponent />);
      }).toThrow('useApiClient must be used within an ApiProvider');
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('provides default ApiClient to child consumers within ApiProvider', () => {
    render(
      <ApiProvider>
        <ConsumerComponent />
      </ApiProvider>
    );

    expect(screen.getByTestId('client-present').textContent).toBe('present');
  });

  it('provides explicitly injected custom client to child consumers', () => {
    const customClient = createApiClient();

    function CustomClientInspector() {
      const client = useApiClient();
      return (
        <div data-testid="is-custom">
          {client === customClient ? 'true' : 'false'}
        </div>
      );
    }

    render(
      <ApiProvider client={customClient}>
        <CustomClientInspector />
      </ApiProvider>
    );

    expect(screen.getByTestId('is-custom').textContent).toBe('true');
  });
});
