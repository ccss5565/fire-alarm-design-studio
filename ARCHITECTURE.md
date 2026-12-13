# Architecture

One PWA uses a versioned same-origin HTTP API. Standalone runs on loopback. Explicit office mode requires TLS and one private address. The client owns transient view, selection and undo state. Shared typed contracts own the project model and deterministic checks. The API validates writes and controls revision order. SQLite holds local snapshots and original source data. The browser cache is for versioned UI assets only.

Keep source coordinates independent of zoom. Calibration belongs to a floor and needs a user-entered real distance. Derive review findings from the current revision. Store equipment and rule citations separately from user geometry. Calculations, catalogs, routing, document processing, drawing export and identity each need independent tests. No AI provider is a trusted engineering service.

The private office adapter and standalone service share server/api.ts, project schema 1, validation, leases, audit and project storage. Run one server process with a central local store per deployment. See OFFICE.md and DECISIONS.md.
