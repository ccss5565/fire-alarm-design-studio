# Decision log

All stack decisions are provisional development defaults. Production selection and ownership determination remain open. Owner decisions below supersede earlier defaults where stated.

- ADR 001. Use TypeScript, React and SVG with Node 24 and built-in SQLite for this increment. The local machine has Node and no .NET SDK. Shared types and a bundled runtime allow a small testable installation. Compare .NET and PostgreSQL on concurrent server workloads, SVG and WebGL on large drawings, and a browser launcher and Tauri on offline lifecycle before committing to a production stack. Pin dependencies. Audit redistribution terms and retain notices before distribution.
- ADR 002. Use feature PRs. GitHub returned 403 for protection and rulesets. Keep private visibility and local push guard. This cannot enforce review across accounts. Require Windows verification and independent review on main when entitled.
- ADR 003. Treat all sketches as unverified. A site, equipment or jurisdiction entry is never evidence by itself. No compliance or engineering inference from symbols.

- ADR 004. Reuse the Node API and SQLite store on a single private host for the office foundation. Explicit TLS configuration and one private interface keep the Windows loopback deployment separate. Evaluate throughput, managed deployment and PostgreSQL before larger deployments. Keep late drafts separate from immutable history.

## ADR 005. Private repository on GitHub Free

Owner decision, December 13, 2026. Supersedes the enforcement dependency in ADR 002 for FAS-098 and FAS-113. Continue on the private personal repository without GitHub Pro. Main already had enforcement off and no required checks. Do not wait for paid protection, change the plan or publish the repository.

Use an incomplete development branch and a pull request. Before merging, verify the current Windows job and record independent review on the PR. Keep the local main push guard. This process relies on contributors following the procedure. GitHub does not block a direct push or an unreviewed merge. The original specification remains intact for traceability. No test, review, engineering or release approval is implied.

M1 development can close on the verified foundation. The owner separately asked to keep the office workstation test pending. It remains part of release acceptance under FAS-225 and FAS-230. No deployment or installation authorized.

## ADR 006. Version branches and completed milestones

Owner decision, December 13, 2026. Start a new development branch for every new application version including patches. Retain the private repository and review process in ADR 005. When a milestone is complete, merge its version branch into main through its own pull request. Check the current source, resolve any conflicts with main, record independent review and verify Windows on the exact candidate. Use a merge commit, retain the version branch and all prior versions, and confirm the merged SHA and tree. Keep incomplete work off main. A milestone merge is development history only. It does not publish a release, install software or grant engineering approval.
