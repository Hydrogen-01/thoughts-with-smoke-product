/**
 * Mock Health Client for Thoughts with Smoke.
 * Source of truth: docs/DATABASE_AND_API.md lines 64-66
 *
 * Implements HealthClient verbatim returning { status: 'ok', timestamp: ISO8601 }.
 */

import type { HealthClient, HealthResponse } from './health-client';

export class MockHealthClient implements HealthClient {
  async getHealth(): Promise<HealthResponse> {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }
}
