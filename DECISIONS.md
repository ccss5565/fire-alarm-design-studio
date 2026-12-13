# Decision log

All stack decisions are provisional development defaults. No production selection, ownership determination or change to scope has been approved.

- ADR 001. Use TypeScript, React and SVG with Node 24 and built-in SQLite for this increment. The local machine has Node and no .NET SDK. Shared types and a bundled runtime allow a small testable installation. Compare .NET and PostgreSQL on concurrent server workloads, SVG and WebGL on large drawings, and a browser launcher and Tauri on offline lifecycle before committing to a production stack. Pin dependencies. Audit redistribution terms and retain notices before distribution.
- ADR 002. Use feature PRs. GitHub returned 403 for protection and rulesets. Keep private visibility and local push guard. This cannot enforce review across accounts. Require Windows verification and independent review on main when entitled.
- ADR 003. Treat all sketches as unverified. A site, equipment or jurisdiction entry is never evidence by itself. No compliance or engineering inference from symbols.

- ADR 004. Reuse the Node API and SQLite store on a single private host for the office foundation. Explicit TLS configuration and one private interface keep the Windows loopback deployment separate. Evaluate throughput, managed deployment and PostgreSQL before larger deployments. Keep late drafts separate from immutable history.
