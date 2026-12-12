# Architecture

One PWA uses a versioned same-origin HTTP API. The initial boundary is a single Windows user, loopback only. The client owns transient view, selection and undo state. Shared typed contracts own the project model and deterministic checks. The API validates writes and controls revision order. SQLite holds local snapshots and original source data. The browser cache is for versioned UI assets only.

Keep source coordinates independent of zoom. Calibration belongs to a floor and needs a user-entered real distance. Derive review findings from the current revision. Store equipment and rule citations separately from user geometry. Calculations, catalogs, routing, document processing, drawing export and identity each need independent tests. No AI provider is a trusted engineering service.

A future private server adapter requires authenticated API access, permissions, editor leases and an authoritative central store. The same domain model must pass parity tests across both deployments. See DECISIONS.md.
