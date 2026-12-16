# Juniper Office battery sample evidence

**Date:** December 14, 2026  
**Branch:** `dev/0.4.0-incomplete`  
**Application/specification/schema:** 0.4.0 / 0.1.0 / 1  
**Implementation checkpoint:** `558541c8cbf14c15396f882a06f311c4d1207f93`

## Scope and implementation

The owner approved `docs/superpowers/specs/2026-12-14-juniper-office-battery-sample-design.md`, including the explicit zero-load refinement needed by the existing calculator. The implementation commit was privately pushed and matched `origin/dev/0.4.0-incomplete` before this documentation closeout.

Changed production files are `src/sample.ts` and `src/main.tsx`; tests are `tests/sample.test.mjs` and `tests/workspace.spec.ts`; user documentation is `README.md`. The third sample uses the existing native office geometry with 21 devices and five routes. Meridian Commons and Oakwood Clinic remain available and unchanged.

The synthetic base worksheet is 200 mA standby, 600 mA alarm, 24 hours, 10 minutes, factor 1.2, selected battery 7 Ah and charger maximum 8 Ah. Every device has explicit synthetic 0 mA standby/alarm contributions sourced as `Synthetic zero-load base arithmetic fixture; not equipment data.` These zeros isolate the base arithmetic and are not equipment ratings. Other device/route electrical inputs and unrelated supply inputs remain unknown.

Existing Decimal operations produce 4.8 Ah standby, 0.1 Ah alarm, 4.9 Ah raw, 5.88 Ah adjusted, 0.588 Ah Studio reserve, 6.468 Ah required and 0.532 Ah remaining.

## Test-first record

- `node --test tests/sample.test.mjs` initially failed because `batterySample` was not exported.
- The first implementation run exposed the plan's incorrect 20-device assumption; the actual existing office geometry has 21 devices, so the expectation was corrected without changing geometry.
- The next run exposed null battery outputs with blank device currents. The owner approved explicit synthetic zero standby/alarm loads. A new device-load assertion failed with `undefined` before the factory mapping was added.
- The focused factory test then passed one test with zero failures/skips, and `npm run check` and `git diff --check` exited 0. Factory checkpoint `f208a065fec244f48fc2d51afdc500d27ab62238` was privately pushed and remote-matched.
- `npx playwright test tests/workspace.spec.ts -g "Juniper Office"` initially timed out waiting for the absent sample card, as intended. The first post-implementation run repeated that result because the test service serves `dist` and the command had run before the build. `server/api.ts` confirmed the asset path; no production correction was made.
- After building first, the focused Node test and Juniper Office Chromium scenario passed with zero failures/skips. TypeScript, production build and diff checks exited 0. Implementation checkpoint `558541c8cbf14c15396f882a06f311c4d1207f93` was privately pushed and remote-matched.

## Complete verification

`npm run verify` exited 0 at the implementation checkpoint:

- TypeScript `tsc --noEmit`: passed.
- Production build: passed.
- Node: **149 passed, 0 failed, 0 skipped**.
- Chromium: **34 passed, 0 failed, 0 skipped**.
- The Juniper Office browser scenario verified every populated base input, 6.468 Ah required, 0.532 Ah remaining, initial reload persistence, a saved 9 Ah edit with 2.532 Ah remaining after reload, and a distinct fresh copy restored to 7 Ah / 0.532 Ah. Both original sample cards remained available.
- The build retained its existing chunk-size and Lucide `use client` warnings; Playwright retained the existing `NO_COLOR`/`FORCE_COLOR` warning. None was a test failure or new application behavior.

`npm run status` and `git diff --check` exited 0 after the verified implementation. Final documentation status/diff results are recorded by the closeout commit.

## Next acceptance action

The owner opens Juniper Office, reviews the battery worksheet, changes the selected battery, applies and reloads, then opens a fresh sample copy to confirm 7 Ah remains unchanged. Synthetic arithmetic and automated UI checks do not establish code-compliant placement, equipment ratings, professional approval or release.

## December 16 agent-operated browser recheck

Rechecked the sequence interactively in the embedded Chromium browser on remote-matched repository head `b2fae59760988e0973be2c6c8ee30e93e8fa5c69`, using a freshly built application, a new temporary isolated profile and synthetic-only account enrollment. No owner profile, customer data, credentials or recovery material was retained.

- All three original sample cards were available. Juniper Office opened with 21 devices and five routes.
- The initial worksheet showed base standby 200 mA, base alarm 600 mA, 24 hours, 10 minutes, adjustment 1.2, selected battery 7 Ah and charger maximum 8 Ah. Required was 6.468 Ah and remaining was 0.532 Ah; an initial reload retained those values.
- Changing only the selected battery to 9 Ah retained 6.468 Ah required and changed remaining to 2.532 Ah. Apply changes saved revision 2; another reload retained 9 Ah and 2.532 Ah.
- The 9 Ah selection displayed `1 limit exceeded` because charger maximum remained 8 Ah. The warning remained visible after saving and reload; it was not treated as a test failure or hidden.
- A fresh Juniper Office sample opened under a different project ID at revision 1 with 7 Ah selected, 6.468 Ah required and 0.532 Ah remaining, proving isolation from the edited copy.
- The temporary browser tab and service were stopped after the check.

This is an agent-operated synthetic browser result, not the owner's independent acceptance decision. Section 6 of `evidence/m3-review.md` and every independent review, field and release gate remain separate.

## Post-implementation repository state

The owner merged PR #6 as `3270a5ac1eec27bf640c31ea87d9c5e383266068`. The merge tree `0c76f2adbd2e89102a7de22daaa7a10df94a4fbc` exactly matches development head `ae5713cccecbff79818d738522e739951b6d6a0b`, and the development branch remains available. Codex completed code review on `ae5713c` with no findings or unresolved findings; its summary records no security review. The merge is development history only and does not close interactive, independent manual software/security/professional, office, field or release acceptance.
