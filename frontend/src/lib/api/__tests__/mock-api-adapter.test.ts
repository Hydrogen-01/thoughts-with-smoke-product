import { describe, it, expect, beforeEach } from 'vitest';
import { MockApiAdapter } from '../mock-api-adapter';
import { MockHealthClient } from '../mock-health-client';
import { MockDatabase } from '../storage/mock-database';
import { MemoryStorageDriver } from '../storage/memory-storage-driver';
import type { StorageDriver } from '../storage/storage-driver.interface';
import { MockAuthClient } from '../../auth/mock-auth-client';
import {
  DEMO_USER_ELENA_ID,
  DEMO_USER_MARCUS_ID,
} from '../storage/seed-data';
import {
  UnauthorizedError,
  NotFoundError,
  ValidationError,
  ConflictError,
} from '../errors';
import { StorageQuotaError } from '../storage/storage-errors';

describe('MockApiAdapter & MockHealthClient', () => {
  let driver: MemoryStorageDriver;
  let db: MockDatabase;
  let authClient: MockAuthClient;
  let adapter: MockApiAdapter;
  let healthClient: MockHealthClient;

  beforeEach(() => {
    driver = new MemoryStorageDriver();
    db = new MockDatabase(driver);
    authClient = new MockAuthClient({ driver });
    adapter = new MockApiAdapter({ db, authClient });
    healthClient = new MockHealthClient();
  });

  // =========================================================================
  // Health Client Verification
  // =========================================================================
  describe('HealthClient', () => {
    it('returns exact documented { status: "ok", timestamp } contract', async () => {
      const health = await healthClient.getHealth();
      expect(health.status).toBe('ok');
      expect(typeof health.timestamp).toBe('string');
      expect(!isNaN(Date.parse(health.timestamp))).toBe(true);
    });
  });

  // =========================================================================
  // 1. Authentication Enforcement across All User-Scoped Methods
  // =========================================================================
  describe('Authentication Enforcement across All User-Scoped Methods', () => {
    it('systematically rejects every user-scoped ApiClient method with 401 UnauthorizedError when unauthenticated', async () => {
      await authClient.signOut();

      // 1. Notes Methods
      await expect(adapter.listNotes()).rejects.toThrow(UnauthorizedError);
      await expect(adapter.getNote('note-1')).rejects.toThrow(UnauthorizedError);
      await expect(adapter.createNote({ title: 'T' })).rejects.toThrow(UnauthorizedError);
      await expect(adapter.updateNote('note-1', { title: 'T' })).rejects.toThrow(UnauthorizedError);
      await expect(adapter.softDeleteNote('note-1')).rejects.toThrow(UnauthorizedError);
      await expect(adapter.restoreNote('note-1')).rejects.toThrow(UnauthorizedError);
      await expect(adapter.permanentDeleteNote('note-1')).rejects.toThrow(UnauthorizedError);
      await expect(adapter.pinNote('note-1')).rejects.toThrow(UnauthorizedError);
      await expect(adapter.unpinNote('note-1')).rejects.toThrow(UnauthorizedError);
      await expect(adapter.archiveNote('note-1')).rejects.toThrow(UnauthorizedError);
      await expect(adapter.unarchiveNote('note-1')).rejects.toThrow(UnauthorizedError);

      // 2. Category Methods
      await expect(adapter.listCategories()).rejects.toThrow(UnauthorizedError);
      await expect(adapter.createCategory({ name: 'C' })).rejects.toThrow(UnauthorizedError);
      await expect(adapter.updateCategory('cat-1', { name: 'C' })).rejects.toThrow(UnauthorizedError);
      await expect(adapter.deleteCategory('cat-1')).rejects.toThrow(UnauthorizedError);

      // 3. Tag Methods
      await expect(adapter.listTags()).rejects.toThrow(UnauthorizedError);
      await expect(adapter.createTag({ name: 'Tag' })).rejects.toThrow(UnauthorizedError);
      await expect(adapter.updateTag('tag-1', { name: 'Tag' })).rejects.toThrow(UnauthorizedError);
      await expect(adapter.deleteTag('tag-1')).rejects.toThrow(UnauthorizedError);
      await expect(adapter.addTagToNote('note-1', 'tag-1')).rejects.toThrow(UnauthorizedError);
      await expect(adapter.removeTagFromNote('note-1', 'tag-1')).rejects.toThrow(UnauthorizedError);

      // 4. Checklist Methods
      await expect(adapter.listChecklistItems('note-1')).rejects.toThrow(UnauthorizedError);
      await expect(adapter.createChecklistItem('note-1', { text: 'Item' })).rejects.toThrow(UnauthorizedError);
      await expect(adapter.updateChecklistItem('note-1', 'item-1', { text: 'Item' })).rejects.toThrow(UnauthorizedError);
      await expect(adapter.deleteChecklistItem('note-1', 'item-1')).rejects.toThrow(UnauthorizedError);
      await expect(adapter.reorderChecklistItems('note-1', { item_ids: ['item-1'] })).rejects.toThrow(UnauthorizedError);
    });

    it('safeguard: rejects API requests with 401 UnauthorizedError when session is expired', async () => {
      // Inject an expired session into authClient
      authClient.setMockSession({
        user: {
          id: DEMO_USER_ELENA_ID,
          email: 'elena.rostova@example.com',
          display_name: 'Elena Rostova',
          avatar_url: null,
        },
        access_token: 'mock-access-token-expired',
        expires_at: Math.floor(Date.now() / 1000) - 50,
      });

      await expect(adapter.listNotes()).rejects.toThrow(UnauthorizedError);
      await expect(adapter.createNote({ title: 'Expired Session Note' })).rejects.toThrow(
        UnauthorizedError
      );
      await expect(adapter.listCategories()).rejects.toThrow(UnauthorizedError);
      await expect(adapter.listTags()).rejects.toThrow(UnauthorizedError);
    });
  });

  // =========================================================================
  // 2. Notes CRUD, Lifecycle & Keyset Pagination
  // =========================================================================
  describe('Notes CRUD, Lifecycle & Keyset Pagination', () => {
    it('creates and retrieves a text note with hydrated relations', async () => {
      // Elena creates a new note
      const created = await adapter.createNote({
        title: 'Deep Architecture Reflection',
        content: 'Calm systems require rigorous invariants.',
        note_type: 'text',
      });

      expect(created.id).toBeDefined();
      expect(created.owner_id).toBe(DEMO_USER_ELENA_ID);
      expect(created.title).toBe('Deep Architecture Reflection');
      expect(created.content).toBe('Calm systems require rigorous invariants.');
      expect(created.note_type).toBe('text');
      expect(created.is_pinned).toBe(false);
      expect(created.is_archived).toBe(false);
      expect(created.deleted_at).toBeNull();
      expect(created.tags).toEqual([]);
      expect(created.checklist_items).toEqual([]);

      // Retrieve via getNote
      const retrieved = await adapter.getNote(created.id);
      expect(retrieved).toEqual(created);
    });

    it('normalizes empty or whitespace title to safe default "Untitled Note"', async () => {
      const note = await adapter.createNote({
        title: '   ',
        content: 'Content with empty title',
      });
      expect(note.title).toBe('Untitled Note');
    });

    it('updates note properties and stamps updated_at timestamp', async () => {
      const note = await adapter.createNote({ title: 'Initial Title', content: 'Initial Content' });
      const initialUpdatedAt = note.updated_at;

      // Small tick
      await new Promise((r) => setTimeout(r, 5));

      const updated = await adapter.updateNote(note.id, {
        title: 'Revised Title',
        content: 'Updated Content',
      });

      expect(updated.title).toBe('Revised Title');
      expect(updated.content).toBe('Updated Content');
      expect(Date.parse(updated.updated_at)).toBeGreaterThanOrEqual(Date.parse(initialUpdatedAt));
    });

    it('toggles pinned and archived states via dedicated endpoints', async () => {
      const note = await adapter.createNote({ title: 'Important Idea' });

      // Pin
      const pinned = await adapter.pinNote(note.id);
      expect(pinned.is_pinned).toBe(true);

      // Unpin
      const unpinned = await adapter.unpinNote(note.id);
      expect(unpinned.is_pinned).toBe(false);

      // Archive
      const archived = await adapter.archiveNote(note.id);
      expect(archived.is_archived).toBe(true);

      // Unarchive
      const unarchived = await adapter.unarchiveNote(note.id);
      expect(unarchived.is_archived).toBe(false);
    });

    it('supports soft deletion, trash recovery, and permanent deletion', async () => {
      const note = await adapter.createNote({ title: 'Temporary Note' });

      // Soft delete
      const trashed = await adapter.softDeleteNote(note.id);
      expect(trashed.deleted_at).not.toBeNull();

      // Attempting to update a trashed note must fail with ValidationError
      await expect(
        adapter.updateNote(note.id, { title: 'Illegal Update' })
      ).rejects.toThrow(ValidationError);

      // Restore from trash
      const restored = await adapter.restoreNote(note.id);
      expect(restored.deleted_at).toBeNull();

      // Permanent delete
      await adapter.permanentDeleteNote(note.id);

      // Should no longer exist
      await expect(adapter.getNote(note.id)).rejects.toThrow(NotFoundError);
    });

    it('performs keyset pagination with cursor and respects limit bounds', async () => {
      // Clear notes to isolate pagination test
      db.mutate((draft) => {
        draft.notes = [];
        draft.note_tags = [];
        draft.checklist_items = [];
      });

      for (let i = 1; i <= 5; i++) {
        await adapter.createNote({
          title: `Note ${i}`,
          content: `Content ${i}`,
        });
        await new Promise((r) => setTimeout(r, 2));
      }

      // Page 1: limit 2
      const page1 = await adapter.listNotes({ limit: 2 });
      expect(page1.items).toHaveLength(2);
      expect(page1.has_more).toBe(true);
      expect(page1.next_cursor).not.toBeNull();
      expect(page1.total_count).toBe(5);

      // Page 2: limit 2 with cursor from Page 1
      const page2 = await adapter.listNotes({
        limit: 2,
        cursor: page1.next_cursor,
      });
      expect(page2.items).toHaveLength(2);
      expect(page2.has_more).toBe(true);
      expect(page2.next_cursor).not.toBeNull();

      // Verify no overlap between page 1 and page 2
      const page1Ids = new Set(page1.items.map((n) => n.id));
      for (const item of page2.items) {
        expect(page1Ids.has(item.id)).toBe(false);
      }

      // Page 3: final item
      const page3 = await adapter.listNotes({
        limit: 2,
        cursor: page2.next_cursor,
      });
      expect(page3.items).toHaveLength(1);
      expect(page3.has_more).toBe(false);
      expect(page3.next_cursor).toBeNull();
    });

    it('rejects malformed cursor format with 400 ValidationError', async () => {
      await expect(
        adapter.listNotes({ cursor: 'invalid-non-base64-cursor!' })
      ).rejects.toThrow(ValidationError);
    });
  });

  // =========================================================================
  // 3. Multi-User Isolation & Security Boundaries
  // =========================================================================
  describe('Multi-User Isolation & Security Boundaries', () => {
    it('prevents Elena from accessing, mutating or deleting Marcus notes (returns 404 NotFoundError)', async () => {
      // Elena is active user. Attempt to get Marcus's seed note
      const marcusNoteId = '30000000-0000-0000-0000-000000000006'; // Marcus's FastAPI note

      // Get -> 404
      await expect(adapter.getNote(marcusNoteId)).rejects.toThrow(NotFoundError);

      // Update -> 404
      await expect(
        adapter.updateNote(marcusNoteId, { title: 'Hacked Title' })
      ).rejects.toThrow(NotFoundError);

      // Soft delete -> 404
      await expect(adapter.softDeleteNote(marcusNoteId)).rejects.toThrow(NotFoundError);

      // Permanent delete -> 404
      await expect(adapter.permanentDeleteNote(marcusNoteId)).rejects.toThrow(NotFoundError);
    });

    it('rejects cross-owner category or tag association', async () => {
      // Marcus's category
      const marcusCategoryId = '10000000-0000-0000-0000-000000000003';
      // Marcus's tag
      const marcusTagId = '20000000-0000-0000-0000-000000000004';

      // Elena attempts to create note with Marcus's category
      await expect(
        adapter.createNote({
          title: 'Illegal Note',
          category_id: marcusCategoryId,
        })
      ).rejects.toThrow(NotFoundError);

      // Elena attempts to create note with Marcus's tag
      await expect(
        adapter.createNote({
          title: 'Illegal Note',
          tag_ids: [marcusTagId],
        })
      ).rejects.toThrow(NotFoundError);

      // Elena creates valid note, then tries to attach Marcus's tag
      const elenaNote = await adapter.createNote({ title: 'Elena Note' });
      await expect(
        adapter.addTagToNote(elenaNote.id, marcusTagId)
      ).rejects.toThrow(NotFoundError);
    });

    it('prevents Elena from accessing, mutating or deleting Marcus categories and tags (returns 404 NotFoundError)', async () => {
      const marcusCategoryId = '10000000-0000-0000-0000-000000000003';
      const marcusTagId = '20000000-0000-0000-0000-000000000004';

      // Category mutations -> 404
      await expect(
        adapter.updateCategory(marcusCategoryId, { name: 'Hacked Cat' })
      ).rejects.toThrow(NotFoundError);
      await expect(adapter.deleteCategory(marcusCategoryId)).rejects.toThrow(NotFoundError);

      // Tag mutations -> 404
      await expect(
        adapter.updateTag(marcusTagId, { name: 'hacked-tag' })
      ).rejects.toThrow(NotFoundError);
      await expect(adapter.deleteTag(marcusTagId)).rejects.toThrow(NotFoundError);
    });

    it('prevents Elena from accessing Marcus checklist items by guessing IDs (returns 404 NotFoundError)', async () => {
      const marcusNoteId = '30000000-0000-0000-0000-000000000007'; // Marcus checklist note
      const marcusItemId = '40000000-0000-0000-0000-000000000004'; // Marcus checklist item

      // Elena attempts to list checklist items on Marcus's note -> 404
      await expect(adapter.listChecklistItems(marcusNoteId)).rejects.toThrow(NotFoundError);

      // Elena attempts to add checklist item to Marcus's note -> 404
      await expect(
        adapter.createChecklistItem(marcusNoteId, { text: 'Injected Item' })
      ).rejects.toThrow(NotFoundError);

      // Elena creates her own checklist note
      const elenaNote = await adapter.createNote({
        title: 'Elena Checklist',
        note_type: 'checklist',
      });

      // Elena attempts to update her note using Marcus's item ID -> 404
      await expect(
        adapter.updateChecklistItem(elenaNote.id, marcusItemId, { text: 'Hijacked' })
      ).rejects.toThrow(NotFoundError);

      // Elena attempts to delete Marcus's item from her note -> 404
      await expect(
        adapter.deleteChecklistItem(elenaNote.id, marcusItemId)
      ).rejects.toThrow(NotFoundError);
    });

    it('produces identical 404 NotFoundError responses for nonexistent vs foreign-owned IDs', async () => {
      const nonExistentId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
      const foreignMarcusNoteId = '30000000-0000-0000-0000-000000000006';

      // Both must throw NotFoundError with no leakage of resource existence
      await expect(adapter.getNote(nonExistentId)).rejects.toThrow(NotFoundError);
      await expect(adapter.getNote(foreignMarcusNoteId)).rejects.toThrow(NotFoundError);
    });

    it('isolates note lists completely between users', async () => {
      const elenaNotes = await adapter.listNotes();
      for (const note of elenaNotes.items) {
        expect(note.owner_id).toBe(DEMO_USER_ELENA_ID);
      }

      // Switch to Marcus
      await authClient.switchUser(DEMO_USER_MARCUS_ID);

      const marcusNotes = await adapter.listNotes();
      expect(marcusNotes.items.length).toBeGreaterThan(0);
      for (const note of marcusNotes.items) {
        expect(note.owner_id).toBe(DEMO_USER_MARCUS_ID);
      }
    });
  });

  // =========================================================================
  // 4. Search and Multi-Factor Filtering
  // =========================================================================
  describe('Search and Multi-Factor Filtering', () => {
    it('performs case-insensitive substring search on title and content', async () => {
      // Elena has seed notes containing "typography" and "editorial"
      const searchResult = await adapter.listNotes({ query: 'typography' });
      expect(searchResult.items.length).toBeGreaterThan(0);
      for (const item of searchResult.items) {
        const matches =
          item.title.toLowerCase().includes('typography') ||
          item.content.toLowerCase().includes('typography');
        expect(matches).toBe(true);
      }
    });

    it('filters by archived and trashed states accurately', async () => {
      // Elena creates active, archived, and trashed notes
      const active = await adapter.createNote({ title: 'Active Note' });
      const archived = await adapter.createNote({ title: 'Archived Note' });
      await adapter.archiveNote(archived.id);
      const trashed = await adapter.createNote({ title: 'Trashed Note' });
      await adapter.softDeleteNote(trashed.id);

      // Active notes list (default)
      const activeList = await adapter.listNotes({ query: 'Note' });
      const activeIds = activeList.items.map((n) => n.id);
      expect(activeIds).toContain(active.id);
      expect(activeIds).not.toContain(archived.id);
      expect(activeIds).not.toContain(trashed.id);

      // Archived notes list
      const archivedList = await adapter.listNotes({ archived: true, query: 'Note' });
      const archivedIds = archivedList.items.map((n) => n.id);
      expect(archivedIds).toContain(archived.id);
      expect(archivedIds).not.toContain(active.id);
      expect(archivedIds).not.toContain(trashed.id);

      // Trashed notes list
      const trashedList = await adapter.listNotes({ trashed: true, query: 'Note' });
      const trashedIds = trashedList.items.map((n) => n.id);
      expect(trashedIds).toContain(trashed.id);
      expect(trashedIds).not.toContain(active.id);
      expect(trashedIds).not.toContain(archived.id);
    });

    it('filters by category_id (including uncategorized null filter)', async () => {
      const cat = await adapter.createCategory({ name: 'Special Category' });
      const categorized = await adapter.createNote({
        title: 'Categorized Note',
        category_id: cat.id,
      });
      const uncategorized = await adapter.createNote({
        title: 'Uncategorized Note',
        category_id: null,
      });

      // Filter by category ID
      const catList = await adapter.listNotes({ category_id: cat.id });
      expect(catList.items.some((n) => n.id === categorized.id)).toBe(true);
      expect(catList.items.some((n) => n.id === uncategorized.id)).toBe(false);

      // Filter by null (uncategorized only)
      const uncatList = await adapter.listNotes({ category_id: null });
      expect(uncatList.items.some((n) => n.id === uncategorized.id)).toBe(true);
      expect(uncatList.items.some((n) => n.id === categorized.id)).toBe(false);
    });

    it('filters by pinned: true vs pinned: false', async () => {
      const pinned = await adapter.createNote({ title: 'Pinned Note' });
      await adapter.pinNote(pinned.id);
      const unpinned = await adapter.createNote({ title: 'Unpinned Note' });

      const pinnedList = await adapter.listNotes({ pinned: true, query: 'Note' });
      expect(pinnedList.items.some((n) => n.id === pinned.id)).toBe(true);
      expect(pinnedList.items.some((n) => n.id === unpinned.id)).toBe(false);

      const unpinnedList = await adapter.listNotes({ pinned: false, query: 'Note' });
      expect(unpinnedList.items.some((n) => n.id === unpinned.id)).toBe(true);
      expect(unpinnedList.items.some((n) => n.id === pinned.id)).toBe(false);
    });

    it('filters by tag_id and supports combined multi-factor filtering', async () => {
      const cat = await adapter.createCategory({ name: 'Sprint Category' });
      const tag = await adapter.createTag({ name: 'sprint-tag' });

      // Match target: pinned, in cat, with tag
      const matchNote = await adapter.createNote({
        title: 'Target Sprint Note',
        category_id: cat.id,
      });
      await adapter.pinNote(matchNote.id);
      await adapter.addTagToNote(matchNote.id, tag.id);

      // Non-matching notes
      const unpinnedInCat = await adapter.createNote({
        title: 'Unpinned In Cat Note',
        category_id: cat.id,
      });
      await adapter.addTagToNote(unpinnedInCat.id, tag.id);

      // Filter by tag_id alone
      const tagList = await adapter.listNotes({ tag_id: tag.id });
      expect(tagList.items.some((n) => n.id === matchNote.id)).toBe(true);
      expect(tagList.items.some((n) => n.id === unpinnedInCat.id)).toBe(true);

      // Combined filter: pinned + category_id + tag_id
      const combined = await adapter.listNotes({
        pinned: true,
        category_id: cat.id,
        tag_id: tag.id,
      });
      expect(combined.items).toHaveLength(1);
      expect(combined.items[0].id).toBe(matchNote.id);
    });

    it('safeguard: filtering never exposes records owned by another user', async () => {
      // Marcus has notes with title containing "FastAPI" and "Postgres"
      const elenaSearch = await adapter.listNotes({ query: 'FastAPI' });
      expect(elenaSearch.items).toHaveLength(0);

      // Marcus category ID filter by Elena returns empty
      const elenaMarcusCatSearch = await adapter.listNotes({
        category_id: '10000000-0000-0000-0000-000000000003',
      });
      expect(elenaMarcusCatSearch.items).toHaveLength(0);
    });
  });

  // =========================================================================
  // 5. Categories Operations
  // =========================================================================
  describe('Categories Operations', () => {
    it('creates, lists, updates, and deletes categories with unique name validation', async () => {
      const cat = await adapter.createCategory({ name: 'Personal Reflections', color: '#123456' });
      expect(cat.name).toBe('Personal Reflections');

      // Duplicate name for same user must throw 409 ConflictError
      await expect(
        adapter.createCategory({ name: 'personal reflections' })
      ).rejects.toThrow(ConflictError);

      // Switch user to Marcus; Marcus can create category with the same name
      await authClient.switchUser(DEMO_USER_MARCUS_ID);
      const marcusCat = await adapter.createCategory({ name: 'Personal Reflections' });
      expect(marcusCat.owner_id).toBe(DEMO_USER_MARCUS_ID);

      // Switch back to Elena
      await authClient.switchUser(DEMO_USER_ELENA_ID);

      // Update category
      const updated = await adapter.updateCategory(cat.id, { color: '#654321' });
      expect(updated.color).toBe('#654321');

      // Delete category nullifies category_id on notes
      const note = await adapter.createNote({ title: 'Linked Note', category_id: cat.id });
      expect(note.category?.id).toBe(cat.id);

      await adapter.deleteCategory(cat.id);

      const noteAfter = await adapter.getNote(note.id);
      expect(noteAfter.category_id).toBeNull();
      expect(noteAfter.category).toBeNull();
    });
  });

  // =========================================================================
  // 6. Tags Operations
  // =========================================================================
  describe('Tags Operations', () => {
    it('creates, lists, updates, and deletes tags cascading to note associations', async () => {
      const tag = await adapter.createTag({ name: 'urgent-review' });
      expect(tag.name).toBe('urgent-review');

      // Duplicate tag name throws ConflictError
      await expect(adapter.createTag({ name: 'URGENT-REVIEW' })).rejects.toThrow(
        ConflictError
      );

      // Associate with note
      const note = await adapter.createNote({ title: 'Tagged Note' });
      const tagged = await adapter.addTagToNote(note.id, tag.id);
      expect(tagged.tags?.some((t) => t.id === tag.id)).toBe(true);

      // Update tag name
      const updatedTag = await adapter.updateTag(tag.id, { name: 'critical-review' });
      expect(updatedTag.name).toBe('critical-review');

      // Remove tag from note
      const removed = await adapter.removeTagFromNote(note.id, tag.id);
      expect(removed.tags?.some((t) => t.id === tag.id)).toBe(false);

      // Delete tag removes it completely
      await adapter.deleteTag(tag.id);
      await expect(adapter.addTagToNote(note.id, tag.id)).rejects.toThrow(NotFoundError);
    });
  });

  // =========================================================================
  // 7. Checklist Items Operations
  // =========================================================================
  describe('Checklist Items Operations', () => {
    it('manages checklist items lifecycle and supports reordering', async () => {
      const note = await adapter.createNote({
        title: 'Sprint Checklist',
        note_type: 'checklist',
      });

      // Add 3 items
      const item1 = await adapter.createChecklistItem(note.id, { text: 'Task 1' });
      const item2 = await adapter.createChecklistItem(note.id, { text: 'Task 2' });
      const item3 = await adapter.createChecklistItem(note.id, { text: 'Task 3' });

      expect(item1.position).toBe(0);
      expect(item2.position).toBe(1);
      expect(item3.position).toBe(2);

      // Toggle item completion
      const completed = await adapter.updateChecklistItem(note.id, item2.id, {
        is_completed: true,
      });
      expect(completed.is_completed).toBe(true);

      // Reorder items: item3, item1, item2
      const reordered = await adapter.reorderChecklistItems(note.id, {
        item_ids: [item3.id, item1.id, item2.id],
      });

      expect(reordered[0].id).toBe(item3.id);
      expect(reordered[0].position).toBe(0);
      expect(reordered[1].id).toBe(item1.id);
      expect(reordered[1].position).toBe(1);
      expect(reordered[2].id).toBe(item2.id);
      expect(reordered[2].position).toBe(2);

      // Delete item
      await adapter.deleteChecklistItem(note.id, item1.id);
      const remaining = await adapter.listChecklistItems(note.id);
      expect(remaining).toHaveLength(2);
      expect(remaining.some((ci) => ci.id === item1.id)).toBe(false);
    });

    it('rejects invalid reorder payloads with 400 ValidationError', async () => {
      const note = await adapter.createNote({ title: 'List Note', note_type: 'checklist' });
      const item1 = await adapter.createChecklistItem(note.id, { text: 'Item 1' });

      // Missing item IDs in reorder request
      await expect(
        adapter.reorderChecklistItems(note.id, { item_ids: [] })
      ).rejects.toThrow(ValidationError);

      // Foreign item ID
      await expect(
        adapter.reorderChecklistItems(note.id, {
          item_ids: [item1.id, 'foreign-or-nonexistent-id'],
        })
      ).rejects.toThrow(ValidationError);
    });

    it('safeguard: rejects reordering with duplicate checklist item IDs and leaves positions unchanged', async () => {
      const note = await adapter.createNote({ title: 'List Note', note_type: 'checklist' });
      const item1 = await adapter.createChecklistItem(note.id, { text: 'Item 1' });
      const item2 = await adapter.createChecklistItem(note.id, { text: 'Item 2' });

      // Duplicate item1.id
      await expect(
        adapter.reorderChecklistItems(note.id, { item_ids: [item1.id, item1.id] })
      ).rejects.toThrow(ValidationError);

      // Verify original positions remain intact (item1: 0, item2: 1)
      const items = await adapter.listChecklistItems(note.id);
      expect(items[0].id).toBe(item1.id);
      expect(items[0].position).toBe(0);
      expect(items[1].id).toBe(item2.id);
      expect(items[1].position).toBe(1);
    });

    it('safeguard: deleting an item preserves sequential positions 0, 1, 2...', async () => {
      const note = await adapter.createNote({ title: 'Sequence Note', note_type: 'checklist' });
      const i0 = await adapter.createChecklistItem(note.id, { text: 'Item 0' });
      const i1 = await adapter.createChecklistItem(note.id, { text: 'Item 1' });
      const i2 = await adapter.createChecklistItem(note.id, { text: 'Item 2' });

      // Delete middle item i1
      await adapter.deleteChecklistItem(note.id, i1.id);

      const remaining = await adapter.listChecklistItems(note.id);
      expect(remaining).toHaveLength(2);
      expect(remaining[0].id).toBe(i0.id);
      expect(remaining[0].position).toBe(0);
      expect(remaining[1].id).toBe(i2.id);
      expect(remaining[1].position).toBe(1); // Re-sequenced to 1 from 2!
    });
  });

  // =========================================================================
  // 8. Storage Quota & Persistence Failure Safeguards
  // =========================================================================
  describe('Storage Failure Safeguards', () => {
    it('surfaces persistent storage quota failures cleanly without corrupting in-memory state', async () => {
      // Create throwing driver for mutation
      let shouldThrow = false;
      const throwingDriver: StorageDriver = {
        isPersistent: true,
        getStatus: () => driver.getStatus(),
        getItem: (k: string) => driver.getItem(k),
        setItem: (k: string, v: string) => {
          if (shouldThrow && k.includes('mock-db')) {
            const quotaErr = new Error('Quota exceeded');
            quotaErr.name = 'QuotaExceededError';
            throw new StorageQuotaError('Disk quota reached', quotaErr);
          }
          driver.setItem(k, v);
        },
        removeItem: (k: string) => driver.removeItem(k),
        clear: () => driver.clear(),
      };

      const failingDb = new MockDatabase(throwingDriver);
      const failingAdapter = new MockApiAdapter({ db: failingDb, authClient });

      const note = await failingAdapter.createNote({ title: 'Before Quota Note' });
      expect(note.title).toBe('Before Quota Note');

      // Trigger quota error on next mutation
      shouldThrow = true;
      await expect(
        failingAdapter.createNote({ title: 'Failing Note' })
      ).rejects.toThrow(StorageQuotaError);

      // State remains consistent: Before Quota Note is intact
      shouldThrow = false;
      const noteCheck = await failingAdapter.getNote(note.id);
      expect(noteCheck.title).toBe('Before Quota Note');

      // Test updateNote rollback on storage failure
      shouldThrow = true;
      await expect(
        failingAdapter.updateNote(note.id, { title: 'Corrupted Update' })
      ).rejects.toThrow(StorageQuotaError);

      shouldThrow = false;
      const noteCheckAfterFailedUpdate = await failingAdapter.getNote(note.id);
      expect(noteCheckAfterFailedUpdate.title).toBe('Before Quota Note');

      // Test createCategory rollback on storage failure
      shouldThrow = true;
      await expect(
        failingAdapter.createCategory({ name: 'Failing Category' })
      ).rejects.toThrow(StorageQuotaError);

      shouldThrow = false;
      const categories = await failingAdapter.listCategories();
      expect(categories.some((c) => c.name === 'Failing Category')).toBe(false);

      // Test createTag rollback on storage failure
      shouldThrow = true;
      await expect(
        failingAdapter.createTag({ name: 'failing-tag' })
      ).rejects.toThrow(StorageQuotaError);

      shouldThrow = false;
      const tags = await failingAdapter.listTags();
      expect(tags.some((t) => t.name === 'failing-tag')).toBe(false);

      // Test createChecklistItem rollback on storage failure
      const checklistNote = await failingAdapter.createNote({
        title: 'Checklist Note',
        note_type: 'checklist',
      });

      shouldThrow = true;
      await expect(
        failingAdapter.createChecklistItem(checklistNote.id, { text: 'Failing Checklist Item' })
      ).rejects.toThrow(StorageQuotaError);

      shouldThrow = false;
      const items = await failingAdapter.listChecklistItems(checklistNote.id);
      expect(items.some((i) => i.text === 'Failing Checklist Item')).toBe(false);
    });
  });
});
