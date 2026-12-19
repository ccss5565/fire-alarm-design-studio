import {
  acceptanceIntentDigest,
  type AcceptanceKind,
  type AcceptanceStatus,
} from '../shared/acceptance.ts'
import { projectSchema, type Project, type Snapshot } from '../shared/design.ts'
import type { WizardEquipmentIntent } from '../shared/equipment.ts'
import type { PlacementEquipmentIntent } from '../shared/placementEquipment.ts'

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
export type WizardIntent = WizardEquipmentIntent | PlacementEquipmentIntent
export type AcceptanceRecoveryDecision =
  | 'wait'
  | 'adopt-committed'
  | 'allow-identical-retry'
  | 'allow-new-draft'
  | 'block-integrity'

export type AcceptanceRecoveryIdentity = {
  acceptanceId: string
  kind: AcceptanceKind
  intentDigest: string
}

export function decideAcceptanceRecovery(input: {
  retained: AcceptanceRecoveryIdentity
  candidate: AcceptanceRecoveryIdentity
  status: AcceptanceStatus
  discarded?: boolean
}): AcceptanceRecoveryDecision {
  const { retained, candidate, status } = input
  const identical = retained.acceptanceId === candidate.acceptanceId &&
    retained.kind === candidate.kind && retained.intentDigest === candidate.intentDigest
  if (!identical) {
    if (input.discarded && retained.acceptanceId !== candidate.acceptanceId &&
        (status.state === 'rejected' || status.state === 'retryable')) {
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

export async function queryAcceptance(
  projectId: string,
  acceptanceId: string,
): Promise<AcceptanceStatus> {
  const response = await acceptanceResponse(
    `/${encodeURIComponent(projectId)}/acceptances/${encodeURIComponent(acceptanceId)}`,
  )
  return await response.json() as AcceptanceStatus
}

export async function loadCommittedAcceptance(
  projectId: string,
  acceptanceId: string,
): Promise<Snapshot> {
  const status = await queryAcceptance(projectId, acceptanceId)
  if (status.state !== 'committed') throw new Error('Acceptance is not committed.')
  const response = await acceptanceResponse(
    `/${encodeURIComponent(projectId)}/${status.revision}`,
  )
  const snapshot = await response.json() as Snapshot
  if (snapshot.revision !== status.revision || snapshot.updated !== status.updated ||
      snapshot.project?.id !== projectId) {
    throw new Error('Committed acceptance snapshot revision or project does not match the ledger.')
  }
  projectSchema.parse(snapshot.project)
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
  load: (projectId: string, acceptanceId: string) => Promise<Snapshot>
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
  digest: string
  status: AcceptanceStatus
  discarded: boolean
}

export class WizardAcceptanceController {
  private retained: RetainedAcceptance | undefined
  private inFlight: { acceptanceId: string; promise: Promise<boolean> } | undefined
  private installed: { acceptanceId: string; digest: string; revision: number } | undefined
  private readonly phaseChanged: (phase: WizardAcceptancePhase) => void
  phase: WizardAcceptancePhase = 'idle'

  constructor(phaseChanged: (phase: WizardAcceptancePhase) => void = () => {}) {
    this.phaseChanged = phaseChanged
  }

  get locked(): boolean {
    return this.phase !== 'idle'
  }

  get canDismiss(): boolean {
    return !this.locked
  }

  private setPhase(phase: WizardAcceptancePhase): void {
    if (phase === this.phase) return
    this.phase = phase
    this.phaseChanged(phase)
  }

  dismiss(acceptanceId: string): boolean {
    if (this.locked || !this.retained || this.retained.intent.acceptanceId !== acceptanceId ||
        this.retained.status.state !== 'committed' || this.installed?.acceptanceId !== acceptanceId) {
      return false
    }
    this.retained = undefined
    this.installed = undefined
    return true
  }

  discard(acceptanceId: string): boolean {
    if (this.locked || !this.retained || this.retained.intent.acceptanceId !== acceptanceId) return false
    if (this.retained.status.state !== 'rejected' && this.retained.status.state !== 'retryable') return false
    this.retained.discarded = true
    return true
  }

  accept(
    next: Project,
    intent: WizardIntent,
    context: WizardAcceptanceContext,
    transport: WizardAcceptanceTransport,
  ): Promise<boolean> {
    if (this.inFlight) {
      if (this.inFlight.acceptanceId === intent.acceptanceId) return this.inFlight.promise
      return Promise.reject(new Error('Another wizard acceptance is already in flight.'))
    }
    if (this.phase !== 'outcome-unknown') this.setPhase('pending')
    const promise = this.perform(next, intent, context, transport).finally(() => {
      if (this.inFlight?.promise === promise) this.inFlight = undefined
    })
    this.inFlight = { acceptanceId: intent.acceptanceId, promise }
    return promise
  }

  private async perform(
    suppliedNext: Project,
    suppliedIntent: WizardIntent,
    context: WizardAcceptanceContext,
    transport: WizardAcceptanceTransport,
  ): Promise<boolean> {
    let saveStarted = false
    let retainLock = this.phase === 'outcome-unknown'
    try {
      if (!context.clean || !context.leaseCurrent || !context.available) {
        throw new Error('Save the current project and resolve editing access before wizard acceptance.')
      }
      if (!projectSchema.safeParse(suppliedNext).success || suppliedNext.id !== context.before.id) {
        throw new Error('This wizard candidate is invalid. Restage it from the saved project.')
      }

      let digest = this.retained?.intent === suppliedIntent && this.retained.next === suppliedNext
        ? this.retained.digest
        : await acceptanceIntentDigest(suppliedIntent)
      const candidate: AcceptanceRecoveryIdentity = {
        acceptanceId: suppliedIntent.acceptanceId,
        kind: suppliedIntent.kind,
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
          this.retained = {
            next: suppliedNext,
            intent: suppliedIntent,
            digest,
            status: { state: 'absent' },
            discarded: false,
          }
        } else if (priorDecision === 'block-integrity' &&
            (retainedIdentity.acceptanceId !== candidate.acceptanceId ||
             retainedIdentity.kind !== candidate.kind || retainedIdentity.intentDigest !== candidate.intentDigest)) {
          throw new Error(
            previous.discarded
              ? 'A changed candidate cannot reuse the old acceptance ID. Use a new ID.'
              : 'Discard the rejected draft before staging a changed candidate under a new acceptance ID.',
          )
        }
      }
      if (!this.retained) {
        this.retained = {
          next: suppliedNext,
          intent: suppliedIntent,
          digest,
          status: { state: 'absent' },
          discarded: false,
        }
      }
      const retained = this.retained
      const sameRetained = retained.intent.acceptanceId === suppliedIntent.acceptanceId &&
        retained.intent.kind === suppliedIntent.kind && retained.digest === digest
      if (sameRetained) {
        suppliedNext = retained.next
        suppliedIntent = retained.intent
        digest = retained.digest
      }

      if (this.installed && this.installed.acceptanceId === retained.intent.acceptanceId &&
          this.installed.digest === retained.digest &&
          (context.revision === this.installed.revision || context.revision === retained.intent.baseRevision)) {
        this.setPhase('idle')
        return true
      }

      const status = await transport.query(context.before.id, retained.intent.acceptanceId)
      retained.status = status
      retained.discarded = false
      const retainedIdentity: AcceptanceRecoveryIdentity = {
        acceptanceId: retained.intent.acceptanceId,
        kind: retained.intent.kind,
        intentDigest: retained.digest,
      }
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
        const snapshot = await transport.load(context.before.id, retained.intent.acceptanceId)
        if (snapshot.revision !== status.revision || snapshot.updated !== status.updated ||
            snapshot.project.id !== context.before.id) {
          throw new Error('Committed acceptance snapshot revision or project does not match the ledger.')
        }
        projectSchema.parse(snapshot.project)
        context.onSuccess(snapshot)
        this.installed = {
          acceptanceId: retained.intent.acceptanceId,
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
      if (result.acceptance) {
        retained.status = result.acceptance
        if (result.acceptance.state === 'pending') {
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
      const snapshot: Snapshot = {
        project: result.project ?? retained.next,
        revision: result.revision!,
        updated: result.updated,
      }
      projectSchema.parse(snapshot.project)
      context.onSuccess(snapshot)
      retained.status = {
        state: 'committed',
        revision: snapshot.revision,
        updated: snapshot.updated,
      }
      this.installed = {
        acceptanceId: retained.intent.acceptanceId,
        digest: retained.digest,
        revision: snapshot.revision,
      }
      this.setPhase('idle')
      return true
    } catch (cause) {
      const knownRejection = cause instanceof ApiError && cause.status < 500 && !retainLock
      const outcomeUnknown = !knownRejection &&
        (retainLock || saveStarted || (cause instanceof ApiError && cause.status >= 500))
      if (knownRejection && this.retained) {
        this.retained.status = {
          state: 'rejected',
          code: cause.code ?? 'http-rejection',
          message: cause.message,
        }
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
