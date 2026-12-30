# Project Charter

## Identity
- Product: Thoughts with Smoke
- Tagline: Where Thoughts Take Shape.
- Product category: Personal notes and lightweight knowledge management.
- Track: A — AI-assisted reference product.

## Vision
Give people a calm, beautiful place to capture thoughts, organize knowledge and return to ideas without friction.

## Primary user
An individual who wants to capture and organize personal notes across devices. The MVP is single-user-per-account; collaboration is out of scope.

## Product principles
1. Capture should be fast.
2. The interface should feel calm and focused.
3. Users own and control their data.
4. Core workflows should work reliably before advanced AI features are added.
5. Frontend and backend must be independently replaceable for Track B.

## Success criteria
- Signup/login works.
- Authenticated users can create, edit, search, organize, archive, pin, delete and restore their own notes.
- User data is isolated and authorization is tested.
- Responsive UI works on desktop and mobile.
- Backend and frontend have reproducible local setup instructions.
- Critical backend tests pass.
- API contract and Track B handoff are documented.

## Out of scope for the rapid MVP
- Real-time collaboration.
- Public sharing.
- Payments/subscriptions.
- Native mobile apps.
- Offline-first synchronization.
- Voice transcription.
- AI chatbot, embeddings, RAG and automatic summaries.
- Complex rich-text editor features.
These can be added after the core product is stable.
