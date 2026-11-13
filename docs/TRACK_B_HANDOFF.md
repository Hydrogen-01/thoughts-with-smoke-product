# Track B Handoff Protocol

Track A creates the reference product. Track B is a separate learning/employment simulation in which the developer independently builds a new backend.

## Freeze requirements
Before handoff:
- Approve the frontend visually and functionally.
- Confirm frontend can run against mock API adapter.
- Document all API calls, payloads, responses, auth requirements and errors.
- Record the Track A frontend commit SHA and Git tag.
- Export the database ER diagram and migration history.
- Document setup and known limitations.
- Ensure no secrets or production user data are included.

## Track B rules
- Create a separate repository.
- Copy only the approved frontend release and shared public specifications.
- Do not copy Track A backend source code, SQLAlchemy models, repositories, services or migrations.
- Independently analyze requirements, design the database and implement FastAPI backend.
- Use the API contract as a product requirement, not as permission to copy implementation.
- Maintain a separate engineering journal and evaluation record.

## Release record template
- Frontend Git tag:
- Frontend commit SHA:
- Date frozen:
- API contract version:
- Known frontend dependencies:
- Mock adapter status:
- Known limitations:
- Required environment variables (names only):
