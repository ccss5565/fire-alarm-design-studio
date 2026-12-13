# Architecture

One PWA uses a versioned same-origin HTTP API. Standalone runs on loopback. Explicit office mode requires TLS and one private address. The client owns transient view, selection and undo state. Shared typed contracts own the project model and deterministic checks. The API validates writes and controls revision order. SQLite holds local snapshots and original source data. The browser cache is for versioned UI assets only.

Keep source coordinates independent of zoom. Calibration belongs to a floor and needs a user-entered real distance. Derive review findings from the current revision. Store equipment and rule citations separately from user geometry. Calculations, catalogs, routing, document processing, drawing export and identity each need independent tests. No AI provider is a trusted engineering service.

The private office adapter and standalone service share server/api.ts, project schema 1, validation, leases, audit and project storage. Run one server process with a central local store per deployment. See OFFICE.md and DECISIONS.md.

## M2 plan evidence and revisions

PDF parsing, raster rendering, DXF preview generation and bundled English OCR run locally in the browser or its workers. No external recognition service is used. Architectural candidates retain kind, source text or layer, confidence, provenance and review status; coordinates or supported points are optional. A candidate is evidence for user review, not authoritative geometry or scale. DXF support remains limited to the implemented straight-line and polyline preview.

Revised uploads remain pending until the user chooses Compare Drawings or Add Without Comparing. Cancel and close discard the pending bytes. Comparison uses local bounded raster previews with user-adjustable X/Y alignment. Difference clouds and affected device or route suggestions are review records, not semantic architectural conclusions. Applying a comparison preserves device transforms, route coordinates and calibration. Accepting or dismissing a suggestion changes review state only. Original source bytes and comparison records remain in schema 1 project snapshots.

SVG export and printing render the current floor. Print CSS hides navigation, inspectors and zoom controls and adds an UNVERIFIED DRAFT / NOT FOR CONSTRUCTION footer. Neither output establishes engineering approval.
