# Fire Alarm Design Studio

Private pre-production development · v0.1.0

[Development dashboard](STATUS.md) · [Scope](MASTER_PROMPT.md) · [Test evidence](TESTING.md) · [Handoff](HANDOFF.md)

Install Node 24.19.0 and run `npm ci --ignore-scripts` and `npm run verify`. Use `git config --local core.hooksPath .githooks` to guard against accidental pushes to main. Open a pull request for review.

Use synthetic data only. The software has no verified engineering or approval capability.

[Tested Windows baseline](evidence/0.1.0.md) · [Remaining blockers](KNOWN_ISSUES.md)

![Synthetic project open in the local editor](evidence/editor.png)

## Run locally

Use Microsoft Edge on Windows. Run `npm run build` and `npm start`, then open [the local studio](http://127.0.0.1:4317/). Stop with Ctrl+C. The service binds only to this computer. After a build the runtime needs no external network. A cached browser alone cannot read or save projects.

Open Meridian Commons or Oakwood Clinic to edit a synthetic copy. Place a symbol, switch to Select to drag it and click it to edit or lock. Click Calibrate, pick two known points and enter feet. Trace rooms and routes, then Finish. Advanced displays labels and both route types. The review list always retains unresolved engineering findings.

Export the visible floor as SVG or a whole-project .fads backup. Open backup restores into a new project. These files are unencrypted. Never enter confidential information. Local data stays in .data unless STUDIO_DATA is set.

## Import plans

Select Import plan on the Floors panel. PNG and JPEG images, PDFs up to 25 pages, and simple ASCII DXF files are accepted up to 8 MiB each. Keep projects below 23 MiB including encoded files. Import fills an empty floor or appends new floors. PDF pages become separate floors. Original bytes remain in the project. The canvas and SVG use raster previews up to 2600 pixels on the long edge. DXF previews show straight LINE and supported polyline geometry only. No blocks, annotations, curved paths or coordinate registration. Verify dimensions independently. Use only trusted synthetic test files.

## Windows development build

Run `npm run package:windows` on Windows x64 with Node 24.19.0 and .NET Framework 4.x. The script compiles the desktop launcher, bundles the service, runtime, notices and client, and tests package startup and persistence. The output path is printed and saved to artifacts/package-path.txt. Run Studio.exe from the complete folder. Keep its window open while working in the browser. The profile store is separate from the source checkout. Use Export and Open backup to transfer drafts.

GitHub Actions builds an unsigned per-user installer in a disposable Windows job. It is for internal evaluation only. See RELEASE.md for remaining gates.
