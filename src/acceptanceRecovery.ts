import { z } from 'zod'
import {
  acceptanceIntentDigest,
  type AcceptanceKind,
  type AcceptanceStatus,
} from '../shared/acceptance.ts'
import { projectSchema, type Project, type Snapshot } from '../shared/design.ts'
import { stableStructuralStringify, structuralDigest } from '../shared/planGeneration.ts'
import type { WizardEquipmentIntent } from '../shared/equipment.ts'
import type { PlacementEquipmentIntent } from '../shared/placementEquipment.ts'
import { assertGenerationSize, type GenerationIntent } from '../shared/generation.ts'

export class ApiError extends Error {
  status: number
  code: string | null

  constructor(status: number, code: string | null, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export type WizardAcceptancePhase = 'idle' | 'pending' | 'outcome-unknown'
export type WizardIntent = WizardEquipmentIntent | PlacementEquipmentIntent | GenerationIntent
export type AcceptanceRecoveryDecision =
  | 'wait'
  | 'adopt-committed'
  | 'allow-identical-retry'
  | 'allow-new-draft'
  | 'block-integrity'

export const acceptanceStatusSchema = z.discriminatedUnion('state', [
  z.strictObject({ state: z.literal('absent') }),
  z.strictObject({
    state: z.literal('pending'),
    recovery: z.enum(['awaiting-executor', 'integrity-blocked']).optional(),
  }),
  z.strictObject({
    state: z.literal('rejected'),
    code: z.string(),
    message: z.string(),
  }),
  z.strictObject({
    state: z.literal('retryable'),
    code: z.literal('acceptance-interrupted'),
  }),
  z.strictObject({
    state: z.literal('committed'),
    revision: z.int().positive(),
    updated: z.iso.datetime(),
  }),
])

const acceptanceDraftSchema = z.strictObject({
  project: projectSchema,
  revision: z.int().positive(),
  updated: z.iso.datetime(),
})

export const acceptanceSnapshotSchema = z.strictObject({
  project: projectSchema,
  revision: z.int().positive(),
  updated: z.iso.datetime(),
  interrupted: acceptanceDraftSchema.optional(),
  engineeringIntegrity: z.array(z.unknown()).optional(),
  engineeringReadOnly: z.boolean().optional(),
})

const serializedIntentSchema = z.object({
  kind: z.enum(['equipment', 'placementEquipment', 'generation']),
  acceptanceId: z.uuid(),
  baseRevision: z.int().positive(),
  candidateTimestamp: z.iso.datetime(),
})

const digestSchema = z.string().regex(/^[0-9a-f]{64}$/)

const serializedRecoverySchema = z.strictObject({
  version: z.literal(1),
  projectId: z.uuid(),
  phase: z.enum(['idle', 'pending', 'outcome-unknown']),
  retained: z.strictObject({
    candidateBytes: z.string(),
    intentBytes: z.string(),
    digest: digestSchema,
    status: acceptanceStatusSchema,
    discarded: z.boolean(),
  }),
  installed: z.strictObject({
    acceptanceId: z.uuid(),
    kind: z.enum(['equipment', 'placementEquipment', 'generation']),
    digest: digestSchema,
    revision: z.int().positive(),
  }).optional(),
})

export type AcceptanceRecoveryIdentity = {
  acceptanceId: string
  kind: AcceptanceKind
  intentDigest: string
}

export function decideAcceptanceRecovery(input: {
  retained: AcceptanceRecoveryIdentity
  candidate: AcceptanceRecoveryIdentity
  status: unknown
  discarded?: boolean
}): AcceptanceRecoveryDecision {
  const parsedStatus = acceptanceStatusSchema.safeParse(input.status)
  if (!parsedStatus.success) return 'block-integrity'
  const status = parsedStatus.data
  const { retained, candidate } = input
  const identical = retained.acceptanceId === candidate.acceptanceId &&
    retained.kind === candidate.kind && retained.intentDigest === candidate.intentDigest
  if (!identical) {
    if (input.discarded && retained.acceptanceId !== candidate.acceptanceId &&
        (status.state === 'rejected' || status.state === 'retryable' || (retained.kind === 'generation' && status.state === 'absent'))) {
      return 'allow-new-draft'
    }
    return 'block-integrity'
  }
  switch (status.state) {
    case 'pending':
      return status.recovery === 'integrity-blocked' ? 'block-integrity' : 'wait'
    case 'committed':
      return 'adopt-committed'
    case 'rejected':
    case 'retryable':
    case 'absent':
      return 'allow-identical-retry'
    default:
      return 'block-integrity'
  }
}

export async function apiResponseError(response: Response): Promise<ApiError> {
  let body: unknown
  try {
    body = await response.json()
  } catch {
    body = undefined
  }
  const error = typeof body === 'object' && body && 'error' in body
    ? (body as { error: unknown }).error
    : undefined
  const nested = typeof error === 'object' && error ? error as { code?: unknown; message?: unknown } : undefined
  const code = nested && typeof nested.code === 'string' ? nested.code : null
  const fallback = response.status === 409
    ? 'Another edit was saved first. Export your copy before reloading.'
    : response.status === 413
      ? 'Project exceeds 24 MiB. Export a copy.'
      : response.status === 423
        ? 'The required editing lease is not held.'
        : 'Could not access this project. Check the local service.'
  const message = nested && typeof nested.message === 'string'
    ? nested.message
    : typeof error === 'string'
      ? error
      : fallback
  return new ApiError(response.status, code, message)
}

async function acceptanceResponse(path: string): Promise<Response> {
  const response = await fetch('/api/v1/projects' + path)
  if (!response.ok) throw await apiResponseError(response)
  return response
}

class AcceptanceIntegrityError extends Error {}

function parseAcceptanceStatus(input: unknown): AcceptanceStatus {
  const parsed = acceptanceStatusSchema.safeParse(input)
  if (!parsed.success) throw new AcceptanceIntegrityError('Acceptance ledger returned an invalid state.')
  return parsed.data
}

function parseAcceptanceSnapshot(input: unknown): Snapshot {
  const parsed = acceptanceSnapshotSchema.safeParse(input)
  if (!parsed.success) {
    const detail = parsed.error.issues[0]?.message ?? 'invalid snapshot metadata'
    throw new AcceptanceIntegrityError(`Invalid acceptance snapshot: ${detail}`)
  }
  return parsed.data
}

export async function queryAcceptance(
  projectId: string,
  acceptanceId: string,
): Promise<AcceptanceStatus> {
  const response = await acceptanceResponse(
    `/${encodeURIComponent(projectId)}/acceptances/${encodeURIComponent(acceptanceId)}`,
  )
  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new AcceptanceIntegrityError('Acceptance ledger returned malformed JSON state.')
  }
  return parseAcceptanceStatus(body)
}

export async function loadCommittedAcceptance(
  projectId: string,
  acceptanceId: string,
  committed?: AcceptanceStatus,
): Promise<Snapshot> {
  const status = committed ? parseAcceptanceStatus(committed) : await queryAcceptance(projectId, acceptanceId)
  if (status.state !== 'committed') throw new Error('Acceptance is not committed.')
  const response = await acceptanceResponse(
    `/${encodeURIComponent(projectId)}/${status.revision}`,
  )
  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new AcceptanceIntegrityError('Acceptance snapshot returned malformed JSON.')
  }
  const snapshot = parseAcceptanceSnapshot(body)
  if (snapshot.revision !== status.revision || snapshot.updated !== status.updated ||
      snapshot.project.id !== projectId) {
    throw new Error('Committed acceptance snapshot revision or project does not match the ledger.')
  }
  return snapshot
}

export type WizardSaveResult = {
  revision?: number
  updated?: string
  project?: Project
  acceptance?: AcceptanceStatus
}

export type WizardAcceptanceTransport = {
  query: (projectId: string, acceptanceId: string) => Promise<AcceptanceStatus>
  load: (projectId: string, acceptanceId: string, committed?: AcceptanceStatus) => Promise<Snapshot>
  save: (next: Project, intent: WizardIntent, revision: number) => Promise<WizardSaveResult>
}

export type WizardAcceptanceContext = {
  before: Project
  revision: number
  clean: boolean
  leaseCurrent: boolean
  available: boolean
  onSuccess: (snapshot: Snapshot) => void
  onError: (message: string, outcomeUnknown: boolean) => void
}

type RetainedAcceptance = {
  next: Project
  intent: WizardIntent
  candidateBytes: string
  intentBytes: string
  digest: string
  status: AcceptanceStatus
  discarded: boolean
}

type AcceptanceAttempt = {
  next: Project
  intent: WizardIntent
  candidateBytes: string
  intentBytes: string
  digest: Promise<string>
}

type InFlightAcceptance = {
  acceptanceId: string
  kind: AcceptanceKind
  candidateBytes: string
  intentBytes: string
  digest: Promise<string>
  promise: Promise<boolean>
}

function jsonBytes(value: unknown): string {
  const bytes = JSON.stringify(value)
  if (typeof bytes !== 'string') throw new Error('Wizard acceptance requires JSON candidate and intent bytes.')
  return bytes
}

function immutableJson<T>(bytes: string): T {
  const value = JSON.parse(bytes) as T
  const freeze = (item: unknown): void => {
    if (!item || typeof item !== 'object' || Object.isFrozen(item)) return
    for (const child of Object.values(item)) freeze(child)
    Object.freeze(item)
  }
  freeze(value)
  return value
}

function sameBytes(left: string, right: string): boolean {
  return left === right
}

export class WizardAcceptanceController {
  private retained: RetainedAcceptance | undefined
  private inFlight: InFlightAcceptance | undefined
  private installed: { acceptanceId: string; kind: AcceptanceKind; digest: string; revision: number } | undefined
  private integrityFailure: string | undefined
  private readonly phaseChanged: (phase: WizardAcceptancePhase) => void
  private readonly recoveryChanged: () => void | Promise<void>
  private persistence: Promise<void> = Promise.resolve()
  phase: WizardAcceptancePhase = 'idle'

  constructor(
    phaseChanged: (phase: WizardAcceptancePhase) => void = () => {},
    recoveryChanged: () => void | Promise<void> = () => {},
  ) {
    this.phaseChanged = phaseChanged
    this.recoveryChanged = recoveryChanged
  }

  get locked(): boolean {
    return this.phase !== 'idle'
  }

  get generationRecovery() {
    const item = this.retained
    if (!item || item.intent.kind !== 'generation' || item.discarded) return undefined
    return { next: item.next, intent: item.intent, status: item.status, installed: !!this.installed }
  }

  get canDismiss(): boolean {
    return !this.locked
  }

  get hasRecovery(): boolean {
    return !!this.integrityFailure || (!!this.retained &&
      !(this.retained.intent.kind === 'generation' && this.retained.discarded))
  }

  private setPhase(phase: WizardAcceptancePhase): void {
    if (phase !== this.phase) {
      this.phase = phase
      this.phaseChanged(phase)
    }
    this.queueRecovery()
  }

  private queueRecovery(): void {
    const pending = this.persistence.then(() => this.recoveryChanged())
    pending.catch(() => {})
    this.persistence = pending
  }

  private persistenceFailure(cause: unknown, onError: WizardAcceptanceContext['onError']): Error {
    const detail = cause instanceof Error && cause.message ? ` ${cause.message}` : ''
    const failure = new Error(
      `Reload recovery unavailable.${detail} Do not reload this project; export a backup and preserve the open window.`,
    )
    if (this.phase !== 'outcome-unknown') {
      this.phase = 'outcome-unknown'
      this.phaseChanged(this.phase)
    }
    onError(failure.message, true)
    return failure
  }

  async flushRecovery(
    onError: WizardAcceptanceContext['onError'] = () => {},
  ): Promise<void> {
    try {
      await this.persistence
    } catch (cause) {
      throw this.persistenceFailure(cause, onError)
    }
  }

  dismiss(acceptanceId: string): boolean {
    if (this.locked || !this.retained || this.retained.intent.acceptanceId !== acceptanceId ||
        this.retained.status.state !== 'committed' || this.installed?.acceptanceId !== acceptanceId) {
      return false
    }
    this.retained = undefined
    this.installed = undefined
    this.queueRecovery()
    return true
  }

  discard(acceptanceId: string): boolean {
    if (this.locked || !this.retained || this.retained.intent.acceptanceId !== acceptanceId) return false
    if (this.retained.status.state !== 'rejected' && this.retained.status.state !== 'retryable' &&
        !(this.retained.intent.kind === 'generation' && this.retained.status.state === 'absent')) return false
    this.retained.discarded = true
    this.queueRecovery()
    return true
  }

  serialize(): string | undefined {
    if (this.integrityFailure) throw new Error(this.integrityFailure)
    if (!this.retained) return undefined
    return JSON.stringify({
      version: 1,
      projectId: this.retained.next.id,
      phase: this.phase,
      retained: {
        candidateBytes: this.retained.candidateBytes,
        intentBytes: this.retained.intentBytes,
        digest: this.retained.digest,
        status: this.retained.status,
        discarded: this.retained.discarded,
      },
      installed: this.installed,
    })
  }

  static rehydrate(
    serialized: string,
    phaseChanged: (phase: WizardAcceptancePhase) => void = () => {},
    recoveryChanged: () => void | Promise<void> = () => {},
  ): WizardAcceptanceController {
    const record = serializedRecoverySchema.parse(JSON.parse(serialized))
    const next = immutableJson<Project>(record.retained.candidateBytes)
    const intent = immutableJson<WizardIntent>(record.retained.intentBytes)
    projectSchema.parse(next)
    serializedIntentSchema.parse(intent)
    if (intent.kind === 'generation') {
      assertGenerationSize('recoveryBytes', {
        candidateBytes: record.retained.candidateBytes,
        intentBytes: record.retained.intentBytes,
      })
    }
    if (next.id !== record.projectId || jsonBytes(next) !== record.retained.candidateBytes ||
        jsonBytes(intent) !== record.retained.intentBytes) {
      throw new Error('Retained acceptance bytes or project identity are invalid.')
    }
    if (record.installed &&
        (record.installed.acceptanceId !== intent.acceptanceId || record.installed.kind !== intent.kind ||
         record.installed.digest !== record.retained.digest || record.retained.status.state !== 'committed' ||
         record.installed.revision !== record.retained.status.revision)) {
      throw new Error('Retained installed acceptance identity or committed revision is inconsistent.')
    }
    const controller = new WizardAcceptanceController(phaseChanged, recoveryChanged)
    controller.phase = record.installed || record.retained.status.state === 'committed' ||
      (intent.kind === 'generation' && record.phase === 'pending')
      ? 'outcome-unknown'
      : record.phase
    controller.retained = {
      next,
      intent,
      candidateBytes: record.retained.candidateBytes,
      intentBytes: record.retained.intentBytes,
      digest: record.retained.digest,
      status: record.retained.status,
      discarded: record.retained.discarded,
    }
    // Stored installation claims are hints only. A successful explicit accept
    // must reconcile them with the authoritative ledger and validated snapshot.
    controller.installed = undefined
    return controller
  }

  static integrityBlocked(
    message: string,
    phaseChanged: (phase: WizardAcceptancePhase) => void = () => {},
    recoveryChanged: () => void | Promise<void> = () => {},
  ): WizardAcceptanceController {
    const controller = new WizardAcceptanceController(phaseChanged, recoveryChanged)
    controller.phase = 'outcome-unknown'
    controller.integrityFailure = message
    return controller
  }

  accept(
    next: Project,
    intent: WizardIntent,
    context: WizardAcceptanceContext,
    transport: WizardAcceptanceTransport,
  ): Promise<boolean> {
    let attempt: AcceptanceAttempt
    try {
      const candidateBytes = jsonBytes(next)
      const intentBytes = jsonBytes(intent)
      if (intent.kind === 'generation') assertGenerationSize('recoveryBytes', { candidateBytes, intentBytes })
      const immutableNext = immutableJson<Project>(candidateBytes)
      const immutableIntent = immutableJson<WizardIntent>(intentBytes)
      attempt = {
        next: immutableNext,
        intent: immutableIntent,
        candidateBytes,
        intentBytes,
        digest: acceptanceIntentDigest(immutableIntent),
      }
    } catch (cause) {
      return Promise.reject(cause)
    }

    if (this.integrityFailure) {
      attempt.digest.catch(() => {})
      return Promise.reject(new Error(this.integrityFailure))
    }

    if (this.inFlight) {
      const active = this.inFlight
      const identicalBytes = active.acceptanceId === attempt.intent.acceptanceId &&
        active.kind === attempt.intent.kind &&
        sameBytes(active.candidateBytes, attempt.candidateBytes) &&
        sameBytes(active.intentBytes, attempt.intentBytes)
      if (!identicalBytes) {
        attempt.digest.catch(() => {})
        return Promise.reject(new Error(
          active.acceptanceId === attempt.intent.acceptanceId
            ? 'The in-flight acceptance candidate or intent identity changed.'
            : 'Another wizard acceptance is already in flight.',
        ))
      }
      return Promise.all([active.digest, attempt.digest]).then(([activeDigest, candidateDigest]) => {
        if (activeDigest !== candidateDigest) {
          throw new Error('The in-flight acceptance intent digest changed.')
        }
        return active.promise
      })
    }

    if (this.phase !== 'outcome-unknown') this.setPhase('pending')
    const performed = this.perform(attempt, context, transport)
    const promise = performed.then(
      async (result) => {
        await this.flushRecovery(context.onError)
        return result
      },
      async (cause) => {
        await this.flushRecovery(context.onError)
        throw cause
      },
    ).finally(() => {
      if (this.inFlight?.promise === promise) this.inFlight = undefined
    })
    this.inFlight = {
      acceptanceId: attempt.intent.acceptanceId,
      kind: attempt.intent.kind,
      candidateBytes: attempt.candidateBytes,
      intentBytes: attempt.intentBytes,
      digest: attempt.digest,
      promise,
    }
    return promise
  }

  private newRetained(attempt: AcceptanceAttempt, digest: string): RetainedAcceptance {
    return {
      next: attempt.next,
      intent: attempt.intent,
      candidateBytes: attempt.candidateBytes,
      intentBytes: attempt.intentBytes,
      digest,
      status: { state: 'absent' },
      discarded: false,
    }
  }

  private async perform(
    attempt: AcceptanceAttempt,
    context: WizardAcceptanceContext,
    transport: WizardAcceptanceTransport,
  ): Promise<boolean> {
    let saveStarted = false
    let retainLock = this.phase === 'outcome-unknown'
    try {
      if (!context.clean || !context.leaseCurrent || !context.available) {
        throw new Error('Save the current project and resolve editing access before wizard acceptance.')
      }
      if (!projectSchema.safeParse(attempt.next).success || attempt.next.id !== context.before.id) {
        throw new Error('This wizard candidate is invalid. Restage it from the saved project.')
      }

      if (attempt.intent.kind === 'generation') {
        const { generationIntentSchema } = await import('../shared/generationAcceptance.ts')
        if (!(await generationIntentSchema.safeParseAsync(attempt.intent)).success ||
            await structuralDigest(attempt.next) !== attempt.intent.candidateStructuralDigest) {
          throw new AcceptanceIntegrityError('Generation candidate and retained evidence do not match.')
        }
      }
      const digest = await attempt.digest
      const candidate: AcceptanceRecoveryIdentity = {
        acceptanceId: attempt.intent.acceptanceId,
        kind: attempt.intent.kind,
        intentDigest: digest,
      }
      if (this.retained) {
        const previous = this.retained
        const retainedIdentity: AcceptanceRecoveryIdentity = {
          acceptanceId: previous.intent.acceptanceId,
          kind: previous.intent.kind,
          intentDigest: previous.digest,
        }
        const priorDecision = decideAcceptanceRecovery({
          retained: retainedIdentity,
          candidate,
          status: previous.status,
          discarded: previous.discarded,
        })
        if (priorDecision === 'allow-new-draft') {
          this.retained = this.newRetained(attempt, digest)
          this.queueRecovery()
        } else {
          const exact = previous.intent.acceptanceId === attempt.intent.acceptanceId &&
            previous.intent.kind === attempt.intent.kind && previous.digest === digest &&
            sameBytes(previous.candidateBytes, attempt.candidateBytes) &&
            sameBytes(previous.intentBytes, attempt.intentBytes)
          if (!exact) {
            throw new Error(
              previous.discarded
                ? 'A changed candidate cannot reuse the old acceptance ID. Use a new ID.'
                : (previous.status.state === 'rejected' || previous.status.state === 'retryable') &&
                    previous.intent.acceptanceId !== attempt.intent.acceptanceId
                  ? 'Discard the rejected draft before staging a changed candidate under a new acceptance ID.'
                  : 'The retained candidate or intent changed; changed bytes cannot reuse this acceptance ID.',
            )
          }
        }
      }
      if (!this.retained) {
        this.retained = this.newRetained(attempt, digest)
        this.queueRecovery()
      }
      const retained = this.retained
      const retainedIdentity: AcceptanceRecoveryIdentity = {
        acceptanceId: retained.intent.acceptanceId,
        kind: retained.intent.kind,
        intentDigest: retained.digest,
      }
      // The retained candidate and intent must be transaction-complete before
      // any authoritative reconciliation, installation fast path, or save.
      if (retained.intent.kind === 'generation' && retainLock) this.queueRecovery()
      await this.flushRecovery(context.onError)

      const checkGeneration = async (snapshot: Snapshot) => {
        if (retained.intent.kind === 'generation' &&
            (snapshot.revision !== retained.intent.baseRevision + 1 ||
             await structuralDigest(snapshot.project) !== retained.intent.candidateStructuralDigest)) {
          throw new AcceptanceIntegrityError('The committed generation does not match the retained candidate.')
        }
      }

      if (this.installed && this.installed.acceptanceId === retained.intent.acceptanceId &&
          this.installed.kind === retained.intent.kind && this.installed.digest === retained.digest) {
        if (context.revision === this.installed.revision || context.revision === retained.intent.baseRevision) {
          this.setPhase('idle')
          return true
        }
        throw new Error('The installed acceptance revision is not the original base or current revision.')
      }

      let queried: unknown
      try {
        queried = await transport.query(context.before.id, retained.intent.acceptanceId)
      } catch (cause) {
        if (cause instanceof AcceptanceIntegrityError) {
          retainLock = true
          this.setPhase('outcome-unknown')
        }
        throw cause
      }
      const parsedStatus = acceptanceStatusSchema.safeParse(queried)
      if (!parsedStatus.success) {
        retainLock = true
        this.setPhase('outcome-unknown')
        throw new AcceptanceIntegrityError(
          'Acceptance ledger returned an invalid state; the retained draft is integrity-blocked.',
        )
      }
      const status = parsedStatus.data
      retained.status = status
      retained.discarded = false
      this.queueRecovery()
      const decision = decideAcceptanceRecovery({ retained: retainedIdentity, candidate: retainedIdentity, status })
      if (decision === 'wait') {
        retainLock = true
        this.setPhase('outcome-unknown')
        return false
      }
      if (decision === 'block-integrity') {
        retainLock = true
        this.setPhase('outcome-unknown')
        throw new Error('Acceptance recovery is integrity-blocked; preserve the draft for diagnosis.')
      }
      if (decision === 'adopt-committed') {
        if (status.state !== 'committed') throw new Error('Committed acceptance status is inconsistent.')
        retainLock = true
        this.setPhase('outcome-unknown')
        if (context.revision !== retained.intent.baseRevision && context.revision !== status.revision) {
          throw new Error('The committed acceptance revision is neither the original base nor the current revision.')
        }
        const snapshot = parseAcceptanceSnapshot(
          await transport.load(context.before.id, retained.intent.acceptanceId, status),
        )
        if (snapshot.revision !== status.revision || snapshot.updated !== status.updated ||
            snapshot.project.id !== context.before.id) {
          throw new Error('Committed acceptance snapshot revision or project does not match the ledger.')
        }
        await checkGeneration(snapshot)
        if (context.revision === status.revision) {
          if (stableStructuralStringify(context.before) !== stableStructuralStringify(snapshot.project)) {
            throw new Error('The current revision does not exactly match the committed acceptance snapshot.')
          }
          this.installed = {
            acceptanceId: retained.intent.acceptanceId,
            kind: retained.intent.kind,
            digest: retained.digest,
            revision: snapshot.revision,
          }
          this.setPhase('idle')
          return true
        }
        context.onSuccess(snapshot)
        this.installed = {
          acceptanceId: retained.intent.acceptanceId,
          kind: retained.intent.kind,
          digest: retained.digest,
          revision: snapshot.revision,
        }
        this.setPhase('idle')
        return true
      }

      if (retainLock) {
        // Reconciliation establishes that an identical retry is safe. It never
        // turns that reconciliation into an automatic second save.
        this.setPhase('idle')
        return false
      }
      if (retained.intent.baseRevision !== context.revision) {
        throw new Error('This wizard preview is no longer current. Restage it from the saved project.')
      }

      saveStarted = true
      this.setPhase('pending')
      const result = await transport.save(retained.next, retained.intent, context.revision)
      if (result.acceptance !== undefined) {
        retained.status = parseAcceptanceStatus(result.acceptance)
        this.queueRecovery()
        if (retained.status.state === 'pending') {
          retainLock = true
          this.setPhase('outcome-unknown')
          return false
        }
        this.setPhase('idle')
        return false
      }
      if (!Number.isSafeInteger(result.revision) || !result.updated) {
        throw new Error('Wizard acceptance returned no committed revision.')
      }
      // Once the PUT succeeds, a failed readback cannot establish rejection.
      if (retained.intent.kind === 'generation') retainLock = true
      const snapshot = parseAcceptanceSnapshot(
        retained.intent.kind === 'generation' && !result.project
          ? await transport.load(context.before.id, retained.intent.acceptanceId, {
              state: 'committed', revision: result.revision!, updated: result.updated,
            })
          : { project: result.project ?? retained.next, revision: result.revision, updated: result.updated },
      )
      await checkGeneration(snapshot)
      if (snapshot.project.id !== context.before.id || snapshot.revision !== result.revision || snapshot.updated !== result.updated) {
        throw new Error('Wizard acceptance returned a snapshot for a different project.')
      }
      context.onSuccess(snapshot)
      retained.status = {
        state: 'committed',
        revision: snapshot.revision,
        updated: snapshot.updated,
      }
      this.installed = {
        acceptanceId: retained.intent.acceptanceId,
        kind: retained.intent.kind,
        digest: retained.digest,
        revision: snapshot.revision,
      }
      this.setPhase('idle')
      return true
    } catch (cause) {
      retainLock = retainLock || this.phase === 'outcome-unknown'
      const knownRejection = cause instanceof ApiError && cause.status < 500 && !retainLock
      const outcomeUnknown = !knownRejection &&
        (retainLock || saveStarted || (cause instanceof ApiError && cause.status >= 500))
      if (knownRejection && this.retained) {
        this.retained.status = {
          state: 'rejected',
          code: cause.code ?? 'http-rejection',
          message: cause.message,
        }
        this.queueRecovery()
      }
      this.setPhase(outcomeUnknown ? 'outcome-unknown' : 'idle')
      context.onError(
        cause instanceof Error ? cause.message : 'Wizard acceptance failed. The draft is retained.',
        outcomeUnknown,
      )
      throw cause
    }
  }
}
