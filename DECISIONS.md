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

## ADR 006. Independent review once per release, not per milestone

Owner decision, December 17, 2026. Supersedes the per-merge independent-review expectation in ADR 005 and the "record independent review" wording previously in the milestone procedure. Independent software/security review is required exactly once per release, performed on the release candidate before that release is published. Milestone merges into main no longer each require an independent review; they still require the version's own draft PR, green Windows verification on the exact merge candidate, recorded owner acceptance and explicit owner approval.

Rationale: per-milestone reviews duplicated effort across small increments while the release itself remained the actual decision point. The single pre-release review covers the aggregate changes since the last release, using the per-milestone evidence (acceptance records, verification logs, review summaries) maintained under the continuity procedure. Reviews already completed for individual milestones (such as the 0.6.0 review of December 17, 2026) remain valid evidence feeding that release review.

This changes process timing only. It does not weaken any release gate: no release, migration, installation, production NFPA content, real-equipment enablement or engineering approval is implied by any milestone merge.
