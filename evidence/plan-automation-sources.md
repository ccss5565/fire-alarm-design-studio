# Plan automation reference-source acquisition — Task 8

## December 23, 2026 · Evidence gate

The owner-only run checked the 12-model reference manifest against its completion flags. All 12 remain blocked. The official document numbers, revisions, locations and unresolved conditions below still apply. See tests/fixtures/reference-equipment.mjs for each individual blocker. No model was enabled or assigned an inferred setting. Synthetic worksheet totals are excluded from owner comparison.

Acquired 2026-12-20 for development-time source inspection. Each original PDF was downloaded from Potter Electric Signal Company into the ignored `artifacts/source-research/plan-automation/` directory. SHA-256 and byte counts below identify the exact local originals; page and section references were checked against local text extraction. No original PDF or proprietary transcription is committed.

**These acquisitions do not complete equipment evidence or enable any real model.** Every entry in `tests/fixtures/reference-equipment.mjs` remains `complete: false` with explicit blockers. Independent original-document review, exact full configuration, and exact full panel/cross-brand compatibility remain unestablished. In particular, a base does not inherit detector ratings or compatibility, and installation/datasheet observations are not engineering approval.

| Model / subject | Official document, revision, date | SHA-256 | Bytes | Official URL | Exact inspected pinpoint |
| --- | --- | --- | ---: | --- | --- |
| PAD300-PD | Manual `54035209X`, revision `54035209X_B`, 01/04/2023 | `f65a26586ee293c72162d26e5132858382d5df2bdc3204a79a83fbc4066a805c` | 1,126,167 | https://www.pottersignal.com/product/manual/54035209X_PD_PHD.pdf | PDF p. 1 §B Specifications; p. 2 manual identity |
| PAD300-HD | Manual `54035210X`, revision `54035210X_B`, 01/04/2023 | `472bcdaa7d117f6cdb03bcad55f968cf503449cb69b1e8d32b45617287a167bb` | 530,628 | https://www.pottersignal.com/product/manual/54035210X_HD_Manual.pdf | PDF p. 1 §B Specifications and Spacing Allocation; p. 2 manual identity |
| PAD300-6DB | Manual `54035214X`, revision `54035214X_B`, 01/04/2023 | `77b83222a77bba2be676f8efd1e67be395a4cc85afe9da96b7eeb5a13d291cb1` | 1,680,082 | https://www.pottersignal.com/product/manual/54035214X_4DB_and_6DB.pdf | PDF p. 1 §§A–C; p. 2 identity and wiring |
| PSN-1000(E) | Installation manual `5403599`, Rev E, 07/22 | `6206729096d91662b7edf9b930235328bedbf1fe10faf06c6f69cdc6e4abedf9` | 1,577,402 | https://www.pottersignal.com/product/manual/5403599_PSN-1000_manual.pdf | PDF p. 10 Functionality: six NACs/control and ID settings |
| AFC-1000 | Installation manual `5403649`, Rev M, 3/23 | `2b860852eeded1c6f6366be13df3451eec43dc62ea1e83aafe037f82a35b1826` | 7,453,609 | https://www.pottersignal.com/product/manual/5403649_AFC-1000.pdf | PDF p. 7 SLC capacity; p. 43 compatibility references; pp. 54–55 current worksheet |
| PAD100-SIM | Manual `5406306`, revision `5406306-A`, 02/16 | `ec0089f9f5979de989bb4214ce56996761634c2633266556b7a0de723ce6f4f1` | 421,413 | https://www.pottersignal.com/product/manual/5406306_PAD100-SIM.pdf | PDF p. 1 identity and addressing; p. 2 §3 Technical Specifications |
| PAD100-RM | Manual `5406307`, revision `5406307-A`, 02/16 | `1ce52ab4fe5ced5f7c139e01638d15f24c15b005fd51203c570f7c0d73d6c327` | 440,984 | https://www.pottersignal.com/product/manual/5406307_PAD100-RM.pdf | PDF p. 1 identity; p. 2 §3 Technical Specifications |
| PAD100-PSDA | Manual `5406320`, revision `5406320-B`, 1/21 | `d0cc865efac23819536a1ec9193976d45be74ac2db8e4108bca1d57dfc07449d` | 513,224 | https://www.pottersignal.com/product/manual/5406320_PAD100-PSSA-PSDA.pdf | PDF p. 1 exact PAD100-PSDA identity; p. 2 §3 Technical Specifications |
| AFC-1000 | Datasheet `8830135`, Rev K, 5/23 | `0dd0d7bce80629fc68c37da956f7a7194aa251b3781fb7f9cae60231f1489d93` | 519,923 | https://www.pottersignal.com/product/datasheet/8830135_AFC-1000.pdf | PDF p. 1 Technical Specifications; p. 2 PAD300-6DB accessory row |
| PE-HSW / PE-STW | Datasheet `8830229`, Rev D, 05/26 | `9f02eb47bc0a2057edf1caf2daf5cd6d63a910567af5c64f325f7e0c85614c19` | 643,464 | https://www.pottersignal.com/product/datasheet/8830229_PE_Horns_Strobes.pdf | PDF p. 3 current tables; p. 4 exact PE-HSW and PE-STW ordering rows |
| PE-LFHNW | Datasheet `8830230`, Rev E, 05/26 | `3d4ab63e545f1d9c51cd4a30f8b835dbef4f58d2e37666a0b16d94f701eefbfb` | 814,595 | https://www.pottersignal.com/product/datasheet/8830230_PE-LFHN_PE-LFHS.pdf | PDF p. 2 current and settings; p. 3 exact PE-LFHNW ordering row |
| PE-4XHS-FR | Datasheet `8830329`, Rev E, 07/26 | `b217cb1ceb275e4c97ba8658d2f965fb353e53f3d58d9d17cb297298c878de5b` | 843,662 | https://www.pottersignal.com/product/datasheet/8830329-SERIES_WEATHERPROOF_HORN_STROBES_AND_STROBES.pdf | PDF p. 3 current tables; p. 4 exact PE-4XHS-FR ordering row |
| PE-LFHNW / PE-LFHS | Installation instructions `P85753-005A`; revision/date not separately shown in extracted identity | `230efb955f0b180a26f78e8209f01378345848e5ebc93d5f3748597ebd4c28b7` | 497,785 | https://www.pottersignal.com/product/manual/P85753-005A_PE-LFHS.pdf | PDF p. 1 Table 2 current; p. 2 settings |
| PE-4XHS-FR / PE-4XHS | Installation instructions `P85827-005A`; revision/date not separately shown in extracted identity | `af99f3d98a113cf2cc27f410eb01878343a67ae2b3d7b82517d4dbfd676ceb02` | 694,590 | https://www.pottersignal.com/product/manual/P85827-005A_PE-3RHS-4XHS.pdf | PDF p. 1 specifications and current; p. 2 settings |

## Remaining evidence limits

- The manifest uses the installation manual as the primary inspectable source for AFC-1000, PE-4XHS-FR, and PE-LFHNW; the corresponding datasheets above remain separately identified rather than silently discarded.
- PE-HSW and PE-STW currently have datasheet observations only; complete installation/configuration evidence has not been independently established.
- Model identity in a shared manual or datasheet is not substituted for an exact ordering/configuration match. The PE-4XHS-FR and PE-LFHNW blockers explicitly retain that distinction.
- No requested real model is replaced by IPA-4000, HS-24WR, P2RLED, or any synthetic success fixture. Existing M7 records remain incomplete inspection fixtures only.
