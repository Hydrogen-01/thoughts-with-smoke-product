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

  it('parses deep-link note IDs correctly', () => {
    const res = parseHash('#/notes/note_abc_123');
    expect(res.view).toBe('notes');
    expect(res.noteId).toBe('note_abc_123');
  });

  it('safely normalizes unrecognized and malformed routes to notes view', () => {
    expect(parseHash('#/unknown/path').view).toBe('notes');
    expect(parseHash('#///gibberish').view).toBe('notes');
  });
});
