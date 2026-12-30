import { renderHook, act } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import {
  sanitizeReturnTarget,
  NavigationProvider,
  useNavigation,
} from '@/components/router/AppRouter';

describe('Return-Target Security Suite', () => {
  describe('sanitizeReturnTarget Allowlist Validation', () => {
    it('accepts valid top-level protected routes', () => {
      expect(sanitizeReturnTarget('#/notes')).toBe('#/notes');
      expect(sanitizeReturnTarget('#notes')).toBe('#/notes');
      expect(sanitizeReturnTarget('#/pinned')).toBe('#/pinned');
      expect(sanitizeReturnTarget('#/archive')).toBe('#/archive');
      expect(sanitizeReturnTarget('#/trash')).toBe('#/trash');
    });

    it('accepts valid deep links with alphanumeric and hyphen IDs', () => {
      expect(sanitizeReturnTarget('#/notes/note-123')).toBe('#/notes/note-123');
      expect(sanitizeReturnTarget('#notes/abc_xyz-456')).toBe('#/notes/abc_xyz-456');
    });

    it('rejects external URLs and protocol injection attempts', () => {
      expect(sanitizeReturnTarget('https://evil.com')).toBeNull();
      expect(sanitizeReturnTarget('http://malicious.org/#/notes')).toBeNull();
      expect(sanitizeReturnTarget('//evil.com')).toBeNull();
      expect(sanitizeReturnTarget('javascript:alert(1)')).toBeNull();
      expect(sanitizeReturnTarget('#javascript:alert(1)')).toBeNull();
    });

    it('rejects auth views to prevent infinite redirect loops', () => {
      expect(sanitizeReturnTarget('#/login')).toBeNull();
      expect(sanitizeReturnTarget('#/register')).toBeNull();
      expect(sanitizeReturnTarget('login')).toBeNull();
      expect(sanitizeReturnTarget('register')).toBeNull();
      expect(sanitizeReturnTarget('#/login/subpath')).toBeNull();
    });

    it('rejects malformed deep links and trailing slashes on deep links', () => {
      expect(sanitizeReturnTarget('#/notes/note-123/')).toBeNull();
      expect(sanitizeReturnTarget('#/notes/note-123//')).toBeNull();
      expect(sanitizeReturnTarget('#/notes/note-123/extra')).toBeNull();
      // Top-level views normalize trailing slashes safely
      expect(sanitizeReturnTarget('#/notes/')).toBe('#/notes');
      expect(sanitizeReturnTarget('#/notes///')).toBe('#/notes');
    });

    it('rejects empty, null, and non-string inputs safely', () => {
      expect(sanitizeReturnTarget('')).toBeNull();
      expect(sanitizeReturnTarget(null)).toBeNull();
      expect(sanitizeReturnTarget(undefined)).toBeNull();
      expect(sanitizeReturnTarget('#')).toBeNull();
      expect(sanitizeReturnTarget('###')).toBeNull();
    });
  });

  describe('Exactly-Once Return Target Consumption', () => {
    it('consumes return target exactly once and resets to null', () => {
      const { result } = renderHook(() => useNavigation(), {
        wrapper: ({ children }) => (
          <NavigationProvider initialHash="#/notes">{children}</NavigationProvider>
        ),
      });

      expect(result.current.returnTarget).toBeNull();

      // Set target
      act(() => {
        result.current.setReturnTarget('#/notes/note-99');
      });
      expect(result.current.returnTarget).toBe('#/notes/note-99');

      // Consume target once
      let consumed: string | null = null;
      act(() => {
        consumed = result.current.consumeReturnTarget();
      });
      expect(consumed).toBe('#/notes/note-99');
      expect(result.current.returnTarget).toBeNull();

      // Consume again -> must be null (cannot replay)
      let secondConsumed: string | null = 'not-null';
      act(() => {
        secondConsumed = result.current.consumeReturnTarget();
      });
      expect(secondConsumed).toBeNull();
    });
  });
});
