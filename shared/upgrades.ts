import { canonicalize, contentDigest } from './canonical.ts'
import {
  catalogPackageSchema,
  type CatalogPackage,
  type PackagePin,
  type ReviewAttestation,
} from './catalog.ts'
import { projectSchema, type Project } from './design.ts'
import {
  calculationRunSnapshotSchema,
  runInputDigest,
  sealSnapshot,
  selectionSnapshotSchema,
  type CalculationRun,
  type Engineering,
  type SelectionContent,
  type SnapshotEnvelope,
} from './engineering.ts'
import {
  evaluateRulePackage,
  rulePackageSchema,
  type RuleDefinition,
  type RuleFinding,
  type RulePackage,
} from './rules.ts'

export type PublishedPackage = CatalogPackage | RulePackage
export type ProjectSnapshot = { revision: number; project: Project }
export type ProjectUpgradeIntent = {
  kind: 'catalog' | 'rules'
  packageId: string
  fromRevision: number
  toRevision: number
  fromDigest: string
  toDigest: string
}
export type ChangeSet<T> = { added: T[]; removed: T[]; changed: { before: T; after: T }[] }
export type PackageChange = {
  kind: string
  id: string
  factId?: string
  before?: unknown
  after?: unknown
}
export type FindingTransition = {
  runId: string
  before: RuleFinding | null
  after: RuleFinding | null
}
export type PackageComparison = {
  kind: 'catalog' | 'rules'
  packageId: string
  projectRevision: number
  oldPin: PackagePin
  newPin: PackagePin
  changes: PackageChange[]
  sources: ChangeSet<CatalogPackage['sources'][number]>
  models: ChangeSet<CatalogPackage['models'][number]>
  facts: ChangeSet<CatalogPackage['models'][number]['facts'][number]>
  compatibility: ChangeSet<CatalogPackage['compatibility'][number]>
  ruleDefinitions: ChangeSet<RuleDefinition>
  affectedSelections: string[]
  affectedRuns: string[]
  findings: { new: FindingTransition[]; resolved: FindingTransition[]; changed: FindingTransition[] }
  runPreviews: { runId: string; outputs: Record<string, string>; findings: RuleFinding[] }[]
  invalidatedAttestations: string[]
  limitations: string[]
  conflicts: string[]
}

const emptyChanges = <T,>(): ChangeSet<T> => ({ added: [], removed: [], changed: [] })
const pin = (value: PublishedPackage): PackagePin => ({
  packageId: value.id,
  revision: value.revision,
  digest: value.digest,
})
const same = (left: unknown, right: unknown) => canonicalize(left) === canonicalize(right)

function diffById<T extends { id: string }>(before: T[], after: T[]): ChangeSet<T> {
  const result = emptyChanges<T>()
  const oldRows = new Map(before.map((row) => [row.id, row]))
  const newRows = new Map(after.map((row) => [row.id, row]))
  for (const row of before) {
    const replacement = newRows.get(row.id)
    if (!replacement) result.removed.push(row)
    else if (!same(row, replacement)) result.changed.push({ before: row, after: replacement })
  }
  for (const row of after) if (!oldRows.has(row.id)) result.added.push(row)
  return result
}

function changedIds<T>(changes: ChangeSet<T extends { id: string } ? T : never>): Set<string> {
  return new Set([
    ...changes.removed.map((row) => row.id),
    ...changes.changed.map((row) => row.before.id),
  ])
}

function validatePackage(value: PublishedPackage): PublishedPackage {
  return value.kind === 'catalog' ? catalogPackageSchema.parse(value) : rulePackageSchema.parse(value)
}

function upgradedDefinitions(run: CalculationRun, target: PublishedPackage): RuleDefinition[] {
  if (target.kind !== 'rules' || !run.ruleDefinitions.some((definition) => definition.packageId === target.id)) {
    return run.ruleDefinitions
  }
  const definitions = run.ruleDefinitions.map((definition) => {
    if (definition.packageId !== target.id) return definition
    const replacement = target.definitions.find((candidate) => candidate.id === definition.id)
    if (!replacement) throw Error(`Rule definition ${definition.id} is missing from the target package`)
    return replacement
  })
  const existing = new Set(definitions.map((definition) => definition.id))
  for (const definition of target.definitions) {
    if (!existing.has(definition.id)) definitions.push(definition)
  }
  return definitions
}

function upgradedSourceFacts(run: CalculationRun, target: PublishedPackage, affectedIds: Set<string>) {
  if (target.kind !== 'catalog') return run.sourceFacts
  const targetFacts = target.models.flatMap((model) => model.facts)
  return run.sourceFacts.flatMap((fact) => {
    if (!affectedIds.has(fact.id)) return [fact]
    const replacement = targetFacts.find((candidate) => candidate.id === fact.id)
    return replacement ? [replacement] : []
  })
}

function findingTransitions(
  runId: string,
  before: RuleFinding[],
  after: RuleFinding[],
): Pick<PackageComparison, 'findings'>['findings'] {
  const result: PackageComparison['findings'] = { new: [], resolved: [], changed: [] }
  const oldFindings = new Map(before.map((finding) => [finding.ruleId, finding]))
  const newFindings = new Map(after.map((finding) => [finding.ruleId, finding]))
  for (const finding of after) {
    const previous = oldFindings.get(finding.ruleId)
    if (!previous) result.new.push({ runId, before: null, after: finding })
    else if (!same(previous, finding)) result.changed.push({ runId, before: previous, after: finding })
  }
  for (const finding of before) {
    if (!newFindings.has(finding.ruleId)) result.resolved.push({ runId, before: finding, after: null })
  }
  return result
}

function upgradedContext(
  run: CalculationRun,
  definitions: RuleDefinition[],
  sourceFacts: CalculationRun['sourceFacts'],
  target: PublishedPackage,
  newPin: PackagePin,
  selections?: SnapshotEnvelope<SelectionContent>[],
): CalculationRun['context'] {
  const settings = { ...run.context.settings }
  if (target.kind === 'catalog') {
    for (const reference of run.context.assertions) {
      const assertion = target.compatibility.find((candidate) => candidate.id === reference.id)
      if (assertion) Object.assign(settings, assertion.settings)
    }
  }
  for (const fact of sourceFacts) Object.assign(settings, fact.conditions ?? {})
  const models = target.kind === 'catalog'
    ? sourceFacts.map((fact) => {
        const model = target.models.find((candidate) => candidate.id === fact.subjectId &&
          candidate.facts.some((candidateFact) => candidateFact.id === fact.id && candidateFact.revision === fact.revision))
        if (!model) throw Error(`Source fact ${fact.id} has no exact target model`)
        return { id: model.id, revision: model.revision }
      }).filter((model, index, rows) => rows.findIndex((candidate) => same(candidate, model)) === index)
    : run.context.models
  return {
    ...run.context,
    catalogPackages: run.context.catalogPackages.map((candidate) =>
      target.kind === 'catalog' && candidate.packageId === target.id ? newPin : candidate),
    rulePackages: run.context.rulePackages.map((candidate) =>
      target.kind === 'rules' && candidate.packageId === target.id ? newPin : candidate),
    selections: selections
      ? run.context.selections.map((reference) => {
          const selection = selections.find((candidate) => candidate.content.selectionId === reference.selectionId)
          if (!selection) throw Error(`Calculation selection ${reference.selectionId} is unavailable`)
          return { selectionId: selection.content.selectionId, digest: selection.digest }
        })
      : run.context.selections,
    models,
    facts: sourceFacts.map((fact) => ({ id: fact.id, revision: fact.revision })),
    sources: [...new Set(sourceFacts.map((fact) => fact.source!.digest))],
    assertions: target.kind === 'catalog'
      ? run.context.assertions.flatMap((reference) => {
          const assertion = target.compatibility.find((candidate) => candidate.id === reference.id)
          return assertion ? [{ id: assertion.id, revision: assertion.revision }] : []
        })
      : run.context.assertions,
    settings,
    operationVersions: [...new Set(definitions.map((definition) =>
      `${definition.operation}@${definition.operationVersion}`))],
  }
}

function previewRun(
  envelope: SnapshotEnvelope<CalculationRun>,
  target: PublishedPackage,
  newPin: PackagePin,
  affectedFactIds: Set<string>,
) {
  const run = envelope.content
  const definitions = upgradedDefinitions(run, target)
  const sourceFacts = upgradedSourceFacts(run, target, affectedFactIds)
  const context = upgradedContext(run, definitions, sourceFacts, target, newPin)
  const evaluated = evaluateRulePackage({ definitions, inputs: run.inputs, sourceFacts, context })
  return { runId: run.runId, outputs: evaluated.outputs, findings: evaluated.findings }
}

export function comparePackageRevisions(
  oldPackage: PublishedPackage,
  newPackage: PublishedPackage,
  snapshot: ProjectSnapshot,
  reviews: ReviewAttestation[],
): PackageComparison {
  const before = validatePackage(oldPackage)
  const after = validatePackage(newPackage)
  if (before.kind !== after.kind || before.id !== after.id) {
    throw Error('Comparison requires two revisions of the same package')
  }
  const engineering = snapshot.project.engineering as Engineering | undefined
  const pins = before.kind === 'catalog' ? engineering?.catalogPackages : engineering?.rulePackages
  const oldPin = pins?.find((candidate) => candidate.packageId === before.id)
  if (!oldPin || oldPin.revision !== before.revision || oldPin.digest !== before.digest) {
    throw Error('The current project does not pin the comparison source revision')
  }

  const sources = before.kind === 'catalog' && after.kind === 'catalog'
    ? diffById(before.sources, after.sources)
    : emptyChanges<CatalogPackage['sources'][number]>()
  const models = before.kind === 'catalog' && after.kind === 'catalog'
    ? diffById(before.models, after.models)
    : emptyChanges<CatalogPackage['models'][number]>()
  const facts = before.kind === 'catalog' && after.kind === 'catalog'
    ? diffById(before.models.flatMap((model) => model.facts), after.models.flatMap((model) => model.facts))
    : emptyChanges<CatalogPackage['models'][number]['facts'][number]>()
  const compatibility = before.kind === 'catalog' && after.kind === 'catalog'
    ? diffById(before.compatibility, after.compatibility)
    : emptyChanges<CatalogPackage['compatibility'][number]>()
  const ruleDefinitions = before.kind === 'rules' && after.kind === 'rules'
    ? diffById(before.definitions, after.definitions)
    : emptyChanges<RuleDefinition>()
  const changes: PackageChange[] = [
    ...sources.added.map((row) => ({ kind: 'source-added', id: row.id, after: row })),
    ...sources.removed.map((row) => ({ kind: 'source-removed', id: row.id, before: row })),
    ...sources.changed.map((row) => ({ kind: 'source-changed', id: row.before.id, before: row.before, after: row.after })),
    ...models.added.map((row) => ({ kind: 'model-added', id: row.id, after: row })),
    ...models.removed.map((row) => ({ kind: 'model-removed', id: row.id, before: row })),
    ...models.changed.map((row) => ({ kind: 'model-changed', id: row.before.id, before: row.before, after: row.after })),
    ...facts.added.map((row) => ({ kind: 'fact-added', id: row.id, factId: row.id, after: row })),
    ...facts.removed.map((row) => ({ kind: 'fact-removed', id: row.id, factId: row.id, before: row })),
    ...facts.changed.map((row) => ({ kind: 'fact-changed', id: row.before.id, factId: row.before.id, before: row.before, after: row.after })),
    ...compatibility.added.map((row) => ({ kind: 'compatibility-added', id: row.id, after: row })),
    ...compatibility.removed.map((row) => ({ kind: 'compatibility-removed', id: row.id, before: row })),
    ...compatibility.changed.map((row) => ({ kind: 'compatibility-changed', id: row.before.id, before: row.before, after: row.after })),
    ...ruleDefinitions.added.map((row) => ({ kind: 'rule-added', id: row.id, after: row })),
    ...ruleDefinitions.removed.map((row) => ({ kind: 'rule-removed', id: row.id, before: row })),
    ...ruleDefinitions.changed.map((row) => ({ kind: 'rule-changed', id: row.before.id, before: row.before, after: row.after })),
  ]

  const sourceIds = changedIds(sources)
  const modelIds = changedIds(models)
  const factIds = changedIds(facts)
  const assertionIds = changedIds(compatibility)
  const affectedSelections = (engineering?.selections ?? []).filter((selection) => {
    if (before.kind !== 'catalog' || selection.content.package.packageId !== before.id) return false
    const content = selection.content
    return modelIds.has(content.model.id) ||
      content.model.facts.some((fact) => factIds.has(fact.id)) ||
      content.sources.some((source) => sourceIds.has(source.id)) ||
      content.compatibility.some((assertion) => assertionIds.has(assertion.id))
  }).map((selection) => selection.content.selectionId)
  const affectedRuns = before.kind === 'rules'
    ? (engineering?.calculationRuns ?? []).filter((run) =>
        run.content.ruleDefinitions.some((definition) => definition.packageId === before.id))
      .map((run) => run.content.runId)
    : (engineering?.calculationRuns ?? []).filter((run) =>
        run.content.context.catalogPackages.some((candidate) => candidate.packageId === before.id) ||
        run.content.sourceFacts.some((fact) => factIds.has(fact.id)))
      .map((run) => run.content.runId)
  const conflicts: string[] = []
  const blockedRuns = new Set<string>()
  const conflict = (message: string, runId?: string) => {
    if (!conflicts.includes(message)) conflicts.push(message)
    if (runId) blockedRuns.add(runId)
  }
  if (after.kind === 'catalog') {
    const targetFacts = after.models.flatMap((model) => model.facts)
    for (const selection of engineering?.selections ?? []) {
      if (!affectedSelections.includes(selection.content.selectionId)) continue
      const content = selection.content
      const model = after.models.find((candidate) => candidate.id === content.model.id)
      if (!model) conflict(`Selection ${content.selectionId} requires removed model ${content.model.id}`)
      for (const field of content.appliedFields) {
        if (!targetFacts.some((fact) => fact.id === field.factId)) {
          conflict(`Selection ${content.selectionId} requires removed fact ${field.factId}`)
        }
      }
      for (const assertion of content.compatibility) {
        if (!after.compatibility.some((candidate) => candidate.id === assertion.id)) {
          conflict(`Selection ${content.selectionId} requires removed compatibility assertion ${assertion.id}`)
        }
      }
    }
    for (const envelope of engineering?.calculationRuns ?? []) {
      const run = envelope.content
      if (!affectedRuns.includes(run.runId)) continue
      for (const fact of run.sourceFacts) {
        if (!factIds.has(fact.id)) continue
        const replacement = targetFacts.find((candidate) => candidate.id === fact.id)
        if (!replacement) conflict(`Run ${run.runId} requires removed fact ${fact.id}`, run.runId)
        else if (replacement.verification === 'conflicting') {
          conflict(`Run ${run.runId} has unresolved conflicting fact ${fact.id}`, run.runId)
        }
      }
      for (const reference of run.context.assertions) {
        if (!after.compatibility.some((assertion) => assertion.id === reference.id)) {
          conflict(`Run ${run.runId} requires removed compatibility assertion ${reference.id}`, run.runId)
        }
      }
    }
  } else {
    for (const envelope of engineering?.calculationRuns ?? []) {
      const run = envelope.content
      if (!affectedRuns.includes(run.runId)) continue
      for (const definition of run.ruleDefinitions.filter((candidate) => candidate.packageId === before.id)) {
        if (!after.definitions.some((candidate) => candidate.id === definition.id)) {
          conflict(`Run ${run.runId} requires removed rule definition ${definition.id}`, run.runId)
        }
      }
    }
  }
  const findings: PackageComparison['findings'] = { new: [], resolved: [], changed: [] }
  const runPreviews = (engineering?.calculationRuns ?? [])
    .filter((run) => affectedRuns.includes(run.content.runId) && !blockedRuns.has(run.content.runId))
    .map((run) => previewRun(run, after, pin(after), factIds))
  for (const preview of runPreviews) {
    const original = engineering?.calculationRuns.find((run) => run.content.runId === preview.runId)!
    const transitions = findingTransitions(preview.runId, original.content.findings, preview.findings)
    findings.new.push(...transitions.new)
    findings.resolved.push(...transitions.resolved)
    findings.changed.push(...transitions.changed)
  }
  const limitations = after.kind === 'catalog'
    ? after.sources.filter((source) => source.attachmentId === null || source.originalSha256 === null)
      .map((source) => `Original document unavailable for ${source.documentNumber} ${source.revision}; exact retained evidence can still be compared.`)
    : []
  const invalidatedAttestations = reviews.filter((review) =>
    review.kind === before.kind && review.packageId === before.id &&
    (review.revision === before.revision || review.digest === before.digest || review.subjectDigest === before.digest))
    .map((review) => review.id)

  return {
    kind: before.kind,
    packageId: before.id,
    projectRevision: snapshot.revision,
    oldPin: { ...oldPin },
    newPin: pin(after),
    changes,
    sources,
    models,
    facts,
    compatibility,
    ruleDefinitions,
    affectedSelections,
    affectedRuns,
    findings,
    runPreviews,
    invalidatedAttestations,
    limitations,
    conflicts,
  }
}

function replacementSelection(
  selection: SelectionContent,
  target: CatalogPackage,
  newPin: PackagePin,
): SelectionContent {
  const model = target.models.find((candidate) => candidate.id === selection.model.id)
  if (!model) throw Error(`Selected model ${selection.model.id} is missing from the target package`)
  const selectedFactIds = new Set(selection.appliedFields.map((field) => field.factId))
  for (const factId of selectedFactIds) {
    if (!model.facts.some((fact) => fact.id === factId)) {
      throw Error(`Selected fact ${factId} is missing from the target package`)
    }
  }
  const sources = target.sources.filter((source) => model.facts.some((fact) =>
    fact.source?.documentId === source.id && fact.source.revision === source.revision))
  const compatibility = selection.compatibility.map((assertion) => {
    const replacement = target.compatibility.find((candidate) => candidate.id === assertion.id)
    if (!replacement) throw Error(`Compatibility assertion ${assertion.id} is missing from the target package`)
    return replacement
  })
  return {
    ...selection,
    package: newPin,
    model,
    sources,
    compatibility,
  }
}

export async function buildProjectUpgrade(
  snapshot: ProjectSnapshot,
  comparison: PackageComparison,
  targetPackage: PublishedPackage,
  actor?: string,
): Promise<Project> {
  if (snapshot.revision !== comparison.projectRevision) {
    throw Error('The project revision changed; stage a fresh comparison')
  }
  const target = validatePackage(targetPackage)
  if (target.kind !== comparison.kind || target.id !== comparison.packageId ||
      target.revision !== comparison.newPin.revision || target.digest !== comparison.newPin.digest ||
      await contentDigest(target) !== target.digest) {
    throw Error('The target package digest or revision does not match the comparison')
  }
  const engineering = snapshot.project.engineering as Engineering | undefined
  if (!engineering) throw Error('The project has no engineering evidence to upgrade')
  const pins = target.kind === 'catalog' ? engineering.catalogPackages : engineering.rulePackages
  const currentPin = pins.find((candidate) => candidate.packageId === target.id)
  if (!currentPin || !same(currentPin, comparison.oldPin)) {
    throw Error('The current project pin does not match the comparison base')
  }
  if (comparison.conflicts.length) throw Error('Unresolved comparison conflicts block this upgrade')

  const selections = await Promise.all(engineering.selections.map(async (envelope) => {
    selectionSnapshotSchema.parse(envelope)
    if (!comparison.affectedSelections.includes(envelope.content.selectionId)) return envelope
    if (target.kind !== 'catalog') throw Error('A rule upgrade cannot replace catalog selections')
    const content = replacementSelection(envelope.content, target, comparison.newPin)
    return sealSnapshot(content)
  }))
  const nextPins = pins.map((candidate) => candidate.packageId === target.id ? comparison.newPin : candidate)
  const calculationRuns = [...engineering.calculationRuns]
  const affectedFactIds = changedIds(comparison.facts)
  for (const envelope of engineering.calculationRuns) {
    const run = envelope.content
    if (!comparison.affectedRuns.includes(run.runId)) continue
    const definitions = upgradedDefinitions(run, target)
    const sourceFacts = upgradedSourceFacts(run, target, affectedFactIds)
    const context = upgradedContext(run, definitions, sourceFacts, target, comparison.newPin, selections)
    const basis = {
      inputs: run.inputs,
      units: run.units,
      context,
      manualOverrides: run.manualOverrides,
      assumptions: run.assumptions,
    }
    const evaluated = evaluateRulePackage({ definitions, inputs: run.inputs, sourceFacts, context })
    const preview = comparison.runPreviews.find((candidate) => candidate.runId === run.runId)
    if (!preview || !same(preview.outputs, evaluated.outputs) || !same(preview.findings, evaluated.findings)) {
      throw Error(`Recalculated run ${run.runId} does not agree with the comparison preview`)
    }
    const content: CalculationRun = {
      runId: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      createdBy: actor ?? run.createdBy,
      inputDigest: await runInputDigest(basis),
      ...basis,
      formulaIds: definitions.map((definition) => `${definition.operation}@${definition.operationVersion}`),
      ruleDefinitions: definitions,
      sourceFacts,
      outputs: evaluated.outputs,
      findings: evaluated.findings,
      reviewReferences: [...new Set(evaluated.findings.flatMap((finding) => finding.reviewReferences))],
    }
    calculationRuns.push(calculationRunSnapshotSchema.parse(await sealSnapshot(content)))
  }
  return projectSchema.parse({
    ...snapshot.project,
    engineering: {
      ...engineering,
      selections,
      calculationRuns,
      ...(target.kind === 'catalog'
        ? { catalogPackages: nextPins }
        : { rulePackages: nextPins }),
    },
  })
}
