# Resume 0.1.1 on dev/0.1.0-incomplete

Windows 0.1.1 at 183a863b55751343406e670f2aee1ddb81736e13 passed push 49059637166 and PR 49059640306. Push passed 21 Node tests, nine browser scenarios, both scopes, four shortcut choices, populated upgrade, reinstall and uninstall. Local Edge launch failed and Chrome timed out. See evidence/installer-retry.md. Independent local verification passed.

Local Git metadata is read-only at 26923ac. Compare the working files to the private remote checkpoint before reconciling. Preserve all differences. Spec 0.1.0 and schema 1 unchanged. Do not bump this batch.

The verified unsigned installer, sidecar and ZIP are in artifacts/Windows-0.1.1. See evidence/installer-retry.md. Do not install. Keep PR 1 in draft. No release or engineering approval.

M1 FAS-022 and FAS-226 on e95da7e. Added one local editor per project, read-only viewing, renewal, expiry, retry and backup after interrupted access. The verified 183a863 installer predates this change. Check both Windows jobs for the new checkpoint and record results. Retain all open visual and engineering checks. Identity, persistent audit and recovery remain separate work.
