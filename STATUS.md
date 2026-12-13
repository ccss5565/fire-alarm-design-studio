# Development status

Application 0.2.0 · specification 0.1.0 · **Pre-production, release blocked**

4 of 223 source requirements verified (1.8%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 170
- In progress — 48
- Awaiting verification — 0
- Verified — 4
- Blocked — 1

## Last recorded evidence

Last confirmed remote checkpoint [f3d836a](https://github.com/ccss5565/fire-alarm-design-studio/commit/f3d836a2222f8ed22ec1b8c5ffa0ab74f16b576a). Newer work needs separate verification.

M1 access controls and recovery. Startup matched all 50 working files against f3d836a. Offline npm ci --ignore-scripts installed 53 packages in a separate copy. The git metadata test failed there. Workspace verify passed all 24 original Node checks and built. Local Edge failed to launch in all scenarios, then the runner stalled and was stopped. New TypeScript and 25 Node checks passed. Hosted verification pending. Existing identity stores get an integrity-checked database pair before adding tables.

High and critical issue counts unknown. No completed security assessment or scan recorded.

## Work queue

**Current** - Verify the identity build and finish revision recovery, history and backups.

**Next** - Complete the private server adapter and deployment tests. Check protection and recovery evidence.

**Blockers** — GitHub denied server protection. Separate qualified engineering, licensing, security and owner reviews remain open.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
