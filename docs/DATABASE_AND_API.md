# Database and API Contract

This is the initial contract. Antigravity may propose refinements, but must document decisions before changing the contract.

## Initial entities

### users
Supabase Auth owns authentication identities. Do not create a second password store. A small `profiles` table may be added for app-specific display name/avatar metadata, keyed by the Supabase user UUID.

### notes
- id: UUID primary key
- owner_id: UUID, references auth identity/profile as appropriate
- title: varchar, not null
- content: text, default empty
- note_type: varchar/enum (`text`, `checklist`)
- category_id: nullable UUID
- is_pinned: boolean, default false
- is_archived: boolean, default false
- deleted_at: nullable timestamptz
- created_at: timestamptz
- updated_at: timestamptz

### categories
- id: UUID
- owner_id: UUID
- name: varchar
- color: nullable varchar
- created_at, updated_at

### tags
- id: UUID
- owner_id: UUID
- name: varchar
- created_at

### note_tags
- note_id: UUID
- tag_id: UUID
- composite primary key

### checklist_items
- id: UUID
- note_id: UUID
- owner_id: UUID
- text: varchar/text
- is_completed: boolean
- position: integer
- created_at, updated_at

## Database rules
- Add indexes for owner_id + updated_at, owner_id + deleted_at, and commonly filtered fields.
- Enforce unique category/tag names per owner where appropriate.
- Ensure note/category/tag relationships cannot cross owners.
- Use UTC-aware timestamps.
- Use Alembic migrations.
- Do not use `Base.metadata.create_all()` as the production migration strategy.

## API conventions

Base path: `/api/v1`

Authentication: `Authorization: Bearer <Supabase access token>` for all user-specific routes.

### Health
- `GET /health` — service health, no user data.

### Notes
- `GET /api/v1/notes?query=&category_id=&tag_id=&pinned=&archived=&trashed=&limit=20&cursor=`
- `POST /api/v1/notes`
- `GET /api/v1/notes/{note_id}`
- `PATCH /api/v1/notes/{note_id}`
- `DELETE /api/v1/notes/{note_id}` — soft-delete
- `POST /api/v1/notes/{note_id}/restore`
- `DELETE /api/v1/notes/{note_id}/permanent` — permanent purge
- `POST /api/v1/notes/{note_id}/pin`
- `DELETE /api/v1/notes/{note_id}/pin`
- `POST /api/v1/notes/{note_id}/archive`
- `DELETE /api/v1/notes/{note_id}/archive`
- `POST /api/v1/notes/{note_id}/tags/{tag_id}` — associate tag with note
- `DELETE /api/v1/notes/{note_id}/tags/{tag_id}` — disassociate tag from note

### Categories and tags
- `GET/POST /api/v1/categories`
- `PATCH/DELETE /api/v1/categories/{category_id}`
- `GET/POST /api/v1/tags`
- `PATCH/DELETE /api/v1/tags/{tag_id}`

### Checklist
- `GET /api/v1/notes/{note_id}/checklist-items`
- `POST /api/v1/notes/{note_id}/checklist-items`
- `PATCH /api/v1/notes/{note_id}/checklist-items/{item_id}`
- `DELETE /api/v1/notes/{note_id}/checklist-items/{item_id}`
- `POST /api/v1/notes/{note_id}/checklist-items/reorder`

## Example create note request

```json
{
  "title": "A thought worth keeping",
  "content": "Capture the idea here.",
  "note_type": "text",
  "category_id": null,
  "tag_ids": []
}
```

## Example response

```json
{
  "id": "uuid",
  "title": "A thought worth keeping",
  "content": "Capture the idea here.",
  "note_type": "text",
  "is_pinned": false,
  "is_archived": false,
  "deleted_at": null,
  "created_at": "2026-11-13T10:00:00Z",
  "updated_at": "2026-11-13T10:00:00Z"
}
```

## Contract requirements
- Use consistent error envelopes and correct HTTP status codes.
- Validate pagination bounds.
- Never accept owner_id as an authoritative client field.
- Return 404 for inaccessible user-owned resources to avoid leaking their existence.
- Document all schemas in OpenAPI.
- Keep the frontend API adapter independent of backend implementation.
