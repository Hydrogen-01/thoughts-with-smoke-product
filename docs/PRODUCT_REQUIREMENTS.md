# Product Requirements

## Main user journeys
1. Visitor opens the product and signs up or signs in.
2. User lands on a dashboard showing recent notes and useful filters.
3. User creates a note, edits its title/content and sees autosave feedback.
4. User pins or archives a note.
5. User searches notes and filters by category/tag.
6. User moves a note to trash and can restore it.
7. User signs out; protected pages are no longer accessible.

## Functional requirements

### Authentication
- Signup, signin and signout through Supabase Auth.
- Handle loading, invalid credentials, expired sessions and verification requirements.
- Protected application routes.
- Backend derives identity from verified access token, never from a client-supplied owner ID.

### Notes
- Fields: id, owner_id, title, content, note_type, is_pinned, is_archived, deleted_at, created_at, updated_at.
- Create, list, retrieve, update, soft-delete and restore.
- Pin/unpin and archive/unarchive.
- Autosave must avoid losing the latest user input. Debounce writes and show state.
- Empty titles may be allowed in the editor but should be normalized to a safe default when persisted.

### Organization
- Categories: user-owned, optional category per note.
- Tags: user-owned; many-to-many with notes.
- Search title and content.
- Filters: category, tag, pinned, archived, trash.
- Checklist note type may store checklist items separately.

### UX
- Responsive sidebar/navigation.
- Dashboard with recent notes and counts where practical.
- Note cards/list rows with title, preview, updated time and state indicators.
- Clear empty states, loading skeletons and error recovery.
- Confirmation for destructive/permanent actions.
- Keyboard-friendly controls and accessible labels.

## Non-functional requirements
- Security: strict per-user data access.
- Reliability: no silent autosave failures.
- Performance: paginated note list; indexes for owner/date and common filters.
- Maintainability: typed API boundary and modular backend.
- Accessibility: semantic HTML, focus states, sufficient contrast.
- Portability: frontend should work with mock or real API adapters.

## Acceptance checklist
- [ ] New user can register and sign in.
- [ ] Unauthenticated user cannot access protected API routes.
- [ ] User can create, read, update and soft-delete a note.
- [ ] User can restore a trashed note.
- [ ] User can pin and archive a note.
- [ ] Search and filters work.
- [ ] Category/tag assignment works.
- [ ] Checklist items persist if checklist feature is included.
- [ ] Autosave exposes saving, saved and failed states.
- [ ] User A cannot read/update/delete User B's note, even with a guessed UUID.
- [ ] Frontend handles API errors without crashing.
- [ ] Mobile layout is usable.
- [ ] Production frontend build succeeds.
- [ ] Backend critical tests pass.
