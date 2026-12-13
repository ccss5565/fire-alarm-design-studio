# Windows 0.1.1 verification — withdrawn build

0.1.1 setup repair on 6d0934e. Withdraw build 183a863 after an interactive installation reached Saving uninstall information and raised an UninstallSilent expression error. File integrity checks passed but silent setup had hidden the defect. Do not run that earlier installer.

Windows 0.1.1 at 183a863b55751343406e670f2aee1ddb81736e13 passed push 49059637166 and PR 49059640306. Push passed 21 Node tests, nine browser scenarios, both scopes, four shortcut choices, populated upgrade, reinstall and uninstall. Local Edge launch failed and Chrome timed out.

Push artifact 16653226577 expires December 19 at 10:06 PM Eastern. ZIP SHA-256 from GitHub e6dc0dbbe5f1e3324d5ccf858fce0a81032ab6a34bc7679b24c3ce4036f29f64
Studio-0.1.1-unsigned-dev-x64.exe SHA-256 from job 150907904223 is 5036EA410FAFCFB5ACC923ED00AD471B4C451B451489C10C7DAEA6E2B552FC0D

Local check on December 12, 2026 from cde4245. The ZIP (35,984,442 bytes) matched the GitHub digest before extraction. Its only two entries were the installer (36,485,749 bytes) and .sha256 file. Get-FileHash matched the Windows job and the sidecar including the exact filename. Retained under artifacts/Windows-0.1.1. Did not execute or install. Spec 0.1.0 and schema 1 unchanged.

## Earlier failed attempts

0.1.1 NEXT-01–06, base 26923ac, spec 0.1.0, schema 1 unchanged. Both Windows jobs 49037430058 and 49037433787 failed at step 12. Removed duplicated fixture code inside the icon expression in windows/verify-installer.ps1. Parser errors fell from eight to zero. npm ci hit EPERM, initial verification lacked tsc. Offline npm install restored tools. Type check, 21 tests and build passed. Browser retry encountered port 46218 in use. Hosted verification and installer digest pending. Local Git metadata read-only. Reconcile with remote before continuing to M1.

