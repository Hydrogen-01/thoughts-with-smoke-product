import { describe, it, expect } from 'vitest';
import { parseHash } from '../AppRouter';

describe('AppRouter Hash Parser & Navigation Suite', () => {
  it('parses empty or root hash as notes view', () => {
    expect(parseHash('')).toEqual({ view: 'notes', noteId: null, rawHash: '' });
    expect(parseHash('#')).toEqual({ view: 'notes', noteId: null, rawHash: '#' });
    expect(parseHash('#/')).toEqual({ view: 'notes', noteId: null, rawHash: '#/' });
  });

  it('parses standard views correctly', () => {
    expect(parseHash('#/notes')).toEqual({ view: 'notes', noteId: null, rawHash: '#/notes' });
    expect(parseHash('#/pinned')).toEqual({ view: 'pinned', noteId: null, rawHash: '#/pinned' });
    expect(parseHash('#/archive')).toEqual({ view: 'archive', noteId: null, rawHash: '#/archive' });
    expect(parseHash('#/trash')).toEqual({ view: 'trash', noteId: null, rawHash: '#/trash' });
    expect(parseHash('#/login')).toEqual({ view: 'login', noteId: null, rawHash: '#/login' });
    expect(parseHash('#/register')).toEqual({ view: 'register', noteId: null, rawHash: '#/register' });
  });

  it('parses plain deep-link note IDs correctly', () => {
    const res = parseHash('#/notes/note_abc_123');
    expect(res.view).toBe('notes');
    expect(res.noteId).toBe('note_abc_123');
  });

  it('safely decodes URI-encoded note IDs', () => {
    // Spaces, hashes, question marks, and encoded slashes
    expect(parseHash('#/notes/note%20with%20spaces')).toEqual({
      view: 'notes',
      noteId: 'note with spaces',
      rawHash: '#/notes/note%20with%20spaces',
    });
    expect(parseHash('#/notes/spec%23tag%3Fquery')).toEqual({
      view: 'notes',
      noteId: 'spec#tag?query',
      rawHash: '#/notes/spec%23tag%3Fquery',
    });
    expect(parseHash('#/notes/nested%2Fsegment')).toEqual({
      view: 'notes',
      noteId: 'nested/segment',
      rawHash: '#/notes/nested%2Fsegment',
    });
  });

  it('correctly validates trailing slashes in note deep links', () => {
    // Valid deep link without trailing slash
    expect(parseHash('#/notes/note-123')).toEqual({
      view: 'notes',
      noteId: 'note-123',
      rawHash: '#/notes/note-123',
    });

    // Rejected deep link with single trailing slash
    expect(parseHash('#/notes/note-123/')).toEqual({
      view: 'notes',
      noteId: null,
      rawHash: '#/notes/note-123/',
    });

    // Rejected deep link with multiple trailing slashes
    expect(parseHash('#/notes/note-123//')).toEqual({
      view: 'notes',
      noteId: null,
      rawHash: '#/notes/note-123//',
    });

    // Notes listing with trailing slash safely resolves to notes listing
    expect(parseHash('#/notes/')).toEqual({
      view: 'notes',
      noteId: null,
      rawHash: '#/notes/',
    });

    // Notes listing with multiple trailing slashes safely resolves to notes listing
    expect(parseHash('#/notes//')).toEqual({
      view: 'notes',
      noteId: null,
      rawHash: '#/notes//',
    });

    // Encoded IDs with trailing slashes are also rejected
    expect(parseHash('#/notes/note%20123/')).toEqual({
      view: 'notes',
      noteId: null,
      rawHash: '#/notes/note%20123/',
    });
  });

  it('handles malformed URI percent encoding without throwing', () => {
    // Truncated multi-byte UTF-8 percent-sequence
    expect(() => parseHash('#/notes/%E0%A4%A')).not.toThrow();
    expect(parseHash('#/notes/%E0%A4%A')).toEqual({
      view: 'notes',
      noteId: null,
      rawHash: '#/notes/%E0%A4%A',
    });

    // Invalid hex sequence
    expect(() => parseHash('#/notes/%ZZ')).not.toThrow();
    expect(parseHash('#/notes/%ZZ')).toEqual({
      view: 'notes',
      noteId: null,
      rawHash: '#/notes/%ZZ',
    });

    // Trailing lone percent
    expect(() => parseHash('#/notes/%')).not.toThrow();
    expect(parseHash('#/notes/%')).toEqual({
      view: 'notes',
      noteId: null,
      rawHash: '#/notes/%',
    });
  });

  it('rejects extra path segments and enforces exactly one note ID segment', () => {
    // Extra sub-paths such as /edit or /versions
    expect(parseHash('#/notes/note-123/edit')).toEqual({
      view: 'notes',
      noteId: null,
      rawHash: '#/notes/note-123/edit',
    });
    expect(parseHash('#/notes/note-123/history/v2')).toEqual({
      view: 'notes',
      noteId: null,
      rawHash: '#/notes/note-123/history/v2',
    });

    // Trailing slash with no ID segment
    expect(parseHash('#/notes/')).toEqual({
      view: 'notes',
      noteId: null,
      rawHash: '#/notes/',
    });
  });

  it('safely normalizes unknown and arbitrary routes to notes view', () => {
    expect(parseHash('#/unknown')).toEqual({
      view: 'notes',
      noteId: null,
      rawHash: '#/unknown',
    });
    expect(parseHash('#/settings/profile')).toEqual({
      view: 'notes',
      noteId: null,
      rawHash: '#/settings/profile',
    });
    expect(parseHash('#///gibberish').view).toBe('notes');
  });
});
