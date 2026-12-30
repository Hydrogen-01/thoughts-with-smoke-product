# UI Design System

## Brand
- Name: Thoughts with Smoke
- Tagline: Where Thoughts Take Shape.
- Orange: `#F48037`
- Light: `#F2F3F4`
- Grey: `#5E6064`
- Charcoal: `#212121`

## Visual personality
Premium, warm, quiet, editorial, focused and modern. The product should feel like a thoughtful writing space rather than a generic admin panel.

## Usage guidance
- Orange is the primary accent for key actions, active states and small highlights. Do not paint every surface orange.
- Light background is the default app canvas.
- Charcoal is for primary text and dark theme surfaces.
- Grey is for secondary text, borders and subdued icons.
- Use semantic tokens so light/dark themes can evolve without changing components.

## Layout
- Desktop: compact left navigation/sidebar, central notes workspace, optional contextual panel only where useful.
- Tablet: collapsible navigation.
- Mobile: compact top bar or bottom navigation; editor must use the full available width.
- Use a consistent spacing scale and clear hierarchy.
- Prefer subtle borders and restrained shadows over heavy card chrome.

## Typography
Choose a high-quality, readable sans-serif for UI. A restrained display/serif accent may be used for marketing headlines if it improves the brand. Keep body text comfortable and line lengths readable.

## Components
Build reusable:
- Button, IconButton, Input, Textarea
- Sidebar/NavItem
- NoteCard/NoteRow
- NoteEditor
- SearchInput
- CategoryBadge/Tag
- EmptyState
- LoadingSkeleton
- ConfirmDialog
- Toast/InlineStatus
- ThemeToggle
- AuthForm

Use Lucide React icons. Every interactive control must have a real action, focus state, accessible name and hover/pressed/disabled states.

## Required screens
1. Sign in / sign up.
2. Main dashboard / all notes.
3. Note editor.
4. Pinned notes.
5. Archive.
6. Trash.
7. Category/tag filtering.
8. Mobile responsive states.

## Quality bar
No broken layouts, placeholder lorem ipsum, dead buttons, inconsistent icon sizes, overflow on mobile or fake saved states. Provide realistic but clearly identified mock content during frontend-first development.
