import { contentDigest } from '../../shared/canonical.ts'
import { syntheticFact, syntheticSource } from './catalog.mjs'

export const syntheticPlacementCodeProfile = (overrides = {}) => ({
  jurisdiction: 'Synthetic jurisdiction',
  projectDate: '2026-12-15',
  adoptedEdition: 'Synthetic adopted edition 1',
  amendments: [],
  effectiveDates: ['2026-01-01'],
  evidence: ['Synthetic adoption evidence; not a real code requirement'],
  verification: 'engineering-reviewed',
  ...overrides,
})

export async function sealPlacementDefinition(definition) {
  const unsigned = { ...definition }
  delete unsigned.digest
  return { ...unsigned, digest: await contentDigest(unsigned) }
}

export async function sealPlacementPackage(rulePackage) {
  const unsigned = { ...rulePackage }
  delete unsigned.digest
  return { ...unsigned, digest: await contentDigest(unsigned) }
}

export async function syntheticPlacementDefinition(overrides = {}) {
  const packageId = overrides.packageId ?? 'synthetic.placement'
  const source = syntheticSource({
    id: 'synthetic-placement-doc',
    packageId,
    title: 'Synthetic Rectangular Placement Constraints',
    documentNumber: 'SYNTHETIC-PLACEMENT-1',
    applicability: ['Synthetic rectangular smoke-grid calculation only'],
    originalSha256: null,
    mediaType: null,
    byteCount: null,
  })
  const sourceDigest = await contentDigest(source)
  const fact = (id, fieldPath, value) => syntheticFact({
    id,
    subjectId: 'synthetic.rectangular-room',
    fieldPath,
    value,
    unit: 'ft',
    conditions: { geometry: 'rectangle', ceiling: 'flat-smooth-unobstructed' },
    source: { documentId: source.id, revision: source.revision, digest: sourceDigest },
    locator: {
      pageLabel: '1', pdfPageIndex: 1, section: 'Synthetic constraints', table: 'Grid inputs',
      figure: null, row: fieldPath, column: 'Value', note: null,
    },
    applicability: ['Synthetic rectangular smoke-grid calculation only'],
  })
  const constraints = {
    spacingU: { value: '30', unit: 'ft', fact: fact('synthetic-spacing-u', 'spacingU', '30') },
    spacingV: { value: '30', unit: 'ft', fact: fact('synthetic-spacing-v', 'spacingV', '30') },
    wallU: { value: '15', unit: 'ft', fact: fact('synthetic-wall-u', 'wallU', '15') },
    wallV: { value: '15', unit: 'ft', fact: fact('synthetic-wall-v', 'wallV', '15') },
  }
  const definition = {
    id: 'synthetic.rectangular-grid',
    packageId,
    revision: 1,
    title: 'Synthetic rectangular smoke grid inputs',
    kind: 'studio-policy',
    operation: 'rectangular-smoke-grid',
    operationVersion: 1,
    constraints,
    sources: [source],
    applicability: { op: 'always' },
    exceptions: [],
    unresolvedConditions: [],
    explanation: 'Synthetic values exercise deterministic software behavior only; they are not NFPA 72 requirements.',
    professionalReview: 'none',
    verification: 'source-checked',
    jurisdiction: 'Synthetic jurisdiction',
    adoptedEdition: 'Synthetic adopted edition 1',
    amendments: [],
    effectiveApplicability: 'Synthetic rectangular rooms with confirmed flat, smooth, unobstructed ceilings only',
    ...overrides,
    constraints: overrides.constraints ?? constraints,
    sources: overrides.sources ?? [source],
  }
  return sealPlacementDefinition(definition)
}

export async function syntheticPlacementPackage(overrides = {}) {
  const id = overrides.id ?? 'synthetic.placement'
  const definition = overrides.placementDefinitions?.[0] ?? await syntheticPlacementDefinition({ packageId: id })
  const rulePackage = {
    kind: 'rules',
    id,
    revision: 1,
    definitions: [],
    placementDefinitions: [definition],
    codeProfile: syntheticPlacementCodeProfile(),
    createdAt: '2026-12-15T00:00:00.000Z',
    createdBy: 'Synthetic fixture',
    reason: 'Synthetic placement evidence only',
    rollbackOf: null,
    ...overrides,
  }
  return sealPlacementPackage(rulePackage)
}

export async function syntheticPlacementEvidence(overrides = {}) {
  const rulePackage = overrides.package ?? await syntheticPlacementPackage()
  const attestation = (gate, decision, attestationOverrides = {}) => ({
    id: `synthetic-${gate.toLowerCase()}-${decision}`,
    kind: 'rules',
    packageId: rulePackage.id,
    revision: rulePackage.revision,
    digest: rulePackage.digest,
    reviewer: gate === 'G3' ? 'Synthetic source reviewer' : 'Synthetic professional reviewer',
    gate,
    subjectDigest: rulePackage.digest,
    decision,
    scope: 'rectangular-smoke-grid@1',
    at: '2026-12-15T01:00:00.000Z',
    note: 'Synthetic software evidence only; no engineering approval or real code requirement.',
    ...attestationOverrides,
  })
  return {
    comparisons: [attestation('G3', 'reconciled')],
    reviews: [attestation('G4', 'reviewed')],
    ...overrides,
    package: rulePackage,
  }
}
