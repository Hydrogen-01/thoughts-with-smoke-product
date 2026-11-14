/**
 * API Error Hierarchy and Type Guard Test Suite
 *
 * Verifies source-grounded contracts for ApiError, sub-classes, and type guards (ERR-1..10).
 */

import { describe, it, expect } from 'vitest';
import {
  ApiError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  InternalServerError,
  NetworkError,
  CancellationError,
  isApiError,
  isCancellationError,
  toApiError,
} from '../errors';

describe('API Errors Specification Suite (ERR-1..10)', () => {
  it('ERR-1: ApiError base class constructs with status, code, message, and safe toJSON()', () => {
    const err = new ApiError(500, 'INTERNAL_SERVER_ERROR', 'Server fault', [{ field: 'title', message: 'required' }], { secret: 'trace' });

    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.name).toBe('ApiError');
    expect(err.status).toBe(500);
    expect(err.code).toBe('INTERNAL_SERVER_ERROR');
    expect(err.message).toBe('Server fault');
    expect(err.details).toEqual([{ field: 'title', message: 'required' }]);

    const json = err.toJSON();
    expect(json).toEqual({
      status: 500,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Server fault',
      details: [{ field: 'title', message: 'required' }],
    });
    // Never leaks diagnostics in toJSON
    expect(json).not.toHaveProperty('diagnostics');
  });

  it('ERR-2: ValidationError has status 400 and code VALIDATION_ERROR', () => {
    const err = new ValidationError('Invalid title input');
    expect(err).toBeInstanceOf(ApiError);
    expect(err.name).toBe('ValidationError');
    expect(err.status).toBe(400);
    expect(err.code).toBe('VALIDATION_ERROR');
    expect(err.message).toBe('Invalid title input');
  });

  it('ERR-3: UnauthorizedError has status 401 and code UNAUTHORIZED', () => {
    const err = new UnauthorizedError('Token expired');
    expect(err).toBeInstanceOf(ApiError);
    expect(err.name).toBe('UnauthorizedError');
    expect(err.status).toBe(401);
    expect(err.code).toBe('UNAUTHORIZED');
  });

  it('ERR-4: ForbiddenError has status 403 and code FORBIDDEN', () => {
    const err = new ForbiddenError('Insufficient permissions');
    expect(err).toBeInstanceOf(ApiError);
    expect(err.name).toBe('ForbiddenError');
    expect(err.status).toBe(403);
    expect(err.code).toBe('FORBIDDEN');
  });

  it('ERR-5: NotFoundError has status 404 and code NOT_FOUND', () => {
    const err = new NotFoundError('Note not found');
    expect(err).toBeInstanceOf(ApiError);
    expect(err.name).toBe('NotFoundError');
    expect(err.status).toBe(404);
    expect(err.code).toBe('NOT_FOUND');
  });

  it('ERR-6: ConflictError has status 409 and code CONFLICT', () => {
    const err = new ConflictError('Unique title exists');
    expect(err).toBeInstanceOf(ApiError);
    expect(err.name).toBe('ConflictError');
    expect(err.status).toBe(409);
    expect(err.code).toBe('CONFLICT');
  });

  it('ERR-7: InternalServerError has status 500 and code INTERNAL_SERVER_ERROR', () => {
    const err = new InternalServerError();
    expect(err).toBeInstanceOf(ApiError);
    expect(err.name).toBe('InternalServerError');
    expect(err.status).toBe(500);
    expect(err.code).toBe('INTERNAL_SERVER_ERROR');
  });

  it('ERR-8: NetworkError has status 0 and code NETWORK_ERROR', () => {
    const err = new NetworkError();
    expect(err).toBeInstanceOf(ApiError);
    expect(err.name).toBe('NetworkError');
    expect(err.status).toBe(0);
    expect(err.code).toBe('NETWORK_ERROR');
  });

  it('ERR-9: CancellationError has status 0 and code CANCELLED', () => {
    const err = new CancellationError('Autosave aborted');
    expect(err).toBeInstanceOf(ApiError);
    expect(err.name).toBe('CancellationError');
    expect(err.status).toBe(0);
    expect(err.code).toBe('CANCELLED');
    expect(err.message).toBe('Autosave aborted');
  });

  it('ERR-10: Type guards correctly classify ApiError and CancellationError', () => {
    const apiErr = new NotFoundError();
    const cancelErr = new CancellationError();
    const standardErr = new Error('Generic error');

    expect(isApiError(apiErr)).toBe(true);
    expect(isApiError(cancelErr)).toBe(true);
    expect(isApiError(standardErr)).toBe(false);

    expect(isCancellationError(cancelErr)).toBe(true);
    expect(isCancellationError(apiErr)).toBe(false);
    expect(isCancellationError(standardErr)).toBe(false);

    // toApiError retains ApiError instances
    expect(toApiError(apiErr)).toBe(apiErr);

    // toApiError detects AbortError as CancellationError
    const abortErr = new Error('Operation aborted');
    abortErr.name = 'AbortError';
    const convertedAbort = toApiError(abortErr);
    expect(convertedAbort).toBeInstanceOf(CancellationError);
    expect(isCancellationError(convertedAbort)).toBe(true);

    // toApiError wraps unknown strings safely into InternalServerError
    const convertedString = toApiError('Something broke');
    expect(convertedString).toBeInstanceOf(InternalServerError);
    expect(convertedString.status).toBe(500);
  });
});
