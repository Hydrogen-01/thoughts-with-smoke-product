/**
 * HTTP API Client Adapter for Thoughts with Smoke.
 * Connects to the versioned REST API under /api/v1 using Bearer JWTs from AuthClient.
 */

import type { ApiClient } from './client.interface';
import type { Category, Tag, ChecklistItem, NoteWithRelations } from './types';
import type {
  ListNotesQuery,
  PaginatedResponse,
  CreateNoteRequest,
  UpdateNoteRequest,
  CreateCategoryRequest,
  UpdateCategoryRequest,
  CreateTagRequest,
  UpdateTagRequest,
  CreateChecklistItemRequest,
  UpdateChecklistItemRequest,
  ReorderChecklistItemsRequest,
} from './dto';
import { ApiError, UnauthorizedError, toApiError } from './errors';
import type { AuthClient } from '../auth/auth-client.interface';

export interface HttpApiAdapterConfig {
  baseUrl: string;
  authClient: AuthClient;
  apiPrefix?: string;
  fetchFn?: typeof fetch;
}

export class HttpApiAdapter implements ApiClient {
  private readonly baseUrl: string;
  private readonly apiPrefix: string;
  private readonly authClient: AuthClient;
  private readonly fetchFn: typeof fetch;

  constructor(config: HttpApiAdapterConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.apiPrefix = (config.apiPrefix ?? '/api/v1').replace(/\/+$/, '');
    this.authClient = config.authClient;
    this.fetchFn = config.fetchFn ?? fetch.bind(globalThis);
  }

  private buildUrl(path: string, query?: Record<string, string | number | boolean | null | undefined>): string {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${this.apiPrefix}${normalizedPath}`);

    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value === undefined) continue;
        if (value === null) {
          url.searchParams.set(key, 'null');
        } else {
          url.searchParams.set(key, String(value));
        }
      }
    }

    return url.toString();
  }

  private async request<T>(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    options?: {
      body?: unknown;
      query?: Record<string, string | number | boolean | null | undefined>;
      expectNoContent?: boolean;
    }
  ): Promise<T> {
    const session = await this.authClient.getSession();
    if (!session?.access_token) {
      throw new UnauthorizedError('Authentication required. Please sign in.');
    }

    const headers: Record<string, string> = {
      Authorization: `Bearer ${session.access_token}`,
      Accept: 'application/json',
    };

    let body: string | undefined;
    if (options?.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(options.body);
    }

    let response: Response;
    try {
      response = await this.fetchFn(this.buildUrl(path, options?.query), {
        method,
        headers,
        body,
      });
    } catch (err) {
      throw toApiError(err);
    }

    if (!response.ok) {
      let errorPayload: unknown = undefined;
      try {
        errorPayload = await response.json();
      } catch {
        errorPayload = undefined;
      }
      throw ApiError.fromResponse(response.status, errorPayload);
    }

    if (options?.expectNoContent || response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  }

  // ==========================================
  // Notes Operations (/api/v1/notes)
  // ==========================================

  listNotes(query?: ListNotesQuery): Promise<PaginatedResponse<NoteWithRelations>> {
    return this.request<PaginatedResponse<NoteWithRelations>>('GET', '/notes', {
      query: {
        query: query?.query,
        category_id: query?.category_id,
        tag_id: query?.tag_id,
        pinned: query?.pinned,
        archived: query?.archived,
        trashed: query?.trashed,
        limit: query?.limit,
        cursor: query?.cursor ?? undefined,
      },
    });
  }

  getNote(noteId: string): Promise<NoteWithRelations> {
    return this.request<NoteWithRelations>('GET', `/notes/${encodeURIComponent(noteId)}`);
  }

  createNote(payload: CreateNoteRequest): Promise<NoteWithRelations> {
    return this.request<NoteWithRelations>('POST', '/notes', { body: payload });
  }

  updateNote(noteId: string, payload: UpdateNoteRequest): Promise<NoteWithRelations> {
    return this.request<NoteWithRelations>('PATCH', `/notes/${encodeURIComponent(noteId)}`, {
      body: payload,
    });
  }

  softDeleteNote(noteId: string): Promise<NoteWithRelations> {
    return this.request<NoteWithRelations>('DELETE', `/notes/${encodeURIComponent(noteId)}`);
  }

  restoreNote(noteId: string): Promise<NoteWithRelations> {
    return this.request<NoteWithRelations>('POST', `/notes/${encodeURIComponent(noteId)}/restore`);
  }

  permanentDeleteNote(noteId: string): Promise<void> {
    return this.request<void>('DELETE', `/notes/${encodeURIComponent(noteId)}/permanent`, {
      expectNoContent: true,
    });
  }

  pinNote(noteId: string): Promise<NoteWithRelations> {
    return this.request<NoteWithRelations>('POST', `/notes/${encodeURIComponent(noteId)}/pin`);
  }

  unpinNote(noteId: string): Promise<NoteWithRelations> {
    return this.request<NoteWithRelations>('DELETE', `/notes/${encodeURIComponent(noteId)}/pin`);
  }

  archiveNote(noteId: string): Promise<NoteWithRelations> {
    return this.request<NoteWithRelations>('POST', `/notes/${encodeURIComponent(noteId)}/archive`);
  }

  unarchiveNote(noteId: string): Promise<NoteWithRelations> {
    return this.request<NoteWithRelations>('DELETE', `/notes/${encodeURIComponent(noteId)}/archive`);
  }

  // ==========================================
  // Categories Operations (/api/v1/categories)
  // ==========================================

  listCategories(): Promise<Category[]> {
    return this.request<Category[]>('GET', '/categories');
  }

  createCategory(payload: CreateCategoryRequest): Promise<Category> {
    return this.request<Category>('POST', '/categories', { body: payload });
  }

  updateCategory(categoryId: string, payload: UpdateCategoryRequest): Promise<Category> {
    return this.request<Category>('PATCH', `/categories/${encodeURIComponent(categoryId)}`, {
      body: payload,
    });
  }

  deleteCategory(categoryId: string): Promise<void> {
    return this.request<void>('DELETE', `/categories/${encodeURIComponent(categoryId)}`, {
      expectNoContent: true,
    });
  }

  // ==========================================
  // Tags Operations (/api/v1/tags)
  // ==========================================

  listTags(): Promise<Tag[]> {
    return this.request<Tag[]>('GET', '/tags');
  }

  createTag(payload: CreateTagRequest): Promise<Tag> {
    return this.request<Tag>('POST', '/tags', { body: payload });
  }

  updateTag(tagId: string, payload: UpdateTagRequest): Promise<Tag> {
    return this.request<Tag>('PATCH', `/tags/${encodeURIComponent(tagId)}`, {
      body: payload,
    });
  }

  deleteTag(tagId: string): Promise<void> {
    return this.request<void>('DELETE', `/tags/${encodeURIComponent(tagId)}`, {
      expectNoContent: true,
    });
  }

  addTagToNote(noteId: string, tagId: string): Promise<NoteWithRelations> {
    return this.request<NoteWithRelations>(
      'POST',
      `/notes/${encodeURIComponent(noteId)}/tags/${encodeURIComponent(tagId)}`
    );
  }

  removeTagFromNote(noteId: string, tagId: string): Promise<NoteWithRelations> {
    return this.request<NoteWithRelations>(
      'DELETE',
      `/notes/${encodeURIComponent(noteId)}/tags/${encodeURIComponent(tagId)}`
    );
  }

  // ==========================================
  // Checklist Items Operations
  // ==========================================

  listChecklistItems(noteId: string): Promise<ChecklistItem[]> {
    return this.request<ChecklistItem[]>(
      'GET',
      `/notes/${encodeURIComponent(noteId)}/checklist-items`
    );
  }

  createChecklistItem(noteId: string, payload: CreateChecklistItemRequest): Promise<ChecklistItem> {
    return this.request<ChecklistItem>(
      'POST',
      `/notes/${encodeURIComponent(noteId)}/checklist-items`,
      { body: payload }
    );
  }

  updateChecklistItem(
    noteId: string,
    itemId: string,
    payload: UpdateChecklistItemRequest
  ): Promise<ChecklistItem> {
    return this.request<ChecklistItem>(
      'PATCH',
      `/notes/${encodeURIComponent(noteId)}/checklist-items/${encodeURIComponent(itemId)}`,
      { body: payload }
    );
  }

  deleteChecklistItem(noteId: string, itemId: string): Promise<void> {
    return this.request<void>(
      'DELETE',
      `/notes/${encodeURIComponent(noteId)}/checklist-items/${encodeURIComponent(itemId)}`,
      { expectNoContent: true }
    );
  }

  reorderChecklistItems(
    noteId: string,
    payload: ReorderChecklistItemsRequest
  ): Promise<ChecklistItem[]> {
    return this.request<ChecklistItem[]>(
      'POST',
      `/notes/${encodeURIComponent(noteId)}/checklist-items/reorder`,
      { body: payload }
    );
  }
}
