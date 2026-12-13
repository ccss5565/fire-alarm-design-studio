# Milestone 1 foundation review

**0.2.0 development build e56de7d** tested on December 13, 2026. The specification remains 0.1.0 and the project schema remains 1. GitHub enforcement is open. No release authorization or engineering acceptance.

## What passed

| Area | Evidence | Limits |
| --- | --- | --- |
| Source and delivery | [Push](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49114699455) and [pull request](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49114703231) both passed. The local normalized tree of 116 files matched b37abb9d17283d7463931ecef4092c15d579f578. | This checkout still has read-only Git metadata at 26923ac. Do not reset it. |
| App and roles | Each Windows run passed 30 Node tests, 14 Edge scenarios and all 16 synthetic retention cases. Push finished installer checks at 13:25 UTC. Node reported zero failed, cancelled or skipped. Browser suite reported 14 passed, no remaining scenarios. | Hosted Windows results cover isolated test data. Local Edge failed to launch. No independent security assessment or physical mobile test. |
| Desktop | Both scopes, four shortcut choices, populated 0.1.0 upgrade, reinstall, signed-in persisted project, and silent removal passed. Checked the [history and phone screenshots](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49114699455/artifacts/16676711900). | No interactive 0.2.0 install, removal or physical offline test on the owner machine. Previous installed build remains c6c2944. |
| Office | A temporary certificate and validating client exercised HTTPS enrollment, sign-in, create, read, lease contention and origin handling with the same API. See [deployment](../OFFICE.md). | Localhost TLS fixture only. Live private network, service management and organization acceptance untested. |
| Recovery | Encrypted project archive restored to an empty folder. Changed archive rejected. History restore produced revision 3 and retained revision 2. Restart and reauthentication recovered an interrupted edit. | A change that never reaches the service is not recoverable. Project archives deliberately exclude account data. Network destinations need deployment testing. |
| Upgrade and rollback | Separate local probes started the actual c6c2944 and f3d836a server readers in temporary synthetic profiles, wrote a draft, upgraded to e56de7d, enrolled a factor and compared the complete project. The f3d836a reader reopened its pre-enrollment backup with the original account and project. | These are database probes. The packaged Windows upgrade job uses the original 0.1.0 installer. |

## Artifact verification

[Private unsigned Windows x64 ZIP](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/49114699455/artifacts/16676342338) from the push job. Expiration reported as December 20, 2026. Both the ZIP digest and extracted executable matched. The executable also matched its checksum sidecar. The PR job builds a separate binary. Never substitute its hash.

- ZIP SHA-256 `b13fa87704caf0e009e5aa44f72714d4ab904b29286ad4754839fd401c9843c6`
- EXE SHA-256 `7C2EDD00A5F7510FF4C4493322ECF8F78060F49CF9B7796AE90A46DB8B559EA8`
- Screenshot ZIP SHA-256 `7c6be7306018a08a5de893502e62409e34f0c4c036f7d54b256c945faab2c483`

## Continuity

Startup normalized and compared all 50 modified and untracked files at f3d836a. Branch metadata could not fetch because FETCH_HEAD is read-only and shell DNS was unavailable. GitHub connection confirmed development heads and hosted clean checkouts. The working directory has no unaccounted source changes at e56de7d.

A disposable interrupted-work exercise detected a new file absent from its handoff. A separate disconnected exercise retained the local synthetic commit across a failed fetch and checked ancestry before restoring contact. Local Git shell transport failed on an MSYS permission, so a Git bundle and a fresh temporary checkout verified the synthetic file and matching commit 414ed52e0d5902929cf85ccf8c404539ab63ba31. This SHA belongs only to the disposable test. No real branch was rewritten.

A fresh maintainer without prior chat recovered the correct task at e56de7d and independently confirmed both job results, 69 changed file hashes and 47 unchanged files. The isolated offline install, 30 Node tests, type check and build passed. Local Edge failed at launch for all 14 scenarios. Direct clone remained blocked by DNS. The next recovery test must repeat with a genuine remote clone in a connected environment.

## Remaining gate

The GitHub settings form expressly states the rule will not be enforced for this private repository with its current entitlement. The proposed main rule selects one review, the GitHub Actions Windows verification check and an up-to-date branch. Saving requires account confirmation. Neither saving nor enforcement is confirmed. No account plan, repository visibility or ownership changes were made. Keep the draft open and retain the local pre-push guard.

Verify enforcement without changing repository privacy. Complete a separate authorized workstation test with synthetic data. Independently evaluate wider performance, security, backup destinations and engineering requirements at their release gates. Do not use this build for field work.
