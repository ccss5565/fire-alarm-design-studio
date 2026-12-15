# API v1

Target a same-origin /api/v1/projects collection and ID-specific snapshots. A write must carry its expected revision. Return conflict on stale edits, invalid input on unknown schemas and no project contents in logs. Standalone and the explicit office HTTPS adapter share these routes. See OFFICE.md.

Implemented for both adapters. GET /api/v1/projects returns latest summaries. GET /api/v1/projects/{id} returns project, revision and updated. Append /{revision} for a previous snapshot. Same-origin PUT /api/v1/projects/{id} accepts application/json with project and revision (0 creates). Returns revision and updated. Stale revisions and source collisions return 409. Invalid input returns 400. Request limit 24 MiB. Schema is shared/design.ts.

## Editing an existing project

For the local service, read the snapshot, generate a fresh UUID v4 per open document, then POST to /api/v1/projects/{id}/lease with X-Studio-Editor and X-Studio-Revision (the revision just read). A successful response gives ttl in milliseconds. Use the same editor header for every existing-project PUT, for PUT to renew the lease every 30 seconds, and for DELETE to release it. On page exit a same-origin POST to the lease/release subpath with only the editor UUID as body has the same ownership check. All mutations require the exact service Origin. GETs and revision-zero creation do not need a lease. Older clients must reload before editing.

A reloading window may send X-Studio-Previous with the retired document ID on POST. The service atomically replaces only a matching holder at the current revision, so a delayed release cannot clear the new lease. Acquisition returns 404 for absent projects, 409 for a stale base and 423 for an occupied project. Existing-project writes, renewal and release reject an absent or expired holder with 423. A valid writer still receives 409 on revision or source conflict. Do not replay stale changes over a newer snapshot. Read-only windows pin their displayed revision until reload. Editor IDs coordinate tabs only and provide no user authentication.

## Local accounts

GET /api/v1/session returns setup, the current public user or null, and cookies. It issues a non-secret port-specific studio_probe_<port>=1 cookie with Path=/api/v1/, HttpOnly, Secure and SameSite=Strict; cookies reports whether that probe completed a round-trip. POST /api/v1/setup takes the enrollment code, username and password to create the first Admin. POST /api/v1/login starts verification. POST /api/v1/factor completes sign-in. These three routes return 412 before body processing or identity mutation when the probe is absent. Existing authenticated sessions remain valid without the probe. POST /api/v1/logout ends the session. GET and POST /api/v1/accounts list accounts and create Manager or User records with explicit create and edit grants. Admin only. Use same-origin JSON. Missing sign-in returns 401, denied access 403 and throttling 429. Public user fields are id, username, role, create and edit.

Setup and login return 202 and a short-lived ticket. POST factor with ticket and factor to establish a session. A new-enrollment response includes a canonical secret and a standard otpauth URI in uri; an already-enrolled account returns an empty secret and no uri. Factor returns a one-time recovery kit only upon enrollment. Do not log these responses. POST recover with username, new password in password, rescue key in rescue, and current password or new authenticator code in proof. Admin GET activity lists recent events and sessions. POST revoke takes the public session id. POST access takes id, role, disabled, create, edit, and projects. Grant changes invalidate sessions. Users require project membership to read current and historical content and edit permission for leases or saves. New projects are shared with their creator. Admin sees all.
GET projects/{id}/history returns the latest 100 saved summaries and authors where available, subject to read permission. Recovery uses normal revision and lease enforcement. GET backups returns schedule and last result to Admin. POST backups accepts integer hours (0 to pause, up to 720), keep (1 to 90) and now (boolean). A positive failure timestamp indicates a failed run.

PUT projects/{id}/draft accepts an existing revision and project under the active lease plus a positive X-Studio-Sequence. The latest project GET includes interrupted data only for its editor account. DELETE the draft with the lease to discard. A normal save clears it. Session termination invalidates associated locks at next acquisition.

## M3 engineering projects

The schema-1 project may include strict `engineering` pins, selection envelopes, and calculation-run envelopes. Ordinary existing projects remain valid without it. Existing-project writes require the usual account, origin, lease, and expected-revision checks; new or changed package pins and selections additionally require Admin or Manager authority and exact installed immutable package revisions. Unchanged evidence can be saved while the catalog is offline. Newly appended runs are attributed and canonically recomputed on the server; previous runs cannot be edited or removed by a normal append. Stored malformed or digest-corrupted evidence returns `engineeringIntegrity` findings and `engineeringReadOnly: true` for diagnosis/export rather than being silently repaired.

`POST /api/v1/catalog/compare` is an authenticated read-only comparison. Its strict JSON body contains `projectId`, current `projectRevision`, `kind`, `packageId`, `fromRevision`, and `toRevision`. The caller must be able to read the project. The service checks the current revision, exact packages/digests, project evidence integrity, and existing pins without requiring an editor lease or changing the project. A normal project PUT may include an `upgrade` intent with the exact kind, package ID, source/target revisions, and source/target digests. Acceptance requires the usual write authority and lease and permits only the validated staged upgrade; stale or unrelated changes fail without automatic retry.

`POST /api/v1/projects/import` imports an engineering `.fads` project as a historical copy. It requires an authenticated creator, exact Origin, `application/json`, and a strict project body within the existing project request limit. The service validates seals and snapshot-only replay before persistence, assigns a fresh project UUID, retains prior-ID aliases and design IDs, inserts revision 1, and installs no global package or approval. Invalid imports create no project. Ordinary non-engineering backup opening retains the legacy flow.

## Catalog and rule API

All routes below require authentication. GET package, coverage, and status routes are available to every authenticated role. Draft reads, attachment reads, attestations, and every mutation are Admin only. Mutations require the exact service Origin and `Content-Type: application/json`; comparison has the same origin/content requirements but is read-only. Source JSON is limited to 23 MiB, other catalog JSON to 2 MiB, comparison JSON to 4 KiB, and decoded PDF bytes to 16 MiB. Each account may make 60 accepted catalog mutations per fixed one-minute window; the 61st returns 429 while GET and comparison remain available. Supplied URLs are metadata only and are never fetched by the service.

| Method | Route | Behavior |
| --- | --- | --- |
| GET | `/api/v1/catalog/status` | Reports availability, integrity, check time, and a sanitized failure. |
| GET | `/api/v1/catalog/coverage` | Returns built research coverage plus capabilities derived only from installed validated packages. |
| GET | `/api/v1/catalog/packages?kind=catalog\|rules` | Lists immutable package summaries; `kind` is the only optional query key. |
| GET | `/api/v1/catalog/packages/{kind}/{id}/{revision}` | Returns the exact immutable package. |
| GET | `/api/v1/catalog/drafts/{id}` | Returns the exact Admin draft and optimistic revision. |
| GET | `/api/v1/catalog/attachments/{id}` | Returns verified ready PDF bytes with a generated UUID filename, `no-store`, and `nosniff`. |
| GET | `/api/v1/catalog/packages/{kind}/{id}/{revision}/attestations` | Returns separate G3 comparisons and G4 reviews. |
| POST | `/api/v1/catalog/sources` | Prepares strict source metadata and optionally stages a digest-checked PDF. |
| POST | `/api/v1/catalog/drafts` | Creates a new or correction draft at an explicit base revision. |
| PUT | `/api/v1/catalog/drafts/{id}` | Updates strict content using the expected optimistic draft revision. |
| POST | `/api/v1/catalog/drafts/{id}/verify` | Records a human source comparison for one complete fact. |
| POST | `/api/v1/catalog/drafts/{id}/publish` | Publishes immutable eligible content and preserves incomplete remainder work. |
| POST | `/api/v1/catalog/packages/import` | Imports a strict immutable package with digest and conflict checks. |
| POST | `/api/v1/catalog/packages/{kind}/{id}/{revision}/rollback` | Copies the target content into a new revision without transferring reviews or project pins. |
| POST | `/api/v1/catalog/packages/{kind}/{id}/{revision}/attestations` | Records exact-digest G3 or G4 evidence separately from package content. |
| POST | `/api/v1/catalog/compare` | Returns the read-only project/package impact comparison described above. |

Errors use `{ "error": { "code", "message" } }` without stack traces, paths, source excerpts, credentials, or account details. Defined mappings are 400 `validation-failed`, 401 `unauthenticated`, 403 `forbidden`, 404 `not-found`, 405 `method`, 409 `revision-conflict` or `digest-conflict`, 413 `source-too-large`, 415 `content-type`, 423 `lease-required`, 429 `rate-limited`, and 503 `source-unavailable` or `storage-unavailable`. Unlisted catalog paths return 404 and unsupported methods return 405.
