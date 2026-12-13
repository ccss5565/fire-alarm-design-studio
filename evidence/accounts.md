# Local accounts

M1 local accounts on 3f6adb4 (FAS-022, 226, 254). Added first-administrator enrollment, Argon2id sign-in, per-account preferences, Manager and User grants, service checks for creation, edits and leases, logout and expiration. Local 24 Node tests, build, packaged restart and 16 retention cases passed. Edge launch failed locally. Hosted checks pending.

- App 0.1.1, specification 0.1.0, project schema 1. The account database is separate. No project migration or installation on the owner PC. Keep c6c2944 distinct.
- server/accounts.ts, api.ts, start.ts and leases.ts implement the local boundary. src/Accounts.tsx, accounts.css, main.tsx, Editor.tsx and useEditorLease.ts expose sign-in, local account creation and view-only status. Windows Studio.cs supplies setup codes. Profile.cs, TestProfile.cs, START.txt and verify-installer.ps1 cover retention and package probes.
- The new accounts.test.mjs initially saw 200 instead of 401. Updated projects, leases, profile, package and browser fixtures to sign in to isolated test profiles. local-user.mjs, signedIn.ts and playwright.config.ts use per-run disposable inputs. accounts.spec.ts covers creation, viewer access and sign-out.
- README, SECURITY, DATABASE, API, KNOWN_ISSUES, CHANGELOG, PROGRESS, HANDOFF, TASKS, STATUS, REQUIREMENTS and evidence track this checkpoint. Account recovery, MFA, fine-grained isolation, durable audit and user review remain open. No production approval.
