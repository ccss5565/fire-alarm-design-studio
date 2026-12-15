import { canonicalize } from './canonical.ts'
import {
  calculationRunSnapshotSchema,
  integrityFinding,
  runInputDigest,
  verifySnapshot,
  type CalculationRun,
  type SnapshotEnvelope,
} from './engineering.ts'
import { evaluateRulePackage, type RuleFinding } from './rules.ts'

async function savedInputDigest(content: unknown): Promise<string> {
  try {
    return await runInputDigest(content as CalculationRun)
  } catch {
    return ''
  }
}

function blocked(inputDigest: string, finding: RuleFinding) {
  return { outputs: {}, findings: [finding], inputDigest }
}

export async function reproduceCalculationRun(run: SnapshotEnvelope<CalculationRun>): Promise<{
  outputs: Record<string, string>
  findings: RuleFinding[]
  inputDigest: string
}> {
  const content = run?.content
  const unsupported = content && Array.isArray(content.ruleDefinitions) &&
    content.ruleDefinitions.some((definition) => definition?.operationVersion !== 1)
  if (unsupported) {
    const inputDigest = await savedInputDigest(content)
    try {
      const evaluated = evaluateRulePackage({
        definitions: content.ruleDefinitions,
        inputs: content.inputs,
        sourceFacts: content.sourceFacts,
        context: content.context,
      })
      return { outputs: {}, findings: evaluated.findings, inputDigest }
    } catch {
      return blocked(inputDigest, integrityFinding(
        'unsupported-operation-version',
        'A saved rule uses an unsupported operation version.',
      ))
    }
  }

  const parsed = calculationRunSnapshotSchema.safeParse(run)
  if (!parsed.success) {
    return blocked(await savedInputDigest(content), integrityFinding(
      'engineering-schema-invalid',
      'Saved calculation evidence does not match the strict schema.',
    ))
  }
  const saved = parsed.data
  const integrity = await verifySnapshot(saved)
  const inputDigest = await savedInputDigest(saved.content)
  if (!integrity.valid) return blocked(inputDigest, integrity.finding!)
  if (inputDigest !== saved.content.inputDigest) {
    return blocked(inputDigest, integrityFinding(
      'input-digest-mismatch',
      'Saved inputs differ from their digest.',
    ))
  }
  const evaluated = evaluateRulePackage({
    definitions: saved.content.ruleDefinitions,
    inputs: saved.content.inputs,
    sourceFacts: saved.content.sourceFacts,
    context: saved.content.context,
  })
  if (canonicalize(evaluated.outputs) !== canonicalize(saved.content.outputs) ||
      canonicalize(evaluated.findings) !== canonicalize(saved.content.findings)) {
    return blocked(inputDigest, integrityFinding(
      'replay-mismatch',
      'Replayed evidence differs from the saved result.',
    ))
  }
  return { outputs: evaluated.outputs, findings: evaluated.findings, inputDigest }
}
