# API v1

Target a same-origin /api/v1/projects collection and ID-specific snapshots. A write must carry its expected revision. Return conflict on stale edits, invalid input on unknown schemas and no project contents in logs. Only the local adapter is in scope for the initial experiment. Remote service access remains disabled until identity and authorization are verified.

Implemented on loopback. GET /api/v1/projects returns latest summaries. GET /api/v1/projects/{id} returns project, revision and updated. Append /{revision} for a previous snapshot. Same-origin PUT /api/v1/projects/{id} accepts application/json with project and revision (0 creates). Returns revision and updated. Stale revisions and source collisions return 409. Invalid input returns 400. Request limit 24 MiB. Schema is shared/design.ts.
