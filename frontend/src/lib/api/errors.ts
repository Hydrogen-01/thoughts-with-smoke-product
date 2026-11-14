/**
 * Standardized typed API error system for Thoughts with Smoke.
 * Provides predictable error handling across Mock and HTTP adapters.
 *
 * Security: Never exposes internal stack traces, database errors, or sensitive values to UI consumers.
 */

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'INTERNAL_SERVER_ERROR'
  | 'NETWORK_ERROR'
  | 'CANCELLED';

export interface ApiErrorDetails {
  field?: string;
  message?: string;
  [key: string]: unknown;
}

export interface ApiErrorPayload {
  message: string;
  code: ApiErrorCode;
  status: number;
  details?: ApiErrorDetails[] | Record<string, unknown>;
}

const SENSITIVE_FIELD_NAMES = new Set([
  'password',
  'token',
  'access_token',
  'secret',
  'authorization',
  'auth_token',
  'refresh_token',
  'credit_card',
]);

/**
 * Sanitizes validation error detail payloads so sensitive fields do not leak values to UI.
 */
function sanitizeErrorDetails(
  details: unknown
): ApiErrorDetails[] | Record<string, unknown> | undefined {
  if (!details || typeof details !== 'object') {
    return undefined;
  }

  if (Array.isArray(details)) {
    return details.map((item) => {
      if (item && typeof item === 'object') {
        const sanitized: Record<string, unknown> = { ...item };
        if (typeof sanitized.field === 'string') {
          const fieldLower = sanitized.field.toLowerCase();
          if (SENSITIVE_FIELD_NAMES.has(fieldLower) || fieldLower.includes('password') || fieldLower.includes('token')) {
            delete sanitized.value;
            delete sanitized.input;
          }
        }
        return sanitized as ApiErrorDetails;
      }
      return item;
    });
  }

  const sanitizedRecord: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(details as Record<string, unknown>)) {
    const keyLower = key.toLowerCase();
    if (SENSITIVE_FIELD_NAMES.has(keyLower) || keyLower.includes('password') || keyLower.includes('token')) {
      sanitizedRecord[key] = '[REDACTED]';
    } else {
      sanitizedRecord[key] = val;
    }
  }
  return sanitizedRecord;
}

/**
 * Base class for all application API errors.
 */
export class ApiError extends Error {
  public readonly status: number;
  public readonly code: ApiErrorCode;
  public readonly details?: ApiErrorDetails[] | Record<string, unknown>;

  /**
   * Internal diagnostic payload preserved for telemetry and logging.
   * Excluded from user-facing JSON serialization.
   */
  public readonly diagnostics?: unknown;

  constructor(
    status: number,
    code: ApiErrorCode,
    message: string,
    details?: ApiErrorDetails[] | Record<string, unknown>,
    diagnostics?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.diagnostics = diagnostics;

    // Restore prototype chain for instanceof checks across transpiled environments
    Object.setPrototypeOf(this, new.target.prototype);
  }

  /**
   * Safe JSON representation for UI consumption. Never exposes stack or internal diagnostics.
   */
  public toJSON(): ApiErrorPayload {
    return {
      message: this.message,
      code: this.code,
      status: this.status,
      details: this.details,
    };
  }

  /**
   * Constructs a typed ApiError subclass from an HTTP status and server error payload.
   * Sanitizes user-facing messages and encapsulates raw server responses in diagnostics.
   */
  public static fromResponse(status: number, payload?: unknown): ApiError {
    let clientMessage: string | undefined;
    let details: ApiErrorDetails[] | Record<string, unknown> | undefined;

    if (payload && typeof payload === 'object') {
      const p = payload as Record<string, unknown>;
      if (typeof p.message === 'string') {
        clientMessage = p.message;
      } else if (typeof p.detail === 'string') {
        clientMessage = p.detail;
      }

      if (Array.isArray(p.details) || (p.details && typeof p.details === 'object')) {
        details = sanitizeErrorDetails(p.details);
      } else if (Array.isArray(p.detail)) {
        // FastAPI / Pydantic validation error format
        details = sanitizeErrorDetails(p.detail);
      }
    }

    switch (status) {
      case 400:
        return new ValidationError(clientMessage || 'Validation failed. Please check your input.', details);
      case 401:
        return new UnauthorizedError(clientMessage || 'Authentication required');
      case 403:
        return new ForbiddenError(clientMessage || 'Access forbidden');
      case 404:
        return new NotFoundError(clientMessage || 'Resource not found');
      case 409:
        return new ConflictError(clientMessage || 'Resource conflict', details as Record<string, unknown>);
      case 500:
      case 502:
      case 503:
      case 504:
        // Never expose raw internal server exception strings or SQL errors to UI
        return new InternalServerError('A server error occurred. Please try again later.', payload);
      default:
        // Handle unexpected status codes safely without leaking server details
        if (status >= 400 && status < 500) {
          return new ApiError(status, 'VALIDATION_ERROR', clientMessage || 'Invalid request', details, payload);
        }
        return new InternalServerError('An unexpected error occurred. Please try again later.', payload);
    }
  }
}

/**
 * 400 Bad Request — validation or malformed input error.
 */
export class ValidationError extends ApiError {
  constructor(message = 'Validation failed', details?: ApiErrorDetails[] | Record<string, unknown>) {
    super(400, 'VALIDATION_ERROR', message, details);
    this.name = 'ValidationError';
  }
}

/**
 * 401 Unauthorized — missing, invalid or expired authentication token.
 */
export class UnauthorizedError extends ApiError {
  constructor(message = 'Authentication required') {
    super(401, 'UNAUTHORIZED', message);
    this.name = 'UnauthorizedError';
  }
}

/**
 * 403 Forbidden — authenticated user lacks required permissions.
 */
export class ForbiddenError extends ApiError {
  constructor(message = 'Access forbidden') {
    super(403, 'FORBIDDEN', message);
    this.name = 'ForbiddenError';
  }
}

/**
 * 404 Not Found — requested resource does not exist or belongs to another user.
 */
export class NotFoundError extends ApiError {
  constructor(message = 'Resource not found') {
    super(404, 'NOT_FOUND', message);
    this.name = 'NotFoundError';
  }
}

/**
 * 409 Conflict — resource conflict (e.g. duplicate unique name).
 */
export class ConflictError extends ApiError {
  constructor(message = 'Resource conflict', details?: Record<string, unknown>) {
    super(409, 'CONFLICT', message, details);
    this.name = 'ConflictError';
  }
}

/**
 * 500 Internal Server Error — unhandled server-side failure.
 * Hides raw database error messages and stack traces from the user-facing message.
 */
export class InternalServerError extends ApiError {
  constructor(
    message = 'An unexpected server error occurred. Please try again.',
    diagnostics?: unknown
  ) {
    super(500, 'INTERNAL_SERVER_ERROR', message, undefined, diagnostics);
    this.name = 'InternalServerError';
  }
}

/**
 * Network / Connectivity failure (e.g. offline, connection refused, DNS failure).
 */
export class NetworkError extends ApiError {
  constructor(
    message = 'Unable to connect to the server. Please check your network.',
    diagnostics?: unknown
  ) {
    super(0, 'NETWORK_ERROR', message, undefined, diagnostics);
    this.name = 'NetworkError';
  }
}

/**
 * Request cancellation (e.g. aborted autosave or search query).
 * Not treated as an error by user-facing alert UI.
 */
export class CancellationError extends ApiError {
  constructor(
    message = 'The operation was cancelled.',
    diagnostics?: unknown
  ) {
    super(0, 'CANCELLED', message, undefined, diagnostics);
    this.name = 'CancellationError';
  }
}

/**
 * Type guard to check if an unknown error is an instance of ApiError.
 */
export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/**
 * Type guard to check if an error is an intentional cancellation.
 */
export function isCancellationError(error: unknown): error is CancellationError {
  return error instanceof CancellationError || (isApiError(error) && error.code === 'CANCELLED');
}

/**
 * Converts any caught error into a safe, standardized ApiError instance.
 * Classifies intentional cancellation, detects network failures, sanitizes internal errors,
 * and excludes stack traces. Safe in both browser and non-browser environments.
 */
export function toApiError(error: unknown): ApiError {
  if (isApiError(error)) {
    return error;
  }

  if (error instanceof Error) {
    // 1. Detect intentional cancellation first (AbortController.abort())
    const isCancelled =
      error.name === 'AbortError' ||
      error.message.toLowerCase().includes('abort');

    if (isCancelled) {
      return new CancellationError('The operation was cancelled.', {
        originalName: error.name,
        originalMessage: error.message,
      });
    }

    // 2. Detect actual network connectivity failures
    const isOffline =
      typeof navigator !== 'undefined' &&
      typeof navigator.onLine === 'boolean' &&
      !navigator.onLine;

    const isNetworkFailure =
      isOffline ||
      error.name === 'NetworkError' ||
      error.message.includes('Failed to fetch') ||
      error.message.includes('NetworkError') ||
      error.message.includes('Load failed') ||
      error.message.includes('ECONNREFUSED');

    if (isNetworkFailure) {
      return new NetworkError('Unable to connect to the server. Please check your network connection.', {
        originalName: error.name,
        originalMessage: error.message,
      });
    }

    // 3. Generic runtime error: sanitize message so raw internal error messages or traces are not exposed
    return new InternalServerError('An unexpected error occurred.', {
      originalName: error.name,
      originalMessage: error.message,
    });
  }

  return new InternalServerError('An unexpected error occurred.', { raw: String(error) });
}
