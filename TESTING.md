# Verification

Use Node from .nvmrc. Run npm ci --ignore-scripts then npm run verify. The repository suite checks the exact specification digest, file exclusions and generated matrix. Keep synthetic examples only. CI runs on Windows and retains a dependency inventory. Evidence records are scoped to the tests actually run.

Before release also test clean install, populated upgrade, rollback, uninterrupted offline use, authorization, concurrency, large plans, supported browsers, independently computed engineering fixtures and approval gates. See MASTER_PROMPT.md sections 11 and 22–37.

npm run verify now includes TypeScript, the Node suite, Vite and real Edge tests against isolated temporary databases. Screenshots go to artifacts/. Set STUDIO_BROWSER=chrome to exercise Chrome separately. Edge mobile viewport is not physical-device testing. Offline shell test uses browser network emulation. No release gate is satisfied by that alone.

tests/import.spec.ts uses browser-generated PNG and two-page PDF input, synthetic linework and malformed image data. It checks rendering, independent scales, reopening and byte-preserving backup. It does not establish drawing fidelity on real plans.

node scripts/package.mjs builds and exercises the packaged backend from a completed client build. tests/package.mjs checks the service with a temporary profile and an ephemeral loopback port. CI repeats against the installed files and verifies retention through reinstall and removal. The package backend check does not exercise the launcher UI or prove real upgrade safety; the separate native launcher harnesses below cover their specified UI transitions.

See the [first Windows baseline](evidence/0.1.0.md) for hashes, evidence and scope. The added Recent projects scenario verifies that the existing-system sample can be reopened without changing the source example.

When opening a sample or a recent project, wait for editor content before reading device counts. The URL changes after the storage request resolves. Keep the initial nonempty assertion and assert the saved count after reopening.

0.1.1 checks migration, preferences, generated icons, selective retention and the populated upgrade. On Windows run ./windows/test-profile.ps1. Hosted installation tests require the exact SHA-256-pinned 0.1.0 installer from run 49031028276. Preserve that original before artifact expiry. An unavailable baseline must be reported explicitly.

Migrating browser mode to the local profile exposed an Advanced mode hit-test gap. The browser regression now targets the actual symbol and waits for preference persistence before reload.

Simple and Advanced mode persist across browser contexts in the same local profile. The drawing test explicitly selects Simple for the Draw route command.

Office and recovery checks need PowerShell 7 for a disposable test certificate. Run node --test tests/office.test.mjs tests/interrupt.test.mjs tests/archives.test.mjs. The browser history tests verify a new revision after restore, a backup run, and signing back in to recover a staged edit. The runner uses a unique temporary output directory on each run.

## Recovery baseline

On a private development push, verify a fresh single-branch clone against the push SHA and the GitHub commit tree before installing dependencies. The PR job still tests its merge ref. A moving branch should fail the clone check. Inspect the newer tip before retrying. For a manual check use the full commit and tree IDs from GitHub with `node scripts/check-recovery.mjs COMMIT_SHA TREE_SHA` in the clone root. This does not contact the remote. Run `node --test tests/recovery.test.mjs` for isolated interruption and disconnected scenarios.

Each browser run starts the same server API on a temporary port. The default remains Edge. For a local comparison only, set STUDIO_TEST_EXECUTABLE to the absolute path of a trusted Chromium executable before npm run verify. Record the browser version separately. The packaged restart test covers the server entry point.

For dashboard evidence record one entry per completed Windows run in evidence/current.json under runs. Use the source commit, run ID (job), UTC finish time (completed), counted suites, total, passed, failed, skipped and notRun. Count only enumerated cases and link to the job evidence. Do not infer totals from a green job alone. Use an empty list when no counts are known and keep the reason in the tests summary. Run npm run status.

0.3.1 launcher clipboard coverage uses windows/TestLauncher.cs and tests/launcher.test.mjs. The Node runner compiles the production launcher with a test-only STA harness that uses a synthetic setup code without starting the service, opening a browser or accessing a profile. It exercises native selection/copy, the actual button click event, non-secret confirmation and secure clearing, then clears the synthetic clipboard value. Interactive Windows acceptance still covers real mouse and keyboard copying, browser paste, successful and incorrect setup codes, and post-enrollment clearing.

0.3.1 launcher shutdown coverage uses windows/TestShutdown.cs and tests/launcher.test.mjs. The Node runner compiles the production launcher with a separate test-only STA harness and a copied synthetic executable named node.exe. Its child mode reads standard input to EOF and delays only its own exit; it never opens a browser or accesses a real profile. The original delayed FormClosing/Exited reproduction must show the stopped message and disable Open workspace after the service exits. Further cases cover canceled confirmation, graceful close, unexpected-exit diagnostics and fresh-instance state. The harness cleans up only its synthetic processes and never force-kills the production service. Interactive Windows acceptance still covers delayed and canceled close, ordinary restart, project persistence, and the installer's default-on launch checkbox, selected launch and cleared opt-out.

0.3.1 first-run coverage uses tests/enrollment.test.mjs and the independent tests/totpFixture.ts Base32 decoder and HMAC-SHA1 calculation. The fixture has no production encoding or OTP imports and checks canonical vectors, enrollment URI fields, accepted time steps, outside-window rejection, expiry and attempt limits. tests/enrollment.spec.ts intercepts Set-Cookie responses and clears cookies stored by route.fetch to prove blocked cookies create no account, retry permits setup, and interrupted enrollment resumes through sign-in. It also checks local SVG QR presentation, matching manual fallback and the absence of external HTTP origins. These automated checks do not replace separate Google Authenticator and Microsoft Authenticator phone scans, later sign-in, manual-entry and Windows cookie acceptance in a disposable profile. Do not retain enrollment secrets, QR images, generated codes or recovery material in evidence.

M2 uses tests/geometry.test.mjs and tests/geometry.spec.ts for scale boundaries, invalid outlines, electrical separation, drag correction, locking, visibility, autosave and reopening separate floors. tests/architecture.test.mjs and tests/revisions.test.mjs cover evidence identification, difference regions, review state and unchanged geometry. Five import browser scenarios cover offline recognition, editable assumptions, confirmed DXF geometry and original-byte persistence without implying scale. Two revision browser scenarios cover upload choices, later comparison, retained originals, clouds, affected-item review and persistence. The workspace print scenario overrides window.print and checks the vector sheet, draft footer and hidden editing controls under print media. See evidence/m2.md. Raster comparisons require visual review; these tests do not establish real-plan fidelity, semantic revision detection or engineering approval.

## M3 verification

Run with Node 24.19.0 and PowerShell 7.5.4 available. `npm run verify` builds before Node tests because catalog API coverage reads `dist/coverage.json`. M3 Node suites cover canonicalization and independent SHA-256 vectors, strict source/fact/package schemas, exact compatibility, all production coverage rows, separate catalog SQLite/attachment recovery, immutable packages and G3/G4 separation, authenticated/authorized APIs and rate limits, schema-1 engineering transitions, independent Decimal fixtures, five rule outcomes, explicit catalog application, staged upgrades, encrypted restore, snapshot-only replay, and historical imports. Edge (Chromium) scenarios cover administrator/read-only workflows, missing/conflicting evidence, source recovery, rule publication, explicit application and staleness, staged/canceled upgrades, offline operation, and repeated historical copies.

The pre-Task-14 baseline at `eabef4bf538d419f0b54679cac63944973643bcc` was rerun locally after `npm ci --ignore-scripts` installed 83 packages and reported zero vulnerabilities. TypeScript, production build, all 148 Node tests, and all 33 Edge (Chromium) scenarios passed with zero failures or skips. This baseline is software evidence only and predates Task 14 changes. Final candidate totals and Windows artifact/run evidence are recorded in `evidence/m3.md` only after execution.

Useful focused commands are:

```bash
node --test tests/catalog*.test.mjs tests/engineering.test.mjs tests/electrical-typed.test.mjs tests/rules.test.mjs tests/saved-calculations.test.mjs tests/upgrades.test.mjs
node --test tests/catalog-recovery.test.mjs tests/archives.test.mjs tests/office.test.mjs tests/interrupt.test.mjs
npm run package:windows
pwsh -NoProfile -File windows/test-profile.ps1
```

The packaged-backend check copies the bundle to an isolated temporary location outside the checkout's dependency resolution and uses a disposable profile. It covers coverage loading, synthetic package publication, server-recalculated Decimal results, calculated-project persistence and validated historical-import replay after restart, in addition to static assets and orderly shutdown. Windows retention fixtures cover the separate current catalog database/journals/managed sources and the legacy `References/catalog.sqlite` location independently of projects and backups. The installer fixture removes the disposable catalog while retaining the project and requires sealed historical replay after actual reinstallation. No owner profile or existing owner installation is used. Local and completed hosted push/PR results, including the disposable installer and actual artifact hashes, are recorded in `evidence/m3.md`.

Independent expected electrical values live in `tests/fixtures/electrical.json`; tests must not generate expectations with the operation under test. Real-equipment NAC acceptance is field-only under the Task 13 owner decision and is not a software pass. Independent software/security review, office-workstation review, qualified professional source/rule review, and release remain separate pending gates in `evidence/m3-review.md`.

The 0.4.1 device-voltage patch has owner-approved written specification and implementation plan. Task 1 additive persistence passed full 150/150 Node plus 34/34 Chromium verification. Task 2's independent operation passed 22/22 focused electrical tests and full 157/157 Node plus 34/34 Chromium verification. Task 3's shared result had three expected absent-property red failures, passed 38/38 focused integration/operation/digest/replay tests plus TypeScript after correcting one arithmetically inconsistent planned conductor-resistance expectation, and passed full 162/162 Node plus 34/34 Chromium verification. Older projects, exact rows, recalculation, route/device staleness and unchanged sealed scalar replay are covered; the UI and browser workflows remain pending. Independent expected electrical values remain literal fixtures, and existing `radial-nac-drop@1` behavior is unchanged. Actual evidence and logs are in `evidence/m3-device-voltage-breakdown.md` and `artifacts/diagnostics/`.
