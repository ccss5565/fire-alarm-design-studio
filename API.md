# API v1

Target a same-origin /api/v1/projects collection and ID-specific snapshots. A write must carry its expected revision. Return conflict on stale edits, invalid input on unknown schemas and no project contents in logs. Only the local adapter is in scope for the initial experiment. Remote service access remains disabled until identity and authorization are verified.

Implemented on loopback. GET /api/v1/projects returns latest summaries. GET /api/v1/projects/{id} returns project, revision and updated. Append /{revision} for a previous snapshot. Same-origin PUT /api/v1/projects/{id} accepts application/json with project and revision (0 creates). Returns revision and updated. Stale revisions and source collisions return 409. Invalid input returns 400. Request limit 24 MiB. Schema is shared/design.ts.

## Editing an existing project

For the local service, read the snapshot, generate a fresh UUID v4 per open document, then POST to /api/v1/projects/{id}/lease with X-Studio-Editor and X-Studio-Revision (the revision just read). A successful response gives ttl in milliseconds. Use the same editor header for every existing-project PUT, for PUT to renew the lease every 30 seconds, and for DELETE to release it. On page exit a same-origin POST to the lease/release subpath with only the editor UUID as body has the same ownership check. All mutations require the exact service Origin. GETs and revision-zero creation do not need a lease. Older clients must reload before editing.

A reloading window may send X-Studio-Previous with the retired document ID on POST. The service atomically replaces only a matching holder at the current revision, so a delayed release cannot clear the new lease. Acquisition returns 404 for absent projects, 409 for a stale base and 423 for an occupied project. Existing-project writes, renewal and release reject an absent or expired holder with 423. A valid writer still receives 409 on revision or source conflict. Do not replay stale changes over a newer snapshot. Read-only windows pin their displayed revision until reload. Editor IDs coordinate tabs only and provide no user authentication.

## Local accounts

GET /api/v1/session returns setup and the current public user or null. POST /api/v1/setup takes a one-time launcher code, username and password to create the first Admin. POST /api/v1/login and /logout start and end a browser session. GET and POST /api/v1/accounts list accounts and create Manager or User records with explicit create and edit grants. Admin only. Use same-origin JSON. Missing sign-in returns 401, denied access 403 and throttling 429. Public user fields are id, username, role, create and edit.

Reading projects requires a session. Revision-zero creation including imported backups requires create. Editing an existing project and all lease operations require edit. The holder includes the account ID. Each account has separate preferences. The initial administrator retains previous local settings.
