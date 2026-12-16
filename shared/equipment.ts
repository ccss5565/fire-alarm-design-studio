import { z } from 'zod'
import {
  evaluateCompatibility,
  modelGate,
  packagePinSchema,
  sha256Schema,
  type CatalogPackage,
  type CompatibilityAssertion,
  type CompatibilityQuery,
  type EquipmentModel,
  type Fact,
} from './catalog.ts'
import { contentDigest } from './canonical.ts'

const requiredText = (maximum: number) => z.string().trim().min(1).max(maximum)

export const fieldAliases: Record<string, string> = {
  nacCurrent: 'nacMa',
  slcCurrent: 'slcMa',
  standbyCurrent: 'standby',
  alarmCurrent: 'alarm',
  auxiliaryCurrent: 'aux',
  otherCurrent: 'other',
}

export const allowedTargetPaths: Record<'device' | 'worksheet' | 'route', Set<string>> = {
  device: new Set(['standby', 'alarm', 'aux', 'other', 'nacMa', 'slcMa', 'addresses']),
  worksheet: new Set(['standby', 'alarm', 'aux', 'other', 'hours', 'minutes', 'factor', 'battery', 'charger', 'supplyLimit', 'auxLimit']),
  route: new Set(['ampacity', 'limit', 'extra', 'ohms', 'volts', 'minimum', 'addresses']),
}

export const equipmentGroupSchema = z.strictObject({
  id: requiredText(160),
  package: packagePinSchema,
  modelId: requiredText(160),
  modelRevision: z.int().positive(),
  intendedUse: requiredText(80),
  settings: z.record(z.string(), requiredText(80)),
  modules: z.array(requiredText(160)),
  endOfLineConditions: z.array(requiredText(240)),
  deviceIds: z.array(z.uuid()).min(1).max(1000),
})
export type EquipmentGroup = z.infer<typeof equipmentGroupSchema>

export const equipmentCandidateSchema = z.strictObject({
  baseRevision: z.int().positive(),
  panel: z.strictObject({
    package: packagePinSchema,
    modelId: requiredText(160),
    modelRevision: z.int().positive(),
  }).nullable(),
  groups: z.array(equipmentGroupSchema).max(100),
})
export type EquipmentCandidate = z.infer<typeof equipmentCandidateSchema>

export const equipmentIntentSchema = z.strictObject({
  baseRevision: z.int().positive(),
  candidateDigest: sha256Schema,
  candidate: equipmentCandidateSchema,
})
export type EquipmentIntent = z.infer<typeof equipmentIntentSchema>

export async function candidateDigest(candidate: EquipmentCandidate): Promise<string> {
  return contentDigest(equipmentCandidateSchema.parse(candidate))
}

const checkedFact = (fact: Fact) =>
  ['source-checked', 'engineering-reviewed'].includes(fact.verification)

export function panelOptions(packages: CatalogPackage[]): { package: CatalogPackage; model: EquipmentModel }[] {
  const result: { package: CatalogPackage; model: EquipmentModel }[] = []
  for (const pkg of packages) {
    for (const model of pkg.models) {
      if (model.deviceClass !== 'panel') continue
      if (modelGate(model, model.facts.filter(checkedFact).map((fact) => fact.id)) >= 2) {
        result.push({ package: pkg, model })
      }
    }
  }
  return result
}

export function shortlistModels(
  pkg: CatalogPackage,
  panel: EquipmentModel,
  intendedUse: string,
): { model: EquipmentModel; assertions: CompatibilityAssertion[] }[] {
  const result: { model: EquipmentModel; assertions: CompatibilityAssertion[] }[] = []
  for (const model of pkg.models) {
    if (model.deviceClass === 'panel' || model.id === panel.id) continue
    const assertions = pkg.compatibility.filter((assertion) =>
      assertion.circuitType === intendedUse &&
      assertion.participants.some((participant) =>
        participant.role === 'panel' && participant.manufacturer === panel.manufacturer &&
        participant.model === panel.model && participant.modelRevision === panel.revision) &&
      assertion.participants.some((participant) =>
        participant.role !== 'panel' && participant.manufacturer === model.manufacturer &&
        participant.model === model.model && participant.modelRevision === model.revision))
    if (assertions.length) result.push({ model, assertions })
  }
  return result
}

export function settingChoices(
  pkg: CatalogPackage,
  panel: EquipmentModel,
  model: EquipmentModel,
  intendedUse: string,
): Record<string, string[]> {
  const choices = new Map<string, Set<string>>()
  const add = (key: string, value: string) => {
    const set = choices.get(key) ?? new Set<string>()
    set.add(value)
    choices.set(key, set)
  }
  const entry = shortlistModels(pkg, panel, intendedUse).find((candidate) => candidate.model.id === model.id)
  for (const assertion of entry?.assertions ?? []) {
    for (const [key, value] of Object.entries(assertion.settings)) add(key, value)
  }
  for (const fact of model.facts) {
    for (const [key, value] of Object.entries(fact.conditions ?? {})) add(key, value)
  }
  return Object.fromEntries([...choices.entries()].map(([key, set]) => [key, [...set].sort()]))
}

export function resolveModelFacts(
  model: EquipmentModel,
  settings: Record<string, string>,
  targetKind: 'device' | 'worksheet',
): { fact: Fact; path: string }[] {
  const seen = new Map<string, { fact: Fact; path: string }>()
  for (const fact of model.facts) {
    if (!checkedFact(fact)) continue
    if (!Object.entries(fact.conditions ?? {}).every(([key, value]) => settings[key] === value)) continue
    const path = fieldAliases[fact.fieldPath] ?? fact.fieldPath
    if (!allowedTargetPaths[targetKind].has(path)) continue
    if (seen.has(path)) throw Error(`Duplicate catalog mapping for ${path}`)
    seen.set(path, { fact, path })
  }
  return [...seen.values()]
}

export function evaluateGroup(
  pkg: CatalogPackage,
  panel: EquipmentModel,
  group: EquipmentGroup,
): {
  state: 'compatible' | 'prohibited' | 'conflicting' | 'unknown'
  assertionIds: string[]
  mappings: { fact: Fact; path: string }[]
} {
  const model = pkg.models.find((candidate) =>
    candidate.id === group.modelId && candidate.revision === group.modelRevision)
  if (!model) return { state: 'unknown', assertionIds: [], mappings: [] }
  const mappings = resolveModelFacts(model, group.settings, 'device')
  const currentFact = mappings.find((mapping) =>
    mapping.path === (group.intendedUse === 'SLC' ? 'slcMa' : 'nacMa'))
  const result = evaluateCompatibility(pkg.compatibility, {
    circuitType: group.intendedUse,
    settings: group.settings as CompatibilityQuery['settings'],
    participants: [
      { role: 'panel', manufacturer: panel.manufacturer, model: panel.model, modelRevision: panel.revision },
      { role: 'appliance', manufacturer: model.manufacturer, model: model.model, modelRevision: model.revision },
    ],
    modules: group.modules,
    endOfLineConditions: group.endOfLineConditions,
    count: group.deviceIds.length,
    current: currentFact?.fact.value && currentFact.fact.unit
      ? { value: currentFact.fact.value, unit: currentFact.fact.unit }
      : null,
  })
  return { state: result.state, assertionIds: result.assertionIds, mappings }
}
