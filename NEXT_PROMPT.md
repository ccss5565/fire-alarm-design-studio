# Fire Alarm Design Studio — next development prompt

Collected during testing of 0.1.0 on December 12, 2026. Start implementation when the owner asks to begin this phase. This is an addition to [MASTER_PROMPT.md](MASTER_PROMPT.md). Preserve the original specification, scope, open tasks and release gates. The build remains pre-production.

## Start from the working application

1. Use the private repository `ccss5565/fire-alarm-design-studio`. Fetch origin, inspect the working tree and compare the local checkout with `origin/dev/0.1.0-incomplete` and draft PR #1. At handoff, the working application is on that development branch. Preserve local edits and reconcile any newer checkpoints before changing files.
2. Follow [AGENTS.md](AGENTS.md) and read the current handoff, requirements, progress, tasks, architecture and [tested Windows baseline](evidence/0.1.0.md). Check the build, schema and specification versions. Run `npm ci --ignore-scripts` and `npm run verify`. Record any baseline failures.
3. Implement and test the six items below in working increments. Use their IDs in the task and evidence records. Keep the outstanding exclusive editor lease, revision protection, recovery and private server work in the queue. Continue independent work when authoritative engineering inputs are missing. Keep application testing isolated from the owner's real installation and data.

## Windows setup and removal

### NEXT-01 · Installation location and permissions

The tester saw “Error 5: Access is denied” when the current per-user installer targeted Program Files. Make the install scope explicit before asking for a location.

- **All users** should default to the Windows Program Files folder under `Fire Alarm Design Studio`. Request administrator approval through Windows when needed.
- **Just me** should default to `%LOCALAPPDATA%\Programs\Fire Alarm Design Studio` without requiring elevation. If elevation is declined or unavailable, offer this alternative.
- Resolve Windows folders for the actual user and selected scope. Allow a custom location. Launching from Downloads, Desktop or USB must not determine the destination. Check access and space before writing files and explain how to fix a failed check.
- Keep user settings, databases and project data under `%LOCALAPPDATA%\Fire Alarm Design Studio`, separate from the program. Detect the 0.1.0 development paths, including `%LOCALAPPDATA%\Fire Alarm Design Studio Dev\Data`. Preserve existing projects, revisions, settings and custom paths. Back up and verify recovery before migration. Never silently overwrite or merge separate profiles.

### NEXT-02 · Shortcut choices

Replace the confusing `(Default)` Start Menu folder screen with a clear **Create shortcuts** step. Offer independent **Start menu** and **Desktop** checkboxes, both selected initially. Respect all four combinations. Use the name **Fire Alarm Design Studio** and the correct Windows scope. Remember the user's choices on upgrade and avoid duplicates.

### NEXT-03 · Complete uninstall with retention choices

Ask “What would you like to keep?” before removal. Offer four independent choices, all initially selected.

- User settings and preferences
- Saved projects and drawings
- Downloaded manufacturer catalogs and reference documents
- Backups

Show what will be removed and where. Require explicit confirmation before permanently deleting user data. Stop the app's own processes safely and remove installed files, shortcuts, app-specific registrations, caches and any services owned by this installation. Respect retained categories independently. Remove all remaining app-owned data when the user explicitly selects a full cleanup. Never delete external originals, unrelated files, shared browser profiles or another user's private data. Report anything that could not be removed. Handle categories that do not exist yet honestly.

**Acceptance** — Exercise clean installation, upgrade from the populated 0.1.0 baseline, denied elevation, each shortcut combination, selective retention, full removal, clean reinstall and reinstall with retained data. Check that external source drawings survive each case.

### NEXT-04 · Consistent icon and branding

Use the existing red-and-white flame artwork in `public/mark.svg`. Produce a multi-resolution Windows ICO and appropriate PWA icons. Embed the Windows icon in the launcher, installer and uninstaller. Set the window, both shortcuts, Installed Apps, taskbar and pinned icon where supported. Verify browser tab and installed PWA branding. Check common DPI settings, restart, upgrades and reinstalls on Windows.

## Drawing setup and engineering

### NEXT-05 · PDF scale discovery and inch-based calibration

- Examine each PDF page and relevant detail for scale bars, dimension annotations, title-block scales and other scale text. Handle scanned pages where possible. Highlight the source and show a suggested scale, confidence and any conflicting evidence. Verify against a known dimension where available. Never silently apply a scale, including on resized sheets or pages with multiple scales.
- If no reliable scale is available, ask “Would you like to calibrate the drawing using an exterior door opening?” Offer **Use door opening**, **Use another dimension** and **Skip for now**.
- Let the user mark both ends of the same opening or other reference. The proposed door width is **38.28 inches** (3.19 decimal feet). Make it editable. It is a user-suggested starting value, never a universal or verified door width. Ask the user to confirm the actual reference and distinguish assumptions from verified measurements.
- Default the entry field to inches. Accept decimals and fractions such as `36 1/2`. Remember the user's preferred reference width. Show the reference, endpoints, units and verification state. Support recalibration and independent page or detail scales. Preserve the physical scale of existing projects stored in feet.
- Keep unknown or unconfirmed scales visibly unresolved. Block dependent verified calculations and takeoffs. Invalidate affected results immediately after a change.

**Acceptance** — Test vector, scanned, resized, conflicting, mixed-scale and unscaled sheets, skipped calibration, invalid or coincident points, fractional input, the exact 3.19 ft conversion, and reopening a calibrated 0.1.0 project without a factor-of-12 error.

### NEXT-06 · Calculations dashboard and working calculations

Add a clearly visible **Calculations** button to the workspace toolbar in both modes. Make battery sizing the first working calculation workflow. Provide editable, versioned inputs and real deterministic calculations with independent reference tests. Preserve offline use without AI.

- Include battery sizing, standby and alarm current, NAC voltage drop and loading, SLC capacity and address usage, auxiliary power, power supply sizing, conductor selection, estimated wire length, expansion reserve, warnings and failures. Distinguish plan length from installed wire estimates.
- **Simple** shows results, remaining capacity, issues and next actions. **Advanced** adds full formulas, units, assumptions, intermediate values, circuit and device contributions, source revisions, applicable limits and manufacturer references. Use the same validated engine in both modes.
- Recalculate affected results after edits. Immediately mark stale results and identify missing inputs with links to the affected items. Keep results tied to a project revision. The 10% reserve is project policy under section 28 of the master prompt. Distinguish it from code, listing and manufacturer requirements.
- Verify applicable rules and exact equipment data from authoritative, lawfully available sources before encoding engineering limits. Do not infer loads, topology, standby durations, equipment compatibility or other design parameters from generic drawing symbols. Use explicit **Insufficient Information** or **Requires Professional Review** states when evidence is missing. Never present a placeholder, assumed value or unimplemented calculation as a pass.
- Test missing and conflicting inputs, boundary cases, overloaded circuits, voltage-drop limits, battery sizing, reserve rounding, edit-driven recalculation and consistency across modes. Use independently established expected values and keep professional review and submission gates in force.

## Deliver the next development checkpoint

Build actual working changes, run applicable regression and Windows upgrade tests, and report exact test outcomes. Use synthetic fixtures and disposable Windows environments. Preserve existing work and record blockers, unverified engineering inputs and the next action. Update the requirements matrix, dashboard, changelog and handoff. Push coherent tested commits to the private development branch and verify the remote SHA and CI results. Provide the owner with screenshots, the development build location and clear testing steps. Do not merge, publish a release, install on the owner's machine or claim professional approval as part of this prompt.
