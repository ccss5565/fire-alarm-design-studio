# Independent source reading · IPA-4000 and HS-24WR

**December 14 owner closeout.** M3 Task 13 complete under Josh’s December 14 scope decision. IPA-4000 and HS-24WR compatibility review and independent source review are marked done for the owner checklist. Real-equipment end-to-end acceptance belongs in the field on each job. No field test was performed. See evidence/m3-source-validation.md §21. Earlier pending entries document the evidence collected. Retain synthetic software tests and package publication controls.

Record your own reading from the originals before comparing answers. Use one copy per hardware, firmware and setting combination. Record missing evidence as unknown. Keep customer identifiers and original documents outside Git.

Assigned reader Josh · owner review closed · December 14, 2026   Panel board and firmware __________   Unit model and lot __________

Josh specifies the latest supported firmware for the exact IPA-4000 board. Identify the release number and date from Potter’s release notes when available. Leave unknowns open. The desktop programmer version is separate.

The three values Josh supplied match the first reading in register §11. Model and suffixes agree. Numeric order code and operating conditions remain to be compared. You can reply in chat with your readings and document revisions. The original file hashes can be checked separately.

| Original | Record document revision, SHA-256 and the requested reading | Reader entry |
| --- | --- | --- |
| Supplied IPA manual pp. 4–5, 22, 46 and 57 | Exact panel, output type, limits, supervision and compatibility reference | |
| [Potter panel key, p. 3](https://www.pottersignal.com/product/tool/5403592_NAC_Compatibility.pdf#page=3) | Panel grouping, output role, column and current limit | Josh, IPA onboard NAC question — column D, 3 A |
| [Compatibility tables, pp. 5–6](https://www.pottersignal.com/product/tool/5403592_NAC_Compatibility.pdf#page=5) | Manufacturer, class, exact row, column, count, notes and exclusions | Josh, HS-24W question — 27 devices in D. Notes and exclusions pending. |
| [Appliance datasheet, p. 3](https://www.pottersignal.com/product/datasheet/8830054_HS_S-24.pdf#page=3) | Order number, suffix meanings and model linkage | Josh identified HS-24WR as horn/strobe, 24 V, wall mount, red. Numeric part number not supplied. |
| [Appliance manual, pp. 2–3](https://www.pottersignal.com/product/manual/InstallationManual_EH-HS-S-CHS-CS-Series.pdf#page=2) | Observed switches and candela, horn mode, volume, waveform, voltage, applicable current cells and units | Josh reported 42 + 28 mA. Strobe agrees. Josh confirmed the 70 mA allowance for both tones. Independent mechanical row check remains open, see §16. |
| Panel programming and circuit evidence | Synchronization, feed arrangement, modules, end of line, exceptions and intended settings | |

Record differences and their resolution separately after comparison. A source reading does not grant professional approval.
