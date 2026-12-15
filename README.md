# Fire Alarm Design Studio

Private pre-production development · v0.4.1

[Development dashboard](STATUS.md) · [Scope](MASTER_PROMPT.md) · [Test evidence](TESTING.md) · [M3 evidence](evidence/m3.md) · [0.4.1 patch evidence](evidence/m3-device-voltage-breakdown.md) · [Handoff](HANDOFF.md)

Install Node 24.19.0 and run `npm ci --ignore-scripts` and `npm run verify`. Use `git config --local core.hooksPath .githooks` to guard against accidental pushes to main. Open a pull request for review. On GitHub Free, check Windows verification and independent review manually before merging. See [ADR 005](DECISIONS.md).

Use synthetic data only. The software has no verified engineering or approval capability.

[0.3.0 M2 verification](evidence/m2.md) · [0.2.0 development verification](evidence/m1-review.md) · [Tested Windows baseline](evidence/0.1.0.md) · [Remaining blockers](KNOWN_ISSUES.md)

![Synthetic project open in the local editor](evidence/editor.png)

## Run locally

Use Microsoft Edge on Windows. Run `npm run build` and `npm start`, then open [the local studio](http://127.0.0.1:4317/). Stop with Ctrl+C. The service binds only to this computer. After a build the runtime needs no external network. A cached browser alone cannot read or save projects.

### Local sign-in (development branch after c6c2944)

On the first start of this build, create the administrator with the setup code on the Studio launcher or the interactive npm start terminal. In the Windows launcher, select the read-only code and press Ctrl+C, or use **Copy setup code**, then paste it into **Setup code** with Ctrl+V. Use a unique test password of 15–128 characters. The old repair installer has no account screen. Existing local projects remain available to the first administrator. Enter the setup key in a time-based authenticator app and verify a code. Store the recovery kit offline. Recover account requires the recovery key plus the current password or a fresh authenticator code, then enrollment again. Use a disposable profile and synthetic drafts only.

Open My account to add people. Managers default to create and edit. Users default to view. Use Manage to change roles, disable an account or select shared projects. All changes invalidate that account's sessions. The administrator can read all projects. Others can view and export only their own or shared projects. Security activity lists sessions and recent changes. Sign in again after 15 minutes to make administrative changes. Save and close projects in all tabs before signing out. Sessions expire after 30 minutes without project activity or after eight hours. Do not rely on retaining unsaved edits at sign-out or expiry.

Open Meridian Commons, Oakwood Clinic or Juniper Office to edit a synthetic copy. Juniper Office includes populated synthetic battery inputs for checking the existing worksheet. Place a symbol, switch to Select to drag it and click it to edit or lock. Use Calibrate to confirm a scale or measure between two points in inches. Trace rooms and routes, then Finish. Advanced displays labels and both route types. The review list always retains unresolved engineering findings.

Export the visible floor as SVG, print the current vector sheet with an unverified-draft footer, or save a single-project .fads backup. Open backup creates a separate project; engineering evidence uses the validated historical-copy flow. Single-project .fads exports are unencrypted. Scheduled whole-project `.fadsenc` archives are encrypted and use a separate recovery key. Never enter confidential information. Local data stays in .data unless STUDIO_DATA is set.

## Calculations

Select **Calculations** in the drawing toolbar in either mode. Enter base loads, durations and ratings under **Battery & supply**. Under **Devices**, enter each symbol's separate currents and assign its routes. Use **Circuits** for lengths, wire properties and limits. **Issues** links to missing inputs and overloads. **Apply changes** saves the inputs with your project. Advanced mode shows the arithmetic. See [engineering limits](ENGINEERING.md).

## Catalog and saved engineering evidence

Open **Catalog** to inspect all manufacturer research targets and any capabilities derived from installed, validated packages. All five real first-slice candidates remain disabled. Administrators can prepare source references or attach digest-checked PDFs, edit strict fact drafts, record human source comparisons, publish immutable catalog/rule revisions, inspect separate G3/G4 history, import packages, and create rollback revisions. Entering a source URL never causes a server fetch. Synthetic fixtures do not enable a real model or pairing.

Use **From catalog** in a worksheet to preview an exact model/use/settings selection and explicitly apply each available sourced value. Existing manual values and sources are retained as previous-value evidence; missing facts remain blank and explicit zero is preserved. Calculation runs seal their decimal inputs, evidence, operation versions, outputs, findings, and attribution. Edits mark dependent saved results stale rather than rewriting history.

**Project impact** compares exact package revisions without saving. Cancel or close discards the preview. Acceptance requires the current project revision, appropriate authority, and active editor lease; it preserves historical runs and manual overrides while appending recalculated results. Global rollback never repoints a project.

Project exports and encrypted project archives contain derived engineering evidence and source metadata/digests, not manufacturer source documents or the global catalog. Saved calculations can be reproduced offline from sealed evidence without a current catalog or original manufacturer PDF. **Open backup** imports an engineering `.fads` file as a separate historical copy with a new project ID and no package installation or transferred approval. Catalog backup/restore is a separate non-overwriting workflow documented in DATABASE.md.

## Import plans

Select Import plan on the Floors panel. PNG and JPEG images, PDFs up to 25 pages, and simple ASCII DXF files are accepted up to 8 MiB each. Keep projects below 23 MiB including encoded files. The first import fills an empty floor or appends new floors. PDF pages become separate floors. Original bytes remain in the project. The canvas and SVG use raster previews up to 5200 pixels on the long edge, within the pixel budget. DXF previews show straight LINE and supported polyline geometry only. No blocks, annotations, curved paths or coordinate registration. Verify dimensions independently. Use only trusted synthetic test files.

When a project already has a plan, choose **Compare Drawings**, **Add Without Comparing**, or **Cancel Upload** before anything is saved. Compare floors with adjustable X/Y alignment, inspect raster-difference clouds and review affected device or route suggestions. Applying the comparison does not move devices, change routes or alter calibration. Accepting or dismissing a suggestion records review state only. Comparison records and both original files persist. Pixel differences require visual inspection and do not identify the architectural cause.

Use **Identify architecture** to review local PDF-text, bundled-OCR or supported DXF-layer suggestions. Edit labels and kinds, then confirm or dismiss each suggestion. Confirmed supported DXF layer geometry can be added to the floor. Recognition supplies no scale or engineering conclusion.

Review the suggested scale on each page, including any resizing. Scans use local English text recognition with no external recognition requests. Skip if unsure. For a two-point reference, enter decimal or fractional inches. Verify the actual door opening before using the editable 38.28-inch suggestion. Use **Mark a separate detail** for areas with independent scales. Routes crossing a boundary need separate review.

## Windows development build

Run `npm run package:windows` on Windows x64 with Node 24.19.0 and .NET Framework 4.x. The script compiles the desktop launcher, bundles the service, runtime, notices and client, and tests package startup and persistence. The output path is printed and saved to artifacts/package-path.txt. Run Studio.exe from the complete folder. Keep its window open while working in the browser. The profile store is separate from the source checkout. Use Export and Open backup to transfer drafts.

GitHub Actions builds an unsigned installer with Just me and All users options in a disposable Windows job. At the end of interactive setup, **Launch Fire Alarm Design Studio** is checked by default; clear it to finish without opening Studio. Silent installations do not launch Studio automatically. The installer is for internal evaluation only. See RELEASE.md for remaining gates.

## Restore a project

Use Revision history in the drawing toolbar to inspect the last 100 saved versions. Download copy saves a separate .fads file. Restore creates a new edit without deleting the previous revisions. Wait for Saved before leaving.

An administrator can open My account > Project backups, choose a schedule and run Back up now. The default is every 24 hours while the service runs, retaining seven verified archives. A red mark on My account indicates a problem. Open Location and recovery and keep an offline copy of the recovery key file separately. Read DATABASE.md for recovery instructions. Protect the key and original data folder with restricted OS access and disk encryption.

## Deployment and interrupted edits

Use [the office deployment guide](OFFICE.md) for the optional private HTTPS mode. The Windows launcher always uses its own local workspace. If an edit reaches the service before autosave finishes, reopening with the same account offers Recover edit, Download edit or Discard edit. A newer saved revision prevents applying the interrupted edit directly. Work that never reached the service may be lost. Wait for Saved.

### Trace a floor

Select the floor, confirm a known dimension under Calibrate, then choose Trace room or Trace wall. Mark corners once and select Finish. More tracing tools includes doors, corridors, stairs, boundaries, restricted paths and obstacles. Select a trace to edit its label, source or ceiling height, drag a vertex or lock the shape. Use Layers to isolate linework. Each floor has its own calibration and edits. A missing scale leaves the trace unmeasured. All drawings are pre-production drafts.
