/**
 * HTTP Health Client connecting to GET /health on the FastAPI backend.
 */

import type { HealthClient, HealthResponse } from './health-client';
import { ApiError, toApiError } from './errors';

export interface HttpHealthClientConfig {
  baseUrl: string;
  fetchFn?: typeof fetch;
}

export class HttpHealthClient implements HealthClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;

  constructor(config: HttpHealthClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.fetchFn = config.fetchFn ?? fetch.bind(globalThis);
  }

  async getHealth(): Promise<HealthResponse> {
    let response: Response;
    try {
      response = await this.fetchFn(`${this.baseUrl}/health`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
    } catch (err) {
      throw toApiError(err);
    }

    if (!response.ok) {
      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        payload = undefined;
      }
      throw ApiError.fromResponse(response.status, payload);
    }

    return (await response.json()) as HealthResponse;
  }
}
