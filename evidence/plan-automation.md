# One-floor plan verification · 0.11.0

## December 23, 2026 · Packaged PDF check

The application at 862e3fd passed 1,096 Node checks in the worktree and clean clone. An earlier hosted build failed in the packaged runtime after browser verification. The isolated bundle lacked the PDF writer fonts and the lazy PDF.js parser. The packaging correction passed node scripts/package.mjs twice. In an isolated directory outside the checkout, the bundled Node process loaded native geometry support and extracted an operator list from a synthetic PDF. This check covers packaged PDF dependencies. Real project generation remains unverified. See recovery.md.

## December 23, 2026 · Page boundary correction

The 387643f clone reproduced a crop regression in tests/room-inference.test.mjs. Rejecting every path outside the page also rejected a legitimate crossing line. The correction tests exact closed-face vertices during room detection. All 67 extraction, generation, room inference and room detection checks passed. Local TypeScript, build/assets and all 1,096 Node tests passed with no skips. Windows run 51348686453 on dbf6dea failed at selectModel before any matching option had mounted. The test now waits for the actual option and passed two repetitions. See recovery.md for the checkpoint details.

The production worker on 387643f handled the 3,500-path and 5,200-path probes in 434.8 ms and 462.1 ms respectively. The latter rejected excess bytes. Both processed real browser input with progress gaps under 162 ms. Both exact owner checks again rejected partial clipping. The earlier packaged application again refused save and import while preserving the stored revisions and original bytes.

## December 23, 2026 · Recovery and review corrections

The clean clone of dbf6dea5638a6f33aafe2e9f9b8fb366e5bb329c matched GitHub. See recovery.md for the 143/144 Chromium result. Its cold extraction took 681.8 ms in Node and 170.1 ms in Chromium with a 69.2 ms maximum progress gap. The owner checks both stopped at unsupported partial clipping after 504.1 ms in Node and 842.1 ms in Chromium. Missing samples and deliberately mismatched bytes also failed as required.

With the production build, node tests/worker-responsiveness.mjs exercises the emitted worker with Playwright mouse and keyboard input. In the first measurement on that clone the 3,500-path page took 577.6 ms with 19 trusted pointer and 19 keyboard events and a 206.1 ms maximum progress gap. A 5,200-path input stopped at the size limit in 613.1 ms with 20 of each event and a 204.8 ms maximum gap. A separate repeat on the development build passed both checks. These are individual observations.

Further review reproduced an invisible room entirely beyond the PDF page. Fully off-page and partially clipped contours now fail before use. The first fix preempted the existing packed-path size diagnostic. Checking page bounds after the byte ceiling restored it. TypeScript and the focused 30 Node checks passed. The sign-out scenario passed five consecutive runs after the fixture cleanup correction. Verify the aggregate again on this follow-up.

## December 23, 2026 · Task 15 remains incomplete

Work started from 9a4daa84736fea6f6f8b7505d6e2c4cd5a5d5155 (tree f994755e8cab079ef90767210552c03c54d3ce73) on dev/0.11.0-incomplete, draft PR #15. Source spec 0.1.0 and project schema 1 are unchanged. No migration. The clean local baseline with npm ci --ignore-scripts and STUDIO_BROWSER=chromium npm run verify passed TypeScript, production assets, 1,090 Node tests and 142 browser tests. Windows runs 51333961892 and 51333949737 failed on that base. The test build now observes wizard drafts in the same layout commit as the controls. Public code no longer broadcasts drafts to the window.

## Public checks

- Windows 10.0.26300 x64, Core i9-13900H, 32 GiB RAM, Node 24.19.0 and Chromium 160.0.8195.19. Cold here means first extraction in a fresh test process or newly created worker. Fixture construction and loading the browser harness precede the timer. Filesystem caches were not flushed.
- A public 500-path, 150-text PDF took 193.4 ms in Node and 177.8 ms in a fresh browser worker in focused runs. Largest observed browser progress gap was 72.8 ms. The first smoke run handled 17 scripted clicks and 17 keyboard events. A separate production wizard upload verified a scale proposal using the shipped worker. These measurements cover extraction only. See the longer worker measurements above.
- Gamma and Delta have 36 ft and 33 ft spans. Original, translated, 80% scale, 90-degree PDF rotation and label changes exercise scale, room decisions, device placement, route endpoints, length, IDs and synthetic electrical results. The first offset routes overlapped the panel border. A bend between facing anchors fixes the observed collision while keeping sheet/wall checks. Each PDF also produces a candidate between dimension extensions and the exterior wall. That candidate is skipped and the result retains room-review-unresolved. The zero-finding generalization target is outstanding.
- The production source scan checks for reference sheet identifiers, the project title, branding, sample hashes and test imports. EOL provenance now records PDF page numbers instead of reference sheet labels. This changes the registry digest for new seeds. The symbol geometry is unchanged.

After independent review, npm run check passed and node --test tests/generation-performance.test.mjs tests/vector-plan.test.mjs tests/generation-routing.test.mjs tests/sheet-symbols.test.mjs tests/plan-generation-contracts.test.mjs passed 71/71 without skips. Both partial clipping regressions were verified. The aggregate run before this correction passed 1,094 Node checks. The updated aggregate must be verified on the pushed tree.

## Exact local inputs and remaining work

Run node scripts/verify-owner-plan.mjs with STUDIO_OWNER_SAMPLE_DIR pointing to the private originals. Default suites exclude the separate owner files. Missing input is an error. Ignored artifacts/owner-checks holds local diagnostics, browser scratch state and screenshots. Never stage owner outputs.

All three original digests matched. The loader verified the one-page E104, the 18-page reference with FA-5 on page 5 and the 1024 × 1024 logo. The command returned nonzero after running both checks. The initial worker configuration was present only in the harness. An initial diagnostic ignored clipping, which exposed a second size limit. Independent review showed that accepting arbitrary clips could turn invisible geometry into a room. The corrected parser accepts a proven full-viewport rectangle and rejects partial and nonrectangular masks before generation. The original includes partial masks. The size figures below are diagnostics from before that correction. They do not represent complete or usable plan geometry.

| Check | Observed result |
| --- | --- |
| Node diagnostic without clipping | Stopped after 1,220.9 ms. Required 6,886,902 bytes. |
| Chromium diagnostic without clipping | Stopped after 1,320.7 ms. Required 6,886,920 bytes. |
| Maximum serialized size | 2,097,152 bytes, unchanged. Investigate a lossless bounded representation across extraction, caching, requests, sheet and recovery. |
| Comparison | Independent private reference-target-index.json missing. Raw extracted text cannot establish device observations. |
| Electrical evidence | All 12 model entries incomplete. See plan-automation-sources.md. Production manufacturer selection remains disabled. |

Both checks currently cover prerequisites only. Successful analysis within 10 seconds, scale arithmetic on the actual source, real configuration/branding, 20-second Generate, independent full difference comparison, visual and semantic export checks and exact reopen remain unverified. Extend both owner scenarios when the source, index and reviewed evidence are ready. Do not substitute synthetic facts or suppress differences.

## Prior Windows package

Built dev/0.10.0-incomplete at 348e6ce85c4032b5e609ca55e2085b648e3c6538 in a fresh disposable checkout using npm ci --ignore-scripts and npm run package:windows. Set STUDIO_M7_PACKAGE to the unpacked Studio directory and run node tests/previous-generation.mjs. The probe ran its packaged node.exe and service.mjs --desktop against an isolated copy of a synthetic 0.11.0 project. No system installation or GUI test. Open returned HTTP 500 with a generic storage preservation message. After acquiring a lease, save and import returned 400. Project rows and original bytes matched after shutdown. Downgrade is unsupported. The old message does not specifically identify a newer schema.

## Owner acceptance

1. **Upload/answer — Pending:** select E104, choose New Construction and building use, choose panel/notification manufacturers, confirm OnGuard branding, and confirm the automatically detected exterior dimension/scale on the same basic page.
2. **Room review — Pending:** see each detected room on its own cropped/highlighted page; confirm or edit its type with Next, move with Back, and demonstrate that Skip leaves the room unresolved without invented requirements.
3. **Generate/compare — Pending:** click Generate once; inspect resulting devices, settings, IDs, circuits, routes and actionable issues; compare with PDF page 5 / FA-5 and review every listed difference.
4. **Export — Pending:** open the generated 30″ × 42″ vector PDF and verify reference symbols/layout, OnGuard Security Solutions logo/name, and absence of First Response or copied personal credentials.
5. **Save/reopen — Pending:** save, close and reopen; verify original plan, scale, room decisions, equipment/settings/citations, IDs/addresses/routes, calculations, generated sheet and comparison results persist without duplication.
