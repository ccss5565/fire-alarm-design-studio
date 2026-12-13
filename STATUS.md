# Development status

Application 0.2.0 · specification 0.1.0 · **Pre-production, release blocked**

4 of 223 source requirements verified (1.8%). Scope includes compound requirements. This count does not measure effort or approval.

- Not started — 166
- In progress — 50
- Awaiting verification — 1
- Verified — 4
- Blocked — 2

## Last recorded evidence

Last confirmed remote checkpoint [e8e2a7a](https://github.com/ccss5565/fire-alarm-design-studio/commit/e8e2a7aa82e54a3bd04d262f05eae65202a49ecc). Newer work needs separate verification.

M1 recovery on e8e2a7aa82e54a3bd04d262f05eae65202a49ecc, December 13, 2026. FAS-098, 113, 328 and 337. A fresh maintainer confirmed the same M1 priorities. Recovered all 117 files and the original Git tree. Added separate interrupted and offline tests, a commit and tree check, and an isolated browser service. Local Chromium passed all 14 cases after fixing the OCR origin check. Hosted clone and Windows checks pending. See [recovery evidence](evidence/recovery.md).

High and critical issue counts unknown. No completed security assessment or scan recorded.

## Work queue

**Current** - M1 remains open for GitHub enforcement on private main and confirmation of the review rule. Do not change plan, visibility or ownership without explicit owner authorization.

**Next** - Confirm the hosted recovery clone and both Windows jobs. Verify the office client on a separate authorized workstation with synthetic data. Preserve draft PR 1 and installed c6c2944. Keep M2 behind M1.

**Blockers** — The current private GitHub plan does not enforce main protection. See [M1 evidence](evidence/m1-review.md). Separate qualified engineering, licensing, security and owner reviews remain open.

[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)
