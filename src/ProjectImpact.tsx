import { useEffect, useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import type { Project } from '../shared/design.ts'
import type { Engineering } from '../shared/engineering.ts'
import {
  buildProjectUpgrade,
  type PackageComparison,
  type PublishedPackage,
} from '../shared/upgrades.ts'
import { Modal } from './ui.tsx'
import { catalogRequest } from './catalogApi.ts'

const jsonHeaders = { 'content-type': 'application/json' }

type PackageSummary = {
  kind: 'catalog' | 'rules'
  id: string
  revision: number
  digest: string
}

type Staged = {
  comparison: PackageComparison
  target: PublishedPackage
  candidate?: Project
}

export function ProjectImpact({
  project,
  revision,
  actor,
  authorized,
  disabled,
  close,
  accept,
}: {
  project: Project
  revision: number
  actor: string
  authorized: boolean
  disabled: boolean
  close: () => void
  accept: (candidate: Project, comparison: PackageComparison) => Promise<boolean>
}) {
  const engineering = project.engineering as Engineering | undefined
  const pins = [...(engineering?.catalogPackages ?? []), ...(engineering?.rulePackages ?? [])]
  const [packages, setPackages] = useState<PackageSummary[]>([])
  const [selected, setSelected] = useState('')
  const [staged, setStaged] = useState<Staged>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    void catalogRequest<PackageSummary[]>('/packages')
      .then((result) => {
        if (active) setPackages(result)
      })
      .catch(() => {
        if (active) setError('Installed package revisions are unavailable. No project changes were made.')
      })
    return () => { active = false }
  }, [])

  const choices = packages.filter((candidate) => {
    const current = pins.find((pin) => pin.packageId === candidate.id)
    return current && current.revision !== candidate.revision &&
      ((candidate.kind === 'catalog' && engineering?.catalogPackages.includes(current)) ||
       (candidate.kind === 'rules' && engineering?.rulePackages.includes(current)))
  })

  async function stage() {
    if (disabled || busy || !selected) return
    const [kind, packageId, revisionText] = selected.split(':')
    const toRevision = Number(revisionText)
    const current = pins.find((pin) => pin.packageId === packageId)
    if (!current || !Number.isSafeInteger(toRevision)) return
    setBusy(true)
    setError('')
    setStaged(undefined)
    try {
      const comparison = await catalogRequest<PackageComparison>('/compare', {
        method: 'POST', headers: jsonHeaders,
        body: JSON.stringify({
          projectId: project.id,
          projectRevision: revision,
          kind,
          packageId,
          fromRevision: current.revision,
          toRevision,
        }),
      })
      const target = await catalogRequest<PublishedPackage>(
        `/packages/${kind}/${packageId}/${toRevision}`,
      )
      setStaged({ comparison, target })
      const candidate = comparison.conflicts.length
        ? undefined
        : await buildProjectUpgrade({ revision, project }, comparison, target, actor)
      setStaged({ comparison, target, candidate })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Comparison failed. No project changes were made.')
    } finally {
      setBusy(false)
    }
  }

  async function acceptStaged() {
    if (!staged?.candidate || disabled || busy || !authorized) return
    setBusy(true)
    setError('')
    try {
      await accept(staged.candidate, staged.comparison)
      close()
    } catch {
      setStaged(undefined)
      setError('The upgrade was not saved. Its preview is invalid now; unsaved work is preserved for export or undo.')
    } finally {
      setBusy(false)
    }
  }

  const comparison = staged?.comparison
  const transitions = comparison
    ? [...comparison.findings.new, ...comparison.findings.resolved, ...comparison.findings.changed]
    : []

  return (
    <Modal title="Project impact" close={close}>
      <p className="notice">
        Compare exact immutable evidence against saved revision {revision}. Staging and cancellation do not change the project.
      </p>
      {disabled && <p role="alert">Save pending edits and restore editing access before staging or accepting an upgrade.</p>}
      {!authorized && <p className="notice">A Manager or administrator must accept an engineering upgrade.</p>}
      {error && <div className="error" role="alert"><TriangleAlert />{error}</div>}
      {!pins.length ? <p>No catalog or rule package is pinned by this project.</p> : (
        <>
          <label>
            Target package revision
            <select value={selected} disabled={busy} onChange={(event) => {
              setSelected(event.target.value)
              setStaged(undefined)
              setError('')
            }}>
              <option value="">Choose an exact revision</option>
              {choices.map((candidate) => {
                const key = `${candidate.kind}:${candidate.id}:${candidate.revision}`
                return <option key={key} value={key}>{candidate.kind} · {candidate.id} · revision {candidate.revision}</option>
              })}
            </select>
          </label>
          <button className="box" disabled={disabled || busy || !selected} onClick={() => void stage()}>
            {busy && !comparison ? 'Staging…' : 'Stage comparison'}
          </button>
        </>
      )}

      {comparison && (
        <section className="catalog-inspection" aria-label="Staged project impact">
          <h3>{comparison.packageId}</h3>
          <p>Current revision {comparison.oldPin.revision}</p>
          <p>Proposed revision {comparison.newPin.revision}</p>
          <small>Compared against project revision {comparison.projectRevision}. Acceptance creates one new revision.</small>

          <h3>Evidence changes</h3>
          {comparison.changes.length ? comparison.changes.map((change, index) => (
            <p key={`${change.kind}:${change.id}:${index}`}><strong>{change.kind}</strong> · {change.id}</p>
          )) : <p>No source, model, compatibility, or rule-definition content changes.</p>}

          <h3>Old and proposed calculations</h3>
          {!comparison.runPreviews.length && <p>No calculation preview is available for the affected runs.</p>}
          {comparison.runPreviews.map((preview) => {
            const original = engineering?.calculationRuns.find((run) => run.content.runId === preview.runId)
            return (
              <article key={preview.runId}>
                <strong>Run {preview.runId}</strong>
                <p>Before: <code>{JSON.stringify(original?.content.outputs ?? {})}</code></p>
                <p>Proposed: <code>{JSON.stringify(preview.outputs)}</code></p>
              </article>
            )
          })}
          {transitions.map((transition, index) => (
            <p key={`${transition.runId}:${transition.after?.ruleId ?? transition.before?.ruleId}:${index}`}>
              {transition.after?.ruleId ?? transition.before?.ruleId}: {transition.before?.outcome ?? 'None'} → {transition.after?.outcome ?? 'Resolved'}
            </p>
          ))}

          <h3>Limitations and conflicts</h3>
          {comparison.limitations.map((limitation) => <p className="notice" key={limitation}>{limitation}</p>)}
          {comparison.conflicts.map((conflict) => <p className="error" key={conflict}>{conflict}</p>)}
          {!comparison.limitations.length && !comparison.conflicts.length && <p>No evidence limitations or unresolved conflicts.</p>}

          <h3>Invalidated reviews</h3>
          {comparison.invalidatedAttestations.length
            ? comparison.invalidatedAttestations.map((id) => <p key={id}>{id}</p>)
            : <p>No exact-revision attestations are invalidated.</p>}
          <p>Affected selections: {comparison.affectedSelections.length}. Historical runs remain immutable; recalculation appends new runs.</p>
          <div className="row">
            <button className="box" disabled={busy} onClick={close}>Cancel comparison</button>
            <button
              className="primary"
              disabled={disabled || busy || !authorized || !staged?.candidate || comparison.conflicts.length > 0}
              onClick={() => void acceptStaged()}
            >
              {busy ? 'Accepting…' : 'Accept upgrade'}
            </button>
          </div>
        </section>
      )}
    </Modal>
  )
}
