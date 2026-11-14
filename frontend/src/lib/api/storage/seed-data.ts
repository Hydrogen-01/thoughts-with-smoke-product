import type { MockDatabaseState } from './mock-database.schema';
import { CURRENT_SCHEMA_VERSION } from './mock-database.schema';
import type { AuthUser } from '@/lib/auth/types';

/**
 * Deterministic UUIDs and identities for the documented mock demo users.
 * Strictly isolates user ownership in seed fixtures.
 */
export const DEMO_USER_ELENA_ID = '00000000-0000-0000-0000-000000000001';
export const DEMO_USER_MARCUS_ID = '00000000-0000-0000-0000-000000000002';

export const DEMO_USERS: Record<string, AuthUser> = {
  [DEMO_USER_ELENA_ID]: {
    id: DEMO_USER_ELENA_ID,
    email: 'elena.rostova@example.com',
    display_name: 'Elena Rostova',
    avatar_url: null,
  },
  [DEMO_USER_MARCUS_ID]: {
    id: DEMO_USER_MARCUS_ID,
    email: 'marcus.vance@example.com',
    display_name: 'Marcus Vance',
    avatar_url: null,
  },
};

/**
 * Static baseline seed fixture template.
 * Deep-cloned by `createInitialSeedData()` to prevent accidental state mutation.
 */
const SEED_DATABASE_TEMPLATE: MockDatabaseState = {
  version: CURRENT_SCHEMA_VERSION,

  categories: [
    // Elena's Categories
    {
      id: '10000000-0000-0000-0000-000000000001',
      owner_id: DEMO_USER_ELENA_ID,
      name: 'Architecture',
      color: '#F48037', // Brand Flame
      created_at: '2026-11-01T09:00:00.000Z',
      updated_at: '2026-11-01T09:00:00.000Z',
    },
    {
      id: '10000000-0000-0000-0000-000000000002',
      owner_id: DEMO_USER_ELENA_ID,
      name: 'Reflections',
      color: '#5E6064', // Smoke Grey
      created_at: '2026-11-01T09:15:00.000Z',
      updated_at: '2026-11-01T09:15:00.000Z',
    },

    // Marcus's Categories
    {
      id: '10000000-0000-0000-0000-000000000003',
      owner_id: DEMO_USER_MARCUS_ID,
      name: 'Engineering',
      color: '#212121', // Charcoal
      created_at: '2026-11-01T12:00:00.000Z',
      updated_at: '2026-11-01T12:00:00.000Z',
    },
    {
      id: '10000000-0000-0000-0000-000000000004',
      owner_id: DEMO_USER_MARCUS_ID,
      name: 'Ideas',
      color: '#F48037', // Brand Flame
      created_at: '2026-11-01T12:15:00.000Z',
      updated_at: '2026-11-01T12:15:00.000Z',
    },
  ],

  // Canonical Tag entities: created_at only (no updated_at per docs/DATABASE_AND_API.md)
  tags: [
    // Elena's Tags
    {
      id: '20000000-0000-0000-0000-000000000001',
      owner_id: DEMO_USER_ELENA_ID,
      name: 'deep-work',
      created_at: '2026-11-01T09:30:00.000Z',
    },
    {
      id: '20000000-0000-0000-0000-000000000002',
      owner_id: DEMO_USER_ELENA_ID,
      name: 'track-a',
      created_at: '2026-11-01T09:35:00.000Z',
    },
    {
      id: '20000000-0000-0000-0000-000000000003',
      owner_id: DEMO_USER_ELENA_ID,
      name: 'reading',
      created_at: '2026-11-01T09:40:00.000Z',
    },

    // Marcus's Tags
    {
      id: '20000000-0000-0000-0000-000000000004',
      owner_id: DEMO_USER_MARCUS_ID,
      name: 'backend',
      created_at: '2026-11-01T12:30:00.000Z',
    },
    {
      id: '20000000-0000-0000-0000-000000000005',
      owner_id: DEMO_USER_MARCUS_ID,
      name: 'fastapi',
      created_at: '2026-11-01T12:35:00.000Z',
    },
  ],

  notes: [
    // Elena's Notes
    {
      id: '30000000-0000-0000-0000-000000000001',
      owner_id: DEMO_USER_ELENA_ID,
      title: 'System Principles & Calm Editorial Philosophy',
      content:
        'Thoughts with Smoke emphasizes intentional, calm knowledge curation. Focus on clarity, typography, and unhurried craftsmanship.',
      note_type: 'text',
      category_id: '10000000-0000-0000-0000-000000000001',
      is_pinned: true,
      is_archived: false,
      deleted_at: null,
      created_at: '2026-11-02T10:00:00.000Z',
      updated_at: '2026-11-02T10:00:00.000Z',
    },
    {
      id: '30000000-0000-0000-0000-000000000002',
      owner_id: DEMO_USER_ELENA_ID,
      title: 'Frontend Foundation Milestone Checklist',
      content: 'Key milestones for Track A reference implementation.',
      note_type: 'checklist',
      category_id: '10000000-0000-0000-0000-000000000001',
      is_pinned: false,
      is_archived: false,
      deleted_at: null,
      created_at: '2026-11-03T11:00:00.000Z',
      updated_at: '2026-11-03T11:00:00.000Z',
    },
    {
      id: '30000000-0000-0000-0000-000000000003',
      owner_id: DEMO_USER_ELENA_ID,
      title: 'Weekly Literature Notes',
      content:
        'Excerpts on typography: "The details of type design are invisible to most readers, yet they shape the subconscious cadence of thought."',
      note_type: 'text',
      category_id: '10000000-0000-0000-0000-000000000002',
      is_pinned: false,
      is_archived: false,
      deleted_at: null,
      created_at: '2026-11-04T14:30:00.000Z',
      updated_at: '2026-11-04T14:30:00.000Z',
    },
    {
      id: '30000000-0000-0000-0000-000000000004',
      owner_id: DEMO_USER_ELENA_ID,
      title: 'Q3 Planning Retrospective',
      content:
        'Archived sprint goals from third quarter. All foundational milestones delivered successfully.',
      note_type: 'text',
      category_id: '10000000-0000-0000-0000-000000000001',
      is_pinned: false,
      is_archived: true,
      deleted_at: null,
      created_at: '2026-10-15T09:00:00.000Z',
      updated_at: '2026-10-15T09:00:00.000Z',
    },
    {
      id: '30000000-0000-0000-0000-000000000005',
      owner_id: DEMO_USER_ELENA_ID,
      title: 'Outdated API Draft',
      content: 'Deprecated prototype endpoints prior to contract freeze.',
      note_type: 'text',
      category_id: null,
      is_pinned: false,
      is_archived: false,
      deleted_at: '2026-11-05T16:00:00.000Z',
      created_at: '2026-10-20T10:00:00.000Z',
      updated_at: '2026-11-05T16:00:00.000Z',
    },

    // Marcus's Notes
    {
      id: '30000000-0000-0000-0000-000000000006',
      owner_id: DEMO_USER_MARCUS_ID,
      title: 'FastAPI & Postgres Handoff Architecture',
      content:
        'Ensure Track B receives clean declarative schemas and exact contract definitions without internal leaks.',
      note_type: 'text',
      category_id: '10000000-0000-0000-0000-000000000003',
      is_pinned: true,
      is_archived: false,
      deleted_at: null,
      created_at: '2026-11-02T13:00:00.000Z',
      updated_at: '2026-11-02T13:00:00.000Z',
    },
    {
      id: '30000000-0000-0000-0000-000000000007',
      owner_id: DEMO_USER_MARCUS_ID,
      title: 'Track B Handoff Verification Steps',
      content: 'Tasks to verify before releasing frozen frontend.',
      note_type: 'checklist',
      category_id: '10000000-0000-0000-0000-000000000003',
      is_pinned: false,
      is_archived: false,
      deleted_at: null,
      created_at: '2026-11-03T15:00:00.000Z',
      updated_at: '2026-11-03T15:00:00.000Z',
    },
    {
      id: '30000000-0000-0000-0000-000000000008',
      owner_id: DEMO_USER_MARCUS_ID,
      title: 'Legacy Python 3.10 Benchmark Notes',
      content:
        'Benchmarking notes for previous Python runtime versions. Retained for historical comparison.',
      note_type: 'text',
      category_id: '10000000-0000-0000-0000-000000000003',
      is_pinned: false,
      is_archived: true,
      deleted_at: null,
      created_at: '2026-10-10T08:00:00.000Z',
      updated_at: '2026-10-10T08:00:00.000Z',
    },
    {
      id: '30000000-0000-0000-0000-000000000009',
      owner_id: DEMO_USER_MARCUS_ID,
      title: 'Abandoned Spike: GraphQL vs REST',
      content:
        'Spike evaluated and discarded in favor of strict OpenAPI REST contract.',
      note_type: 'text',
      category_id: null,
      is_pinned: false,
      is_archived: false,
      deleted_at: '2026-11-04T17:00:00.000Z',
      created_at: '2026-10-25T11:00:00.000Z',
      updated_at: '2026-11-04T17:00:00.000Z',
    },
  ],

  note_tags: [
    // Elena's Note-Tag associations
    {
      note_id: '30000000-0000-0000-0000-000000000001',
      tag_id: '20000000-0000-0000-0000-000000000001', // deep-work
    },
    {
      note_id: '30000000-0000-0000-0000-000000000001',
      tag_id: '20000000-0000-0000-0000-000000000002', // track-a
    },
    {
      note_id: '30000000-0000-0000-0000-000000000002',
      tag_id: '20000000-0000-0000-0000-000000000002', // track-a
    },
    {
      note_id: '30000000-0000-0000-0000-000000000003',
      tag_id: '20000000-0000-0000-0000-000000000003', // reading
    },

    // Marcus's Note-Tag associations
    {
      note_id: '30000000-0000-0000-0000-000000000006',
      tag_id: '20000000-0000-0000-0000-000000000004', // backend
    },
    {
      note_id: '30000000-0000-0000-0000-000000000006',
      tag_id: '20000000-0000-0000-0000-000000000005', // fastapi
    },
    {
      note_id: '30000000-0000-0000-0000-000000000007',
      tag_id: '20000000-0000-0000-0000-000000000005', // fastapi
    },
  ],

  checklist_items: [
    // Elena's Checklist Items (Note 2)
    {
      id: '40000000-0000-0000-0000-000000000001',
      note_id: '30000000-0000-0000-0000-000000000002',
      owner_id: DEMO_USER_ELENA_ID,
      text: 'Scaffold Vite + React 18 with Tailwind tokens',
      is_completed: true,
      position: 0,
      created_at: '2026-11-03T11:01:00.000Z',
      updated_at: '2026-11-03T11:01:00.000Z',
    },
    {
      id: '40000000-0000-0000-0000-000000000002',
      note_id: '30000000-0000-0000-0000-000000000002',
      owner_id: DEMO_USER_ELENA_ID,
      text: 'Establish typed ApiClient and AuthClient contracts',
      is_completed: true,
      position: 1,
      created_at: '2026-11-03T11:02:00.000Z',
      updated_at: '2026-11-03T11:02:00.000Z',
    },
    {
      id: '40000000-0000-0000-0000-000000000003',
      note_id: '30000000-0000-0000-0000-000000000002',
      owner_id: DEMO_USER_ELENA_ID,
      text: 'Implement deterministic mock storage drivers and tests',
      is_completed: false,
      position: 2,
      created_at: '2026-11-03T11:03:00.000Z',
      updated_at: '2026-11-03T11:03:00.000Z',
    },

    // Marcus's Checklist Items (Note 7)
    {
      id: '40000000-0000-0000-0000-000000000004',
      note_id: '30000000-0000-0000-0000-000000000007',
      owner_id: DEMO_USER_MARCUS_ID,
      text: 'Verify cursor pagination against frozen mock adapter',
      is_completed: true,
      position: 0,
      created_at: '2026-11-03T15:01:00.000Z',
      updated_at: '2026-11-03T15:01:00.000Z',
    },
    {
      id: '40000000-0000-0000-0000-000000000005',
      note_id: '30000000-0000-0000-0000-000000000007',
      owner_id: DEMO_USER_MARCUS_ID,
      text: 'Validate RLS and owner_id row-level security tests',
      is_completed: false,
      position: 1,
      created_at: '2026-11-03T15:02:00.000Z',
      updated_at: '2026-11-03T15:02:00.000Z',
    },
  ],
};

/**
 * Returns a fresh, deep copy of the deterministic mock seed data.
 * Pure factory function guaranteed to produce identical fixtures without side effects.
 */
export function createInitialSeedData(): MockDatabaseState {
  return JSON.parse(JSON.stringify(SEED_DATABASE_TEMPLATE));
}
