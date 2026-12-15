# Architecture

One PWA uses a versioned same-origin HTTP API. Standalone runs on loopback. Explicit office mode requires TLS and one private address. The client owns transient view, selection and undo state. Shared typed contracts own the project model and deterministic checks. The API validates writes and controls revision order. SQLite holds local snapshots and original source data. The browser cache is for versioned UI assets only.

Keep source coordinates independent of zoom. Calibration belongs to a floor and needs a user-entered real distance. Derive review findings from the current revision. Store equipment and rule citations separately from user geometry. Calculations, catalogs, routing, document processing, drawing export and identity each need independent tests. No AI provider is a trusted engineering service.

The private office adapter and standalone service share server/api.ts, project schema 1, validation, leases, audit and project storage. Run one server process with a central local store per deployment. See OFFICE.md and DECISIONS.md.

## M2 plan evidence and revisions

PDF parsing, raster rendering, DXF preview generation and bundled English OCR run locally in the browser or its workers. No external recognition service is used. Architectural candidates retain kind, source text or layer, confidence, provenance and review status; coordinates or supported points are optional. A candidate is evidence for user review, not authoritative geometry or scale. DXF support remains limited to the implemented straight-line and polyline preview.

Revised uploads remain pending until the user chooses Compare Drawings or Add Without Comparing. Cancel and close discard the pending bytes. Comparison uses local bounded raster previews with user-adjustable X/Y alignment. Difference clouds and affected device or route suggestions are review records, not semantic architectural conclusions. Applying a comparison preserves device transforms, route coordinates and calibration. Accepting or dismissing a suggestion changes review state only. Original source bytes and comparison records remain in schema 1 project snapshots.

SVG export and printing render the current floor. Print CSS hides navigation, inspectors and zoom controls and adds an UNVERIFIED DRAFT / NOT FOR CONSTRUCTION footer. Neither output establishes engineering approval.

## M3 catalog, rules, and saved evidence

The project store remains schema 1. Catalog data uses a separate `studio.catalog.sqlite` store with its own schema version 1, attachment directory, integrity checks, and non-overwriting backup/restore workflow. Catalog startup failure is isolated from project availability. The existing project database is never attached to or migrated into the catalog store.

Shared strict contracts cover source documents, pinpoints, typed facts, exact model revisions, compatibility assertions, package pins, rule packages, and optional `project.engineering` evidence. Canonical JSON sorts record keys, retains nested `digest` fields, rejects unsafe binary fractions and unsupported values, and hashes UTF-8 bytes with SHA-256 after excluding only the record's top-level `digest`. Decimal engineering values are strings; presentation numbers do not feed back into typed calculations.

Published catalog and rule packages are immutable. Corrections and rollback create new revisions; no rollback or publication silently repoints a project. Compatibility matching requires exact participants, model revisions, circuit type, settings, modules, and end-of-line conditions. Unknown, prohibited, conflicting, and compatible states remain distinct. Rule evaluation separately reports Pass, Fail, Not Applicable, Insufficient Information, and Requires Professional Review. Studio policy, manufacturer constraints, and adopted-code rules are different evidence kinds; no substantive adopted-code rule is enabled by the unresolved Indiana profile.

Catalog selection is explicit. Applying a sourced value records the previous manual value/source and seals the exact model, sources, compatibility, target, and applied fields. Calculation runs seal decimal inputs, units, context, operation versions, source facts, manual overrides, assumptions, outputs, findings, attribution, and review references. The server validates changed pins and selections and canonically recomputes newly appended runs before saving.

Package comparison is read-only and revision-specific. Accepting an impact preview constructs and validates a staged candidate, preserves historical runs and manual overrides, reseals affected selections, and appends recalculated runs. Cancel and close do not save. History restoration and global package rollback remain separate operations.

Saved-run reproduction uses only the sealed evidence and named shared operation versions. It requires no current catalog, manufacturer PDF, URL, network, or AI provider. Digest, schema, operation-version, and replay mismatches suppress numeric passing output. Encrypted project archives retain derived evidence, source metadata/digests, calculations, revisions, and original project-plan bytes, but do not embed manufacturer source documents or the global catalog. Historical `.fads` import creates an isolated project with a new server-assigned ID, retained prior-ID aliases, preserved design IDs and sealed evidence, and no package installation or approval transfer.
