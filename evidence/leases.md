# M1 editor coordination

## Result at c6c2944

Build c6c2944 passed Windows push 49061704280 and PR 49061707917. All 23 Node tests, 11 browser scenarios and 16 retention combinations passed, including editor handover and reload. Silent setup passed both scopes, populated upgrade, shortcut checks, Program Files reinstall and removal. Local ZIP, EXE and checksum file matched. The owner confirmed the interactive repair worked on December 12, 2026. Recent project access and interactive uninstall retention remain unconfirmed. The earlier attempts below are historical.

M1 FAS-022 and FAS-226 on e95da7e. Added one local editor per project, read-only viewing, renewal, expiry, retry and backup after interrupted access. The verified 183a863 installer predates this change.

- server/api.ts and server/leases.ts claim and renew leases per project with an attached coordination file. No project schema change or migration. No user identity or durable audit history.
- src/useEditorLease.ts, useProject.ts, ui.tsx, Editor.tsx, Sheet.tsx, Calculations.tsx and style.css guard autosave, shortcuts, device manipulation, import, calibration and calculation input. A reader may inspect, navigate and export. Refresh to get the latest revision and try editing. On interruption, retain unsaved edits and allow backup. A stale retry cannot silently replace another revision.
- tests/leases.test.mjs initially failed with 405 on the missing route. The completed test uses two services and a deterministic clock to cover simultaneous claims, independent projects, invalid requests, revision conflict, renewal, release, expiry and replacement. tests/projects.test.mjs retains restart coverage. tests/leases.spec.ts checks the two-tab handover and a simulated 423 during save.
- windows/Profile.cs and TestProfile.cs include coordination storage in all 16 retention cases. Updated API, DATABASE, KNOWN_ISSUES, CHANGELOG, HANDOFF, TASKS, PROGRESS, status and traceability records.
- Local type checking, 22 Node tests, build and retention passed. npm run verify encountered a busy local browser test port 46218. Confirm both hosted jobs. App 0.1.1, source specification 0.1.0, SQLite 1. No engineering approval or release.
