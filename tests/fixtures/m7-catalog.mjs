import { contentDigest } from '../../shared/canonical.ts'
import {
  syntheticPlacementEvidence as placementEvidence,
  syntheticPlacementPackage as placementPackage,
} from './placement-rules.mjs'

const realPackageId = 'm7.real.inspection'
const realSource = (overrides) => ({
  packageId: realPackageId,
  publisher: 'Potter',
  title: 'Manufacturer source metadata; transcribed M7 inspection evidence only',
  publishedAt: null,
  effectiveAt: null,
  ecn: null,
  landingUrl: null,
  downloadUrl: null,
  region: 'US',
  applicability: [],
  mediaType: 'application/pdf',
  attachmentId: null,
  retrievalMethod: 'official-https-retrieval',
  lawfulCacheBasis: 'Original bytes remain only in ignored source research; metadata and approved observations are fixtures.',
  currentnessCheckedAt: '2026-12-18',
  currentness: 'unknown',
  verification: 'unverified',
  reviewer: null,
  reviewReference: null,
  ...overrides,
})

export const realHsSource = realSource({
  id: 'm7-hs-datasheet',
  title: 'Potter S-24 & HS-24 Selectable Candela Strobe & Horn/Strobes',
  documentNumber: '8830054 Rev D',
  revision: '5/24',
  downloadUrl: 'https://www.pottersignal.com/product/datasheet/8830054_HS_S-24.pdf',
  applicability: ['HS-24WR exact model evidence; transcribed observations are not source-checked'],
  originalSha256: '50b8aa14294ceed8dfc6baf97a5acdd907730afe2c38f61f7e790fbfea3306f7',
  byteCount: 933593,
  retrievedAt: '2026-12-19T00:46:22.000Z',
})

export const realHsInstallationSource = realSource({
  id: 'm7-hs-installation',
  title: 'Potter EH/HS/S/CHS/CS installation manual',
  documentNumber: '550-0593',
  revision: '02/01/13',
  downloadUrl: 'https://www.pottersignal.com/product/manual/InstallationManual_EH-HS-S-CHS-CS-Series.pdf',
  applicability: ['HS one-light square-room and mounting evidence only; no P2RLED coverage'],
  originalSha256: '50300fa809bb4bd0f42674ba0714ff42b8b5ba4f38124c74e93a64a9d9abd357',
  byteCount: 1036354,
  retrievedAt: '2026-12-19T00:46:22.647Z',
})

export const realCompatibilitySource = realSource({
  id: 'm7-potter-compatibility',
  title: 'Potter Notification Compatibility Document',
  documentNumber: '5403592 Rev Q',
  revision: '4/26',
  downloadUrl: 'https://www.pottersignal.com/product/tool/5403592_NAC_Compatibility.pdf',
  applicability: ['Identity observations only; no exact HS-24WR or P2RLED assertion'],
  originalSha256: '5d7463f77ac7f675b86527efc1bd81d348d40aea5d15a24b463281b1d63769ae',
  byteCount: 441320,
  retrievedAt: '2026-12-19T00:46:24.180Z',
})

export const realIpaSource = realSource({
  id: 'm7-ipa-datasheet',
  title: 'Potter IPA-4000 Fire Alarm Control Panel',
  documentNumber: '8830102-K',
  revision: '08/26',
  downloadUrl: 'https://www.pottersignal.com/product/datasheet/8830102-K-IPA-4000_DATASHEET.pdf',
  applicability: ['IPA-4000 panel ratings and System Sensor strobe-only synchronization evidence'],
  originalSha256: 'd4925bb49727c4601470a4b22fda3cd2e3493debb98f3a770480dd42787dd6e2',
  byteCount: 534332,
  retrievedAt: '2026-12-19T00:46:24.779Z',
})

export const realP2rledSource = realSource({
  id: 'm7-p2rled-installation',
  publisher: 'System Sensor',
  title: 'System Sensor L-Series LED Indoor Horn Strobes and Strobes Installation Instructions',
  documentNumber: 'I56-0022-000',
  revision: '8/25/2023',
  downloadUrl: 'https://prod-edam.honeywell.com/content/dam/honeywell-edam/hbt/en-us/documents/manuals-and-guides/installation-guides/L-Series-LED-Indoor-Horn-Strobes-and-Strobes-Instillation-Manual.pdf',
  applicability: ['P2RLED identity, selector position 1, and combined current observations only'],
  originalSha256: 'd6869b5a559e403e7c852853a7d68f817581dc7d9a328e5ec413f0580d3b7590',
  byteCount: 3322133,
  retrievedAt: '2026-12-19T00:46:13.687Z',
})

const allSources = [
  realHsSource,
  realHsInstallationSource,
  realCompatibilitySource,
  realIpaSource,
  realP2rledSource,
]
const sourceDigests = new Map(await Promise.all(allSources.map(async (source) => [source.id, await contentDigest(source)])))

const locator = (pageLabel, overrides = {}) => ({
  pageLabel,
  pdfPageIndex: Number(pageLabel),
  section: null,
  table: null,
  figure: null,
  row: null,
  column: null,
  note: null,
  ...overrides,
})

const realFact = (source, subjectId, overrides) => ({
  revision: 1,
  source: { documentId: source.id, revision: source.revision, digest: sourceDigests.get(source.id) },
  excerpt: null,
  applicability: [],
  exceptions: [],
  unresolvedQuestions: [],
  extraction: 'manual-transcription',
  verification: 'unverified',
  verifier: null,
  verifiedAt: null,
  reviewNote: null,
  supersedes: null,
  supersededBy: null,
  ...overrides,
  id: overrides.id,
  subjectId,
})

const incompleteObservation = (source, subjectId, id, conditions, pinpoint) => realFact(source, subjectId, {
  id,
  fieldPath: 'evidenceObservation',
  value: null,
  unit: null,
  conditions,
  locator: pinpoint,
  verification: 'incomplete',
})

const hsId = 'real-potter-hs-24wr'
const hsConditions = (candela) => ({
  waveform: 'regulated DC',
  candela,
  tone: '2400 Hz Temporal 3',
  mode: 'horn-strobe',
  voltage: '24 VDC',
  voltageRange: '16–33 V DC',
  volume: 'high',
  mounting: 'wall',
  'switch.3': 'ON',
  'switch.4': 'OFF',
  'switch.5': 'ON',
  'switch.6': 'ON',
})
const hsFacts = [
  ...[['15', '42'], ['30', '58']].map(([candela, value]) => realFact(realHsSource, hsId, {
    id: `hs-strobe-${candela}`,
    fieldPath: 'strobeCurrent',
    value,
    unit: 'mA',
    conditions: hsConditions(candela),
    locator: locator('3', { table: 'UL maximum current', row: `HS-24WR ${candela} cd`, column: 'Strobe' }),
  })),
  realFact(realHsSource, hsId, {
    id: 'hs-horn-high-2400-t3',
    fieldPath: 'hornCurrent',
    value: '28',
    unit: 'mA',
    conditions: hsConditions('15'),
    locator: locator('3', { table: 'UL maximum current', row: 'High 2400 Hz Temporal 3', column: 'Horn' }),
  }),
  incompleteObservation(realHsSource, hsId, 'hs-switches-2400-high', {
    'switch.3': 'ON', 'switch.4': 'OFF', 'switch.5': 'ON', 'switch.6': 'ON',
  }, locator('2', { section: 'Selector switches', row: '2400 Hz Temporal 3; high volume' })),
  ...[['15', '20'], ['30', '28']].map(([candela, value]) => realFact(realHsInstallationSource, hsId, {
    id: `hs-square-side-${candela}`,
    fieldPath: 'coverage.squareSideMax',
    value,
    unit: 'ft',
    conditions: { candela, lights: 'one', roomShape: 'square', mounting: 'wall' },
    locator: locator('1', { table: 'Table A', row: `One light, ${candela} cd`, column: 'Square-side maximum' }),
    exceptions: [
      'Four-light entries are NA at 15/30 cd; no four-light coverage is inferred.',
      'Sleeping-area visible-appliance limitations block these 15/30 cd configurations; required pillow and lens geometry is not captured.',
      'NFPA 72 2013 table context is not project adoption or a compliance conclusion.',
    ],
  })),
  ...[['min', '80'], ['max', '96']].map(([bound, value]) => realFact(realHsInstallationSource, hsId, {
    id: `hs-wall-lens-${bound}`,
    fieldPath: `mounting.lens${bound === 'min' ? 'Min' : 'Max'}`,
    value,
    unit: 'in',
    conditions: { mounting: 'wall', measurement: 'lens-height' },
    locator: locator('1', { table: 'Table A', row: 'Wall lens mounting', column: bound }),
  })),
  incompleteObservation(realCompatibilitySource, hsId, 'hs-24w-compatibility-identity', {
    observedModel: 'HS-24W', requestedModel: 'HS-24WR', exactModelMatch: 'no',
  }, locator('5', { row: 'HS-24W', note: 'Nonexact identity; no rating or count transfers' })),
]

async function previewConfiguration(modelFacts, input) {
  const referenced = input.factIds.map((id) => modelFacts.find((fact) => fact.id === id))
  const unsigned = {
    id: input.id,
    revision: 1,
    label: input.label,
    completeness: 'evidence-preview',
    settings: input.settings,
    supplementalConditions: input.supplementalConditions,
    facts: referenced.map((fact) => ({ id: fact.id, revision: fact.revision })),
    evidence: referenced.map((fact) => ({
      factId: fact.id,
      factRevision: fact.revision,
      source: fact.source,
      locator: fact.locator,
      verification: fact.verification,
    })),
  }
  return { ...unsigned, digest: await contentDigest(unsigned) }
}

const realHsConfigurations = await Promise.all(['15', '30'].map((candela) => previewConfiguration(hsFacts, {
  id: `hs-24wr-${candela}-evidence-preview`,
  label: `HS-24WR ${candela} cd — evidence preview; synchronization missing`,
  settings: {
    waveform: 'regulated DC', candela, tone: '2400 Hz Temporal 3',
    mode: 'horn-strobe', sync: null, voltage: '24 VDC',
  },
  supplementalConditions: {
    volume: 'high', mounting: 'wall',
    switchPositions: { 3: 'ON', 4: 'OFF', 5: 'ON', 6: 'ON' },
  },
  factIds: [`hs-strobe-${candela}`, 'hs-horn-high-2400-t3', 'hs-switches-2400-high'],
})))

export const realHsModel = {
  id: hsId,
  revision: 1,
  manufacturer: 'Potter',
  family: 'HS-24',
  model: 'HS-24WR',
  deviceClass: 'notification-appliance',
  lifecycle: 'unknown',
  region: 'US',
  hardwareRevisions: [],
  firmwareRevisions: [],
  manualRevisions: ['8830054 Rev D 5/24', '550-0593 02/01/13', '5403592 Rev Q 4/26'],
  listingFactIds: [],
  factIds: hsFacts.map((fact) => fact.id),
  facts: hsFacts,
  configurations: realHsConfigurations,
  customOrigin: null,
  verification: 'incomplete',
}

const p2Id = 'real-system-sensor-p2rled'
const p2Conditions = (candela) => ({
  waveform: 'DC', candela, tone: 'Temporal 3 High', mode: 'horn-strobe',
  voltage: '16–33 V DC', voltageRange: '16–33 V DC', selectorPosition: '1', mounting: 'wall',
})
const p2Facts = [
  incompleteObservation(realP2rledSource, p2Id, 'p2rled-identity', {
    observedModel: 'P2RLED', description: 'red indoor two-wire wall horn/strobe',
  }, locator('1', { section: 'Model identity', row: 'P2RLED' })),
  realFact(realP2rledSource, p2Id, {
    id: 'p2rled-position-1', fieldPath: 'selectorPosition', value: '1', unit: 'position',
    conditions: { selectorPosition: '1', tone: 'Temporal 3 High' },
    locator: locator('4', { section: 'Selector settings', row: 'Temporal 3 High', column: 'Position 1' }),
  }),
  ...[['15', '35'], ['30', '38']].map(([candela, value]) => realFact(realP2rledSource, p2Id, {
    id: `p2rled-combined-${candela}`, fieldPath: 'nacCurrent', value, unit: 'mA RMS',
    conditions: p2Conditions(candela),
    locator: locator('6', { table: 'Table 3', row: `P2RLED ${candela} cd`, column: 'Combined horn/strobe maximum' }),
  })),
  incompleteObservation(realCompatibilitySource, p2Id, 'p2rl-p2wl-compatibility-identity', {
    observedModel: 'P2RL/P2WL', requestedModel: 'P2RLED', exactModelMatch: 'no',
  }, locator('8', { row: 'P2RL/P2WL', note: 'Nonexact identity; no rating or count transfers' })),
]
const realP2Configurations = await Promise.all(['15', '30'].map((candela) => previewConfiguration(p2Facts, {
  id: `p2rled-${candela}-evidence-preview`,
  label: `P2RLED ${candela} cd — evidence preview; synchronization missing`,
  settings: {
    waveform: 'DC', candela, tone: 'Temporal 3 High', mode: 'horn-strobe', sync: null, voltage: '16–33 V DC',
  },
  supplementalConditions: { selectorPosition: '1', mounting: 'wall' },
  factIds: ['p2rled-identity', 'p2rled-position-1', `p2rled-combined-${candela}`],
})))
export const realP2rledModel = {
  id: p2Id,
  revision: 1,
  manufacturer: 'System Sensor',
  family: 'L-Series LED',
  model: 'P2RLED',
  deviceClass: 'notification-appliance',
  lifecycle: 'unknown',
  region: 'US',
  hardwareRevisions: [],
  firmwareRevisions: [],
  manualRevisions: ['I56-0022-000 8/25/2023', '5403592 Rev Q 4/26'],
  listingFactIds: [],
  factIds: p2Facts.map((fact) => fact.id),
  facts: p2Facts,
  configurations: realP2Configurations,
  customOrigin: null,
  verification: 'incomplete',
}

const ipaId = 'real-potter-ipa-4000'
const ipaFacts = [
  realFact(realIpaSource, ipaId, {
    id: 'ipa-nac-count', fieldPath: 'nacCount', value: '6', unit: 'NAC',
    conditions: { panel: 'IPA-4000' }, locator: locator('1', { row: 'Notification appliance circuits' }),
  }),
  realFact(realIpaSource, ipaId, {
    id: 'ipa-nac-rating', fieldPath: 'perNacRatingA', value: '3', unit: 'A',
    conditions: { panel: 'IPA-4000', scope: 'each NAC' }, locator: locator('1', { row: 'Each NAC' }),
  }),
  realFact(realIpaSource, ipaId, {
    id: 'ipa-shared-supply', fieldPath: 'sharedSupplyRatingA', value: '10', unit: 'A',
    conditions: { panel: 'IPA-4000', sharedBy: 'NACs/I/O/P-Link' },
    locator: locator('1', { row: 'Separate supply shared by NACs/I/O/P-Link' }),
  }),
  incompleteObservation(realCompatibilitySource, ipaId, 'ipa-compatibility-column', {
    panel: 'IPA', column: 'D', exactPairingEstablished: 'no',
  }, locator('3', { row: 'IPA panels', column: 'D' })),
]
export const realIpaModel = {
  id: ipaId,
  revision: 1,
  manufacturer: 'Potter',
  family: 'IPA',
  model: 'IPA-4000',
  deviceClass: 'panel',
  lifecycle: 'unknown',
  region: 'US',
  hardwareRevisions: [],
  firmwareRevisions: [],
  manualRevisions: ['8830102-K 08/26', '5403592 Rev Q 4/26'],
  listingFactIds: [],
  factIds: ipaFacts.map((fact) => fact.id),
  facts: ipaFacts,
  configurations: [],
  capabilityEvidence: 'System Sensor strobe only synchronization is documented on page 1; horn synchronization and exact HS-24WR/P2RLED pairings remain unestablished.',
  customOrigin: null,
  verification: 'incomplete',
}

export function realCatalogContent() {
  return structuredClone({
    sources: [realIpaSource, realHsSource, realHsInstallationSource, realP2rledSource, realCompatibilitySource],
    models: [realIpaModel, realHsModel, realP2rledModel],
    compatibility: [],
  })
}

export const syntheticM7Source = {
  id: 'syn-m7-doc',
  packageId: 'synthetic.m7.catalog',
  publisher: 'SYNTHETIC ONLY — not a manufacturer',
  title: 'SYNTHETIC M7 complete configuration and placement facts',
  documentNumber: 'SYNTHETIC-M7-ONLY',
  revision: 'SYN-1',
  publishedAt: null,
  effectiveAt: null,
  ecn: null,
  landingUrl: 'https://example.invalid/synthetic-m7',
  downloadUrl: null,
  region: 'SYNTHETIC TEST ONLY',
  applicability: ['Conspicuously synthetic software fixtures; no real product evidence'],
  originalSha256: null,
  mediaType: null,
  byteCount: null,
  attachmentId: null,
  retrievedAt: '2026-12-18T00:00:00.000Z',
  retrievalMethod: 'synthetic-fixture',
  lawfulCacheBasis: 'Synthetic original; no manufacturer bytes',
  currentnessCheckedAt: null,
  currentness: 'unknown',
  verification: 'source-checked',
  reviewer: 'Synthetic Reviewer A',
  reviewReference: 'Synthetic M7 source comparison only',
}
sourceDigests.set(syntheticM7Source.id, await contentDigest(syntheticM7Source))
const syntheticLocator = (row) => locator('1', {
  section: 'SYNTHETIC ONLY', table: 'Synthetic complete configuration facts', row, column: 'Synthetic value',
})
const syntheticFact = (subjectId, id, fieldPath, value, unit, conditions, overrides = {}) => ({
  id,
  revision: 1,
  subjectId,
  fieldPath,
  value,
  unit,
  conditions,
  source: { documentId: syntheticM7Source.id, revision: syntheticM7Source.revision, digest: sourceDigests.get(syntheticM7Source.id) },
  locator: syntheticLocator(id),
  excerpt: null,
  applicability: ['SYNTHETIC software test only'],
  exceptions: [],
  unresolvedQuestions: [],
  extraction: 'manual-transcription',
  verification: 'source-checked',
  verifier: 'Synthetic Reviewer A',
  verifiedAt: '2026-12-18T00:00:00.000Z',
  reviewNote: 'Synthetic fixture comparison; no real source or product approval',
  supersedes: null,
  supersededBy: null,
  ...overrides,
})

function syntheticSettings(family, candela) {
  return {
    waveform: 'synthetic-regulated-dc',
    candela,
    tone: 'synthetic-temporal-3-high',
    mode: 'synthetic-horn-strobe',
    sync: 'synthetic-sync',
    voltage: 'synthetic-24-vdc',
  }
}
function syntheticSupplemental(family) {
  return family === 'hs'
    ? { volume: 'synthetic-high', mounting: 'synthetic-wall', switchPositions: { 1: 'SYNTHETIC-ON' } }
    : { selectorPosition: '1', mounting: 'synthetic-wall' }
}
function syntheticTuple(family, candela) {
  const settings = syntheticSettings(family, candela)
  const supplemental = syntheticSupplemental(family)
  return {
    settings,
    supplemental,
    conditions: {
      ...settings,
      ...Object.fromEntries(Object.entries(supplemental).filter(([key]) => key !== 'switchPositions')),
      ...Object.fromEntries(Object.entries(supplemental.switchPositions ?? {}).map(([key, value]) => [`switch.${key}`, value])),
    },
  }
}

async function sealCompleteConfiguration(input) {
  const unsigned = {
    id: input.id,
    revision: 1,
    label: input.label,
    completeness: 'complete',
    settings: input.tuple.settings,
    supplementalConditions: input.tuple.supplemental,
    facts: [{ id: input.current.id, revision: input.current.revision }],
    evidence: [{
      factId: input.current.id,
      factRevision: input.current.revision,
      source: input.current.source,
      locator: input.current.locator,
      verification: input.current.verification,
    }],
  }
  return { ...unsigned, digest: await contentDigest(unsigned) }
}

async function syntheticAppliance(family, candela, currentValue, options = {}) {
  const id = options.id ?? `syn-${family}-${candela}`
  const tuple = syntheticTuple(family, candela)
  const suffix = options.id ? `-${options.id}` : ''
  const current = syntheticFact(id, `syn-${family}-combined-${candela}${suffix}`, 'nacCurrent', currentValue, 'mA', tuple.conditions)
  const facts = [
    current,
    syntheticFact(id, `syn-${family}-mounting-${candela}${suffix}`, 'mounting', '1', 'synthetic-mounting', tuple.conditions),
    syntheticFact(id, `syn-${family}-tone-${candela}${suffix}`, 'tone', '1', 'synthetic-tone', tuple.conditions),
  ]
  if (!options.absentOptional) {
    facts.push(syntheticFact(id, `syn-${family}-coverage-${candela}${suffix}`, 'coverage.visibleAreaSqFt',
      candela === '15' ? '100' : '150', 'ft2', tuple.conditions))
  }
  return {
    id,
    revision: 1,
    manufacturer: 'SYNTHETIC ONLY',
    family: `SYNTHETIC ${family.toUpperCase()}`,
    model: `SYNTHETIC ${family.toUpperCase()} ${candela}`,
    deviceClass: 'notification-appliance',
    lifecycle: 'synthetic-only',
    region: 'SYNTHETIC TEST ONLY',
    hardwareRevisions: [],
    firmwareRevisions: [],
    manualRevisions: ['SYNTHETIC-M7-ONLY SYN-1'],
    listingFactIds: [],
    factIds: facts.map((fact) => fact.id),
    facts,
    configurations: [await sealCompleteConfiguration({
      id: `syn-${family}-${candela}-complete`,
      label: `SYNTHETIC ${family.toUpperCase()} ${candela} cd — complete test configuration`,
      tuple,
      current,
    })],
    customOrigin: null,
    verification: 'source-checked',
  }
}

export const syntheticHs15 = await syntheticAppliance('hs', '15', '61')
export const syntheticHs30 = await syntheticAppliance('hs', '30', '82')
export const syntheticP2rled15 = await syntheticAppliance('p2rled', '15', '31')
export const syntheticP2rled30 = await syntheticAppliance('p2rled', '30', '43')
export const syntheticAbsentOptional = await syntheticAppliance('hs', '15', '64', {
  id: 'syn-hs-absent-optional', absentOptional: true,
})

const missingId = 'syn-hs-missing-required'
const missingTuple = syntheticTuple('hs', '15')
const missingCurrent = syntheticFact(missingId, 'syn-missing-required-current', 'nacCurrent', null, null, null, {
  source: null,
  locator: null,
  verification: 'incomplete',
  verifier: null,
  verifiedAt: null,
  reviewNote: null,
  unresolvedQuestions: ['SYNTHETIC required current intentionally absent; selection must block'],
})
const missingMounting = syntheticFact(missingId, 'syn-missing-required-mounting', 'mounting', '1', 'synthetic-mounting', missingTuple.conditions)
const missingPreviewUnsigned = {
  id: 'syn-missing-required-preview',
  revision: 1,
  label: 'SYNTHETIC missing required current — inspection only',
  completeness: 'evidence-preview',
  settings: { ...missingTuple.settings, sync: null },
  supplementalConditions: missingTuple.supplemental,
  facts: [{ id: missingMounting.id, revision: 1 }],
  evidence: [{
    factId: missingMounting.id,
    factRevision: 1,
    source: missingMounting.source,
    locator: missingMounting.locator,
    verification: missingMounting.verification,
  }],
}
export const syntheticMissingRequired = {
  id: missingId,
  revision: 1,
  manufacturer: 'SYNTHETIC ONLY',
  family: 'SYNTHETIC MISSING REQUIRED',
  model: 'SYNTHETIC HS MISSING REQUIRED CURRENT',
  deviceClass: 'notification-appliance',
  lifecycle: 'synthetic-only',
  region: 'SYNTHETIC TEST ONLY',
  hardwareRevisions: [],
  firmwareRevisions: [],
  manualRevisions: ['SYNTHETIC-M7-ONLY SYN-1'],
  listingFactIds: [],
  factIds: [missingCurrent.id, missingMounting.id],
  facts: [missingCurrent, missingMounting],
  configurations: [{ ...missingPreviewUnsigned, digest: await contentDigest(missingPreviewUnsigned) }],
  customOrigin: null,
  verification: 'incomplete',
}

const panelId = 'syn-panel'
const panelFacts = [
  syntheticFact(panelId, 'syn-panel-nac-rating', 'perNacRatingA', '3', 'A', { circuit: 'synthetic-NAC' }),
  syntheticFact(panelId, 'syn-panel-shared-supply', 'sharedSupplyRatingA', '10', 'A', { sharedBy: 'synthetic-NACs-only' }),
]
export const syntheticPanel = {
  id: panelId,
  revision: 1,
  manufacturer: 'SYNTHETIC ONLY',
  family: 'SYNTHETIC PANEL',
  model: 'SYNTHETIC PANEL A',
  deviceClass: 'panel',
  lifecycle: 'synthetic-only',
  region: 'SYNTHETIC TEST ONLY',
  hardwareRevisions: [],
  firmwareRevisions: [],
  manualRevisions: ['SYNTHETIC-M7-ONLY SYN-1'],
  listingFactIds: [],
  factIds: panelFacts.map((fact) => fact.id),
  facts: panelFacts,
  configurations: [],
  capabilityEvidence: 'SYNTHETIC synchronization evidence only; no real capability claim.',
  customOrigin: null,
  verification: 'source-checked',
}

const participant = (model, role) => ({
  role,
  manufacturer: model.manufacturer,
  model: model.model,
  modelRevision: model.revision,
})
const assertion = (id, appliance, prohibition) => ({
  id,
  revision: 1,
  circuitType: 'NAC',
  settings: configurationSettings(appliance),
  prohibition,
  participants: [participant(syntheticPanel, 'panel'), participant(appliance, 'appliance')],
  requiredModules: [],
  endOfLineConditions: [],
  countLimit: 4,
  currentLimit: { value: '1000', unit: 'mA' },
  factIds: ['syn-panel-nac-rating', appliance.facts[0].id],
  verification: 'source-checked',
  conflicts: [],
})
function configurationSettings(model) {
  return model.configurations[0].settings
}
const syntheticAssertions = [
  assertion('syn-compatible-hs-15', syntheticHs15, false),
  assertion('syn-prohibited-hs-30', syntheticHs30, true),
]
const query = (appliance) => ({
  circuitType: 'NAC',
  settings: configurationSettings(appliance),
  participants: [participant(syntheticPanel, 'panel'), participant(appliance, 'appliance')],
  modules: [],
  endOfLineConditions: [],
  count: 1,
  current: { value: appliance.facts[0].value, unit: 'mA' },
})
export const syntheticCompatibilityExamples = {
  compatible: query(syntheticHs15),
  prohibited: query(syntheticHs30),
  unknown: query(syntheticP2rled15),
}

const syntheticContent = {
  sources: [syntheticM7Source],
  models: [
    syntheticPanel,
    syntheticHs15,
    syntheticHs30,
    syntheticP2rled15,
    syntheticP2rled30,
    syntheticAbsentOptional,
    syntheticMissingRequired,
  ],
  compatibility: syntheticAssertions,
}
const syntheticPackageUnsigned = {
  kind: 'catalog',
  id: 'synthetic.m7.catalog',
  revision: 1,
  ...syntheticContent,
  createdAt: '2026-12-18T00:00:00.000Z',
  createdBy: 'SYNTHETIC fixture only',
  reason: 'Conspicuously synthetic M7 fixture; no production enablement or real compatibility',
  rollbackOf: null,
}
export const syntheticCatalogPackage = {
  ...syntheticPackageUnsigned,
  digest: await contentDigest(syntheticPackageUnsigned),
}
export function syntheticCatalogContent() {
  return structuredClone({
    sources: syntheticCatalogPackage.sources,
    models: syntheticCatalogPackage.models,
    compatibility: syntheticCatalogPackage.compatibility,
  })
}

export const reviewedSyntheticPlacement = await placementEvidence({
  package: await placementPackage({ id: 'synthetic.m7.placement' }),
})


// Task 6 review fixture: exact panel-owned compatibility evidence split from
// the appliance package. All identities and values remain conspicuously synthetic.
export async function splitSyntheticWizardPackages() {
  const appliancePackage = structuredClone(syntheticCatalogPackage)
  appliancePackage.id = 'synthetic.m7.split-appliance'
  appliancePackage.models = [syntheticHs15]
  appliancePackage.compatibility = []
  const { digest: _applianceDigest, ...unsignedAppliance } = appliancePackage
  appliancePackage.digest = await contentDigest(unsignedAppliance)

  const panelPackage = structuredClone(syntheticCatalogPackage)
  panelPackage.id = 'synthetic.m7.split-panel'
  panelPackage.models = [syntheticPanel]
  panelPackage.compatibility = [syntheticCatalogPackage.compatibility.find((assertion) =>
    assertion.id === 'syn-compatible-hs-15')]
  const { digest: _panelDigest, ...unsignedPanel } = panelPackage
  panelPackage.digest = await contentDigest(unsignedPanel)
  return { appliancePackage, panelPackage }
}
