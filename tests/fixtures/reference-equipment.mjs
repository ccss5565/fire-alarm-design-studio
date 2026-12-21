// Development-time reference-evidence manifest. These are the actual requested
// model identities, never substitutes for the synthetic workflow fixtures.
// Acquired originals support inspection only: independent review and complete
// configuration/compatibility evidence are still required before enablement.

const blocked = (model, documentNumber, revision, sha256, url, locator, blockers) => ({
  manufacturer: 'Potter',
  model,
  complete: false,
  source: { documentNumber, revision, sha256, url },
  locator,
  blockers,
})

const entries = [
  blocked(
    'AFC-1000', '5403649', 'Rev M', '2b860852eeded1c6f6366be13df3451eec43dc62ea1e83aafe037f82a35b1826',
    'https://www.pottersignal.com/product/manual/5403649_AFC-1000.pdf',
    { page: 'PDF pp. 7, 43, 54–55', table: 'SLC capacity; compatibility references; current worksheet', position: 'Exact model and circuit evidence for review' },
    [
      'Independent original-document review has not established the exact full panel configuration.',
      'Exact circuit, protocol, capacity, and complete cross-brand compatibility remain unestablished; no real-equipment enablement is implied.',
    ],
  ),
  blocked(
    'PSN-1000(E)', '5403599', 'Rev E', '6206729096d91662b7edf9b930235328bedbf1fe10faf06c6f69cdc6e4abedf9',
    'https://www.pottersignal.com/product/manual/5403599_PSN-1000_manual.pdf',
    { page: 'PDF p. 10', table: 'Functionality', position: 'Six NACs/control and ID settings' },
    [
      'Independent original-document review has not established the exact PSN-1000 versus PSN-1000(E) configuration.',
      'Complete settings, current calculations, and exact compatibility evidence remain unestablished.',
    ],
  ),
  blocked(
    'PAD300-PD', '54035209X', '54035209X_B', 'f65a26586ee293c72162d26e5132858382d5df2bdc3204a79a83fbc4066a805c',
    'https://www.pottersignal.com/product/manual/54035209X_PD_PHD.pdf',
    { page: 'PDF pp. 1–2 (01/04/2023)', table: '§B Specifications; manual identity', position: 'Exact PAD300-PD model evidence' },
    [
      'Independent original-document review has not established the exact full configuration.',
      'Exact protocol and complete panel compatibility remain unestablished.',
    ],
  ),
  blocked(
    'PAD300-HD', '54035210X', '54035210X_B', '472bcdaa7d117f6cdb03bcad55f968cf503449cb69b1e8d32b45617287a167bb',
    'https://www.pottersignal.com/product/manual/54035210X_HD_Manual.pdf',
    { page: 'PDF pp. 1–2 (01/04/2023)', table: '§B Specifications; Spacing Allocation; manual identity', position: 'Exact PAD300-HD model evidence' },
    [
      'Independent original-document review has not established the exact full configuration.',
      'Exact protocol and complete panel compatibility remain unestablished.',
    ],
  ),
  blocked(
    'PAD300-6DB', '54035214X', '54035214X_B', '77b83222a77bba2be676f8efd1e67be395a4cc85afe9da96b7eeb5a13d291cb1',
    'https://www.pottersignal.com/product/manual/54035214X_4DB_and_6DB.pdf',
    { page: 'PDF pp. 1–2 (01/04/2023)', table: '§§A–C; identity and wiring', position: 'Exact PAD300-6DB base evidence' },
    [
      'The base cannot inherit detector ratings or compatibility.',
      'Independent review and exact base configuration and compatibility evidence remain unestablished.',
    ],
  ),
  blocked(
    'PAD100-PSDA', '5406320', '5406320-B', 'd0cc865efac23819536a1ec9193976d45be74ac2db8e4108bca1d57dfc07449d',
    'https://www.pottersignal.com/product/manual/5406320_PAD100-PSSA-PSDA.pdf',
    { page: 'PDF pp. 1–2 (1/21)', table: '§3 Technical Specifications', position: 'Exact PAD100-PSDA identity on p. 1' },
    [
      'Independent original-document review has not established the exact full configuration.',
      'Exact protocol and complete panel compatibility remain unestablished.',
    ],
  ),
  blocked(
    'PAD100-RM', '5406307', '5406307-A', '1ce52ab4fe5ced5f7c139e01638d15f24c15b005fd51203c570f7c0d73d6c327',
    'https://www.pottersignal.com/product/manual/5406307_PAD100-RM.pdf',
    { page: 'PDF pp. 1–2 (02/16)', table: '§3 Technical Specifications', position: 'Exact PAD100-RM identity on p. 1' },
    [
      'Independent original-document review has not established the exact full configuration.',
      'Exact protocol and complete panel compatibility remain unestablished.',
    ],
  ),
  blocked(
    'PAD100-SIM', '5406306', '5406306-A', 'ec0089f9f5979de989bb4214ce56996761634c2633266556b7a0de723ce6f4f1',
    'https://www.pottersignal.com/product/manual/5406306_PAD100-SIM.pdf',
    { page: 'PDF pp. 1–2 (02/16)', table: '§3 Technical Specifications', position: 'Exact PAD100-SIM identity and addressing on p. 1' },
    [
      'Independent original-document review has not established the exact full configuration.',
      'Exact protocol and complete panel compatibility remain unestablished.',
    ],
  ),
  blocked(
    'PE-4XHS-FR', 'P85827-005A', 'P85827-005A', 'af99f3d98a113cf2cc27f410eb01878343a67ae2b3d7b82517d4dbfd676ceb02',
    'https://www.pottersignal.com/product/manual/P85827-005A_PE-3RHS-4XHS.pdf',
    { page: 'PDF pp. 1–2', table: 'Specifications/current; settings', position: 'PE-4XHS installation instructions' },
    [
      'Independent review has not established the exact PE-4XHS-FR ordering identity in this manual.',
      'Complete settings and exact panel compatibility remain unestablished.',
    ],
  ),
  blocked(
    'PE-HSW', '8830229', 'Rev D', '9f02eb47bc0a2057edf1caf2daf5cd6d63a910567af5c64f325f7e0c85614c19',
    'https://www.pottersignal.com/product/datasheet/8830229_PE_Horns_Strobes.pdf',
    { page: 'PDF pp. 3–4 (05/26)', table: 'Current tables; ordering information', position: 'Exact PE-HSW ordering row on p. 4' },
    [
      'Independent review and complete installation/configuration evidence remain unestablished.',
      'Exact full panel and cross-brand compatibility remain unestablished.',
    ],
  ),
  blocked(
    'PE-STW', '8830229', 'Rev D', '9f02eb47bc0a2057edf1caf2daf5cd6d63a910567af5c64f325f7e0c85614c19',
    'https://www.pottersignal.com/product/datasheet/8830229_PE_Horns_Strobes.pdf',
    { page: 'PDF pp. 3–4 (05/26)', table: 'Current tables; ordering information', position: 'Exact PE-STW ordering row on p. 4' },
    [
      'Independent review and complete installation/configuration evidence remain unestablished.',
      'Exact full panel and cross-brand compatibility remain unestablished.',
    ],
  ),
  blocked(
    'PE-LFHNW', 'P85753-005A', 'P85753-005A', '230efb955f0b180a26f78e8209f01378345848e5ebc93d5f3748597ebd4c28b7',
    'https://www.pottersignal.com/product/manual/P85753-005A_PE-LFHS.pdf',
    { page: 'PDF pp. 1–2', table: 'Table 2 current; settings', position: 'PE-LFHN/PE-LFHS installation instructions' },
    [
      'Independent review has not established the exact PE-LFHNW ordering identity in this manual.',
      'Complete low-frequency configuration and exact panel compatibility remain unestablished.',
    ],
  ),
]

export function referenceEquipmentManifest() {
  return structuredClone(entries)
}
