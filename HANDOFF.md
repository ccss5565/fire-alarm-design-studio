# Resume 0.1.1 on dev/0.1.0-incomplete

- At 9b399db the sheet fix passed, but runs 49061423117 and 49061426629 still blocked editing on reload. Added atomic rotation of a retired editor ID in server/api.ts, server/leases.ts and src/useEditorLease.ts. API.md and both lease tests cover missing or delayed unload delivery. Local 23 tests pass. Hosted checks pending. No migration.

0.1.1 setup repair on 6d0934e. Withdraw build 183a863 after an interactive installation reached Saving uninstall information and raised an UninstallSilent expression error. File integrity checks passed but silent setup had hidden the defect. Do not run that earlier installer. See evidence/setup-repair.md.

Local Git metadata is read-only at 26923ac. Compare the working files to the private remote checkpoint before reconciling. Preserve all differences. Spec 0.1.0 and schema 1 unchanged. Do not bump this batch.

Check push and PR jobs for the repair. Retrieve the new artifact separately and confirm both hashes. Keep PR 1 in draft. No local install, merge, release or engineering approval. M1 needs authenticated identity, audit and recovery follow-up.
