# 0.11.0 one-floor plan-automation design evidence

December 20, 2026 · application `0.11.0` · source specification `0.1.0` · project schema `1`

## Scope and approval state

Specification: `docs/superpowers/specs/2026-12-20-one-floor-plan-automation-design.md`.

The owner approved the simplified direction and final workflow presentation. The written specification is awaiting explicit owner review. That future approval authorizes a separate implementation plan only; neither the plan nor implementation is approved yet.

Branch `dev/0.11.0-incomplete`; base `348e6ce85c4032b5e609ca55e2085b648e3c6538`; base tree `3451e8a2bc1ffce261ccf5bb89eafb59fca3cec8`. M7 remains separate on `dev/0.10.0-incomplete`, with draft PR #14 open/unmerged and all 14 owner demonstrations Pending.

## Supplied-document inspection

The main agent inspected the supplied source and target documents before writing the specification. The one-page source is E104, Building Type 3 – Flats, First Floor Electrical Plan (North), with title-block scale 1/8″ = 1′-0″. The 18-page target set has FA-5, 1st Floor Area-N Fire Alarm System Plan, on PDF page 5. FA-1, FA-2 and FA-18 were also inspected for legend/equipment, overall-plan and riser context. The supplied 1024 × 1024 OnGuard logo was visually inspected.

| Artifact | Bytes/content identity |
|---|---|
| E104 source copy | `ded6edbf49f1734a190767671f28c016a23b96eb5435e937127fe2f773668be8` |
| 18-page target reference copy | `50af13646875fb3bdbc51ff7b064c3dee5fbedd9f76dbd8e03f204f9515d8aaa` |
| OnGuard logo copy | `0c8bc8dbc68cc1d9dd5163669071c38eca42fedceb7da9af6a7ec7e512012468` |

The copies and review renders remain ignored under `artifacts/owner-samples/`; owner-project originals/customer data are not committed. The reference legend identifies Potter AFC-1000, PSN-1000(E), PAD300-PD/HD with PAD300-6DB, PAD100-PSDA, PAD100-RM, PAD100-SIM, PE-4XHS-FR, PE-HSW, PE-STW and PE-LFHNW. The spec requires actual evidence-backed models needed by FA-5 and forbids silently substituting M7's different fixture models.

## Main-agent self-review

The complete written specification was read after drafting and checked against the settled owner decisions.

| Review area | Result |
|---|---|
| Five-step upload → room review → Generate/compare → export → reopen flow | Covered in specification §§4 and 14; no tracing or separate calibration exercise |
| E104 to one FA-5-style sheet; later complete package | Bounded in §§1–3 and 16–17; full 18-page generation excluded from the first cycle |
| Exact reference symbols/layout and OnGuard branding | Covered in §§8–9; First Response and reference-designer credentials prohibited |
| Deterministic vector approach; no external AI | Covered in §5; AI vision only a possible later separately approved fallback |
| Exterior scale detection plus required user verification | Covered in §5.4; title text is a hint, never silent calibration |
| One cropped/highlighted room per page; Back/Next/Skip | Covered in §4.2; Next confirms, Skip remains unresolved and cannot invent requirements |
| No ceiling-height/slope questions in this test | Covered in §4.1 and §17 without deleting future engineering requirements |
| Requirements, exact equipment, compatibility, placement, IDs, routing and calculations | Covered in §§6–7 with traceable citations and independent arithmetic |
| No production E104/FA-5 hard-coding | Explicit in §§2, 7, 9, 13 and 17; reference observations are test-only |
| Atomic generation, no preview writes, recovery and reopen | Covered in §10; schema remains 1 and historical M6/M7 records retain their contracts |
| Missing/conflicting evidence and unknown states | Scoped blocking in §11; unknown never becomes Pass |
| Testing and owner versus engineering approval | Covered in §§13–15; software success is not engineering approval |

### Corrections made during self-review

1. Replaced an undefined numerical scale-conflict tolerance with explicit display of every conflicting measured/computed scale and required user selection/correction. No hidden tolerance or default resolves conflict.
2. Clarified editable room types: catalogued types plus Unresolved/other; custom labels remain unresolved until mapped to a supported type.
3. Removed the optional stored-versus-regenerated PDF ambiguity. Generated PDF bytes, SHA-256, scene/output digest and generator/library versions are stored; regeneration is comparison-only and does not create a revision.
4. Checked for placeholder markers, unresolved output alternatives and sample-coordinate loopholes; none remain in the specification.

No independent reviewer or subagent was used for this self-review. No owner acceptance or engineering approval is inferred.

## Verification boundary

The isolated worktree began cleanly at the verified base. `npm ci --ignore-scripts` added 83 packages with zero vulnerabilities.

The required pre-edit `npm run verify` passed TypeScript and production build/assets, then stopped making progress during Node after two account-test failures. It was stopped after several minutes; Chromium did not start. This baseline is incomplete, not green, and no final Node counts are inferred. Partial output: `artifacts/diagnostics/plan-automation-0.11.0-baseline-incomplete.log`.

After the documentation/version checkpoint, `npm run status`, `npm run check` and `npm run build` passed. Production build retained the inherited chunk-size, module-directive and dynamic-import warnings. `git diff --check` and the package/package-lock 0.11.0 consistency assertion passed. These checks validate the inherited application plus documentation/metadata changes; they do not demonstrate any proposed plan-automation behavior.

Written-spec checkpoint `f99b0c4a67400366022bcd479fb3fd49b2a11129` (tree `7a4cfdbf401323c0972c5b50c6879844a06b8010`) was non-force pushed, fetched and local/remote matched; GitHub independently returned the same commit. Separate draft PR #15 is open and unmerged. Next: obtain explicit owner review of the written specification. No implementation, migration, merge, release, installation, real-equipment enablement or engineering approval is claimed.
