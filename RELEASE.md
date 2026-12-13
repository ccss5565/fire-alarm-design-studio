# Release control

0.x builds are internal development versions independent of the source draft and schema. No public artifacts, production tags or updates. Require documented independent PR review and passing CI on the exact source under ADR 005, audited dependency inventory and licenses, signed immutable artifacts, verified hashes and approved resources. Verify exact clean installation, populated baseline upgrade, rollback, interrupted update, data preservation and offline use. Verify server and PWA cache transitions separately. Retain the prior compatible binary and tested database backup as a pair. Require independent engineering and security review and explicit owner approval.

Windows development pipeline uses windows/studio.iss, a bundled Node runtime, local user data and a .NET Framework launcher. CI calls windows/verify-installer.ps1 only on a disposable hosted runner. Check SHA256 and logs on the exact job. A repeated installation of the same binary is a preservation check. A real prior-version upgrade and rollback remain mandatory. No signing key, update feed, release tag or production authorization is configured.

## Version policy

Always keep the changelog current for every development task, not only Known Issues batches.

For an owner-requested Known Issues run, increment only PATCH once per batch. Keep that version throughout fixes, CI retries and documentation checkpoints. Keep the application, launcher, setup, package metadata and changelog aligned. Maintain CHANGELOG.md as work proceeds, in the same commit as each meaningful change. Separate verified changes from work still pending. Keep the specification and database version independent.

## Version branches

For every new application version, including each patch, create a distinct private dev/<version>-incomplete branch at the verified prior checkpoint before committing changes. Never reuse a prior version branch, retarget its draft PR or push this version there. Verify package.json, the local branch, remote parent and final SHA. Keep a separate draft PR per version.

## Completed milestones

When a milestone is complete, merge its version branch into main through its own pull request. Check the current source, resolve any conflicts with main, record independent review and verify Windows on the exact candidate. Use a merge commit, retain the version branch and all prior versions, and confirm the merged SHA and tree. Keep incomplete work off main. A milestone merge is development history only. It does not publish a release, install software or grant engineering approval.
