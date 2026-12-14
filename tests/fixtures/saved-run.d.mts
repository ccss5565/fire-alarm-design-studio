import type { Project } from '../../shared/design.ts'
import type { CatalogPackage } from '../../shared/catalog.ts'
import type {
  CalculationRun,
  Engineering,
  SelectionContent,
  SnapshotEnvelope,
} from '../../shared/engineering.ts'
import type { RuleDefinition, RulePackage } from '../../shared/rules.ts'

export function sealedSyntheticCalculationRun(): Promise<{
  run: SnapshotEnvelope<CalculationRun>
  fixture: any
  definition: RuleDefinition
}>

export function sealedSourcedCalculationRun(project: Project, actor?: string): Promise<{
  catalogPackage: CatalogPackage
  rulePackage: RulePackage
  selection: SnapshotEnvelope<SelectionContent>
  run: SnapshotEnvelope<CalculationRun>
  engineering: Engineering
}>
