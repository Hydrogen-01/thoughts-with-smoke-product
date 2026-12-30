/**
 * Service Health Client for Thoughts with Smoke.
 * Source of truth: docs/DATABASE_AND_API.md lines 64-66
 *
 * Dedicated to infrastructure availability and heartbeat checks.
 * Completely segregated from user-scoped domain operations.
 */

/**
 * Health endpoint response matching GET /health verbatim.
 */
export interface HealthResponse {
  status: 'ok';
  timestamp: string;               // ISO 8601 UTC
}

/**
 * Health verification client contract.
 */
export interface HealthClient {
  /**
   * Performs service health check without user session requirements.
   * GET /health
   */
  getHealth(): Promise<HealthResponse>;
}
