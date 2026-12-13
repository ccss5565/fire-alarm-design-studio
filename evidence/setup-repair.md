# Setup repair and M1 retry

## Verified repair

Build c6c2944 passed Windows push 49061704280 and PR 49061707917. All 23 Node tests, 11 browser scenarios and 16 retention combinations passed, including editor handover and reload. Silent setup passed both scopes, populated upgrade, shortcut checks, Program Files reinstall and removal. Local ZIP, EXE and checksum file matched. The owner confirmed the interactive repair worked on December 12, 2026. Recent project access and interactive uninstall retention remain unconfirmed.

- Source c6c29444cb0fa60a52e5360fb80c8d94c3087270 via [push](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49061704280) and [PR](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49061707917).
- Push artifact 16653309245, 35,988,744 bytes. GitHub ZIP SHA-256 37834d352f854922d3ae7c0d96ca11931992efef61a17f511182d7fe6d534cde matched before extraction.
- Job 150914596159 and the supplied .sha256 matched the 36,488,080-byte installer and the distinctly named local copy. SHA-256 48115EFA8EC2C12EA8B1C573CB7184C3BA05A726F7B541739A46155549553D6A.
- Local file artifacts/Windows-0.1.1/repair-c6c2944/Studio-0.1.1-Repair-c6c2944-x64.exe. No local installation by the assistant. The hosted reinstall used silent setup on clean fixtures, not the exact partial installation on the owner PC. Check Help for build c6c2944, recent projects and interactive retention separately. Never use 183a863.

## Prior attempts

- At 9b399db the sheet fix passed, but runs 49061423117 and 49061426629 still blocked editing on reload. Added atomic rotation of a retired editor ID in server/api.ts, server/leases.ts and src/useEditorLease.ts. API.md and both lease tests cover missing or delayed unload delivery. Local 23 tests pass. Hosted checks pending. No migration.

0.1.1 setup repair on 6d0934e. Withdraw build 183a863 after an interactive installation reached Saving uninstall information and raised an UninstallSilent expression error. File integrity checks passed but silent setup had hidden the defect. Do not run that earlier installer.

App 0.1.1, specification 0.1.0 and project schema 1 unchanged. No migration. NEXT-01 to NEXT-04, FAS-022 and FAS-226 remain open for wider review.

- windows/studio.iss uses CurUninstallStepChanged at usUninstall to run retention only during interactive uninstall. tests/setup.test.mjs failed before the change and passed after it. windows/verify-installer.ps1 checks log text and exercises All users reinstallation. No installer run by the assistant on the owner machine.
- Both 49061062144 and 49061067091 failed import screenshot capture and lease handover on reload. Updated src/Editor.tsx and Sheet.tsx to retain the sheet, src/useEditorLease.ts and server/api.ts to handle page exit, and tests/leases.test.mjs to check owner-only release. See API.md. Local parser, type check and all 23 Node tests pass. Port 46218 blocked local browser verification.
- Record updates in CHANGELOG, HANDOFF, PROGRESS, TASKS, KNOWN_ISSUES, STATUS and evidence. Pending hosted tests and artifact comparison. Retain independent interactive testing and engineering limits.
