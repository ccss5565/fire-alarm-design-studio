# Continuity and development procedure

For every new application version, including each patch, create a distinct private dev/<version>-incomplete branch at the verified prior checkpoint before committing changes. Never reuse a prior version branch, retarget its draft PR or push this version there. Verify package.json, the local branch, remote parent and final SHA. Keep a separate draft PR per version.

At startup read MASTER_PROMPT.md, REQUIREMENTS.md, PROGRESS.md, HANDOFF.md, TASKS.md and the supporting root documents. Inspect git status -sb, git log -5, git remote -v and git branch -avv. Fetch origin if reachable. Compare the local tip with the latest remote checkpoint, inspect differences and untracked work, and confirm application, spec and schema versions. Avoid destructive resets. Run npm ci --ignore-scripts and npm run verify, recording the result before editing. Resume the highest priority unblocked task in owner scope.

Checkpoint coherent work after each task, before migrations, major changes, context loss or handoff, and every 15 minutes of active work where timing permits. Use task boundaries if interrupted. Keep work on a clearly marked incomplete branch. Preserve the spec and record IDs, changed files, base, results, failures, decisions, blockers, migration state and next actions in PROGRESS, HANDOFF, TASKS and evidence. Run npm run status, verify, commit, push privately and compare the remote SHA. Keep unfinished changes labelled and never claim remote durability while offline. Never commit real customer data or secrets. No scope reductions or releases without owner approval.

## Independent review gate

Per ADR 006 (owner decision, December 17, 2026), independent software/security review is required exactly once per release, performed on the release candidate before that release. It is not required for each version milestone merge. Milestone merges still require the draft PR, green Windows verification on the exact candidate, recorded owner acceptance and owner approval. The single pre-release review covers the aggregate changes since the last release; keep per-milestone evidence current so that review can proceed without rework.

Recover by cloning the latest development branch into a clean folder without relying on chat, reading the above, comparing versions and rerunning the baseline. For interruptions inspect code and surviving local changes before trusting the dashboard. If offline, preserve local commits and reconcile divergence before pushing. Record differences. Exercise interrupted and disconnected recovery separately and have a fresh maintainer confirm the next task. Never use a passing software test as engineering approval.

## Always maintain the changelog

For all development work, update CHANGELOG.md at each meaningful checkpoint, including fixes, feature work and changes to release procedures. This applies across sessions and independently of the task type.

## Known Issues versioning

For an owner-requested Known Issues run, increment only PATCH once per batch. Keep that version throughout fixes, CI retries and documentation checkpoints. Keep the application, launcher, setup, package metadata and changelog aligned. Maintain CHANGELOG.md as work proceeds, in the same commit as each meaningful change. Separate verified changes from work still pending. Keep the specification and database version independent.

## Recovery verification

Clone the current dev/<version>-incomplete branch into a fresh directory when connected. Verify the remote head by commit and compare the file tree. Inspect git status --short including untracked files before relying on the dashboard. Rehearse a missing checkpoint and a disconnected fetch separately in disposable repositories. For disconnected work, retain the local commit, check ancestry after reconnection and reconcile before a normal non-force push. Have a fresh maintainer independently identify the next task. See evidence/recovery.md for the latest exercise and evidence/m1-review.md for the earlier baseline.

After cloning the development branch, compare with independently obtained GitHub IDs using `node scripts/check-recovery.mjs COMMIT_SHA TREE_SHA`. This checks local state only. Confirm remote freshness separately. See evidence/recovery.md and TESTING.md.

## Owner decision on GitHub Free

Apply ADR 005 in DECISIONS.md. Keep the repository private. Use the draft PR, Windows checks and manual review before merge. GitHub Pro and server-enforced protection are not development prerequisites. Keep the separate office test pending until the owner makes a test environment available.
