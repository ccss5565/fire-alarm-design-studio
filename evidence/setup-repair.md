# Setup repair and M1 retry

- At 9b399db the sheet fix passed, but runs 49061423117 and 49061426629 still blocked editing on reload. Added atomic rotation of a retired editor ID in server/api.ts, server/leases.ts and src/useEditorLease.ts. API.md and both lease tests cover missing or delayed unload delivery. Local 23 tests pass. Hosted checks pending. No migration.

0.1.1 setup repair on 6d0934e. Withdraw build 183a863 after an interactive installation reached Saving uninstall information and raised an UninstallSilent expression error. File integrity checks passed but silent setup had hidden the defect. Do not run that earlier installer.

App 0.1.1, specification 0.1.0 and project schema 1 unchanged. No migration. NEXT-01 to NEXT-04, FAS-022 and FAS-226 remain open for wider review.

- windows/studio.iss uses CurUninstallStepChanged at usUninstall to run retention only during interactive uninstall. tests/setup.test.mjs failed before the change and passed after it. windows/verify-installer.ps1 checks log text and exercises All users reinstallation. No installer run by the assistant on the owner machine.
- Both 49061062144 and 49061067091 failed import screenshot capture and lease handover on reload. Updated src/Editor.tsx and Sheet.tsx to retain the sheet, src/useEditorLease.ts and server/api.ts to handle page exit, and tests/leases.test.mjs to check owner-only release. See API.md. Local parser, type check and all 23 Node tests pass. Port 46218 blocked local browser verification.
- Record updates in CHANGELOG, HANDOFF, PROGRESS, TASKS, KNOWN_ISSUES, STATUS and evidence. Pending hosted tests and artifact comparison. Retain independent interactive testing and engineering limits.
