import { useEffect, useRef, useState } from 'react'
import { Check, GitCompare, X } from 'lucide-react'
import type { Floor, Project, Source } from '../shared/design.ts'
import {
  alignmentByText,
  markRevision,
  type Box,
  type PlanComparison,
} from '../shared/revisions.ts'
import { renderPlan } from './importPlan.ts'
import { planDifferences } from './comparePlans.ts'
import { Modal } from './ui.tsx'

export function ComparePlans({
  project,
  floors,
  sources,
  initialBase,
  initialRevised,
  close,
  apply,
  review,
}: {
  project: Project
  floors: Floor[]
  sources: Source[]
  initialBase: string
  initialRevised: string
  close: () => void
  apply: (marked: Floor, comparison: PlanComparison) => void
  review: (floorId: string, changeId: string, status: 'accepted' | 'dismissed') => void
}) {
  const [baseId, setBase] = useState(initialBase)
  const [revisedId, setRevised] = useState(initialRevised)
  const base = floors.find((floor) => floor.id === baseId) || floors[0]
  const revised = floors.find((floor) => floor.id === revisedId) || floors[1] || floors[0]
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [matches, setMatches] = useState(0)
  const [boxes, setBoxes] = useState<Box[]>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const comparisonId = useRef(crypto.randomUUID()).current
  useEffect(() => {
    const alignment = alignmentByText(base, revised)
    setOffset({ x: alignment.x, y: alignment.y })
    setMatches(alignment.matches)
    setBoxes(undefined)
    setError('')
  }, [baseId, revisedId])
  const marked = boxes === undefined ? undefined : markRevision(base, comparisonId, boxes)
  const affected = marked
    ? [...marked.devices, ...marked.routes].filter((item) => item.affected).length
    : 0
  async function analyze() {
    if (!base.source || !revised.source || base.id === revised.id) return
    setBusy(true)
    setError('')
    try {
      const baseSource = sources.find((source) => source.id === base.source)!
      const revisedSource = sources.find((source) => source.id === revised.source)!
      const [before, after] = await Promise.all([
        renderPlan(baseSource, base.page ?? 1),
        renderPlan(revisedSource, revised.page ?? 1),
      ])
      setBoxes(await planDifferences(before, after, base.width, base.height, offset))
    } catch {
      setError('Could not compare these plans. Check both previews and try manual tracing.')
    } finally {
      setBusy(false)
    }
  }
  function applyComparison() {
    if (!marked || boxes === undefined || !base.source || !revised.source) return
    apply(marked, {
      id: comparisonId,
      baseFloor: base.id,
      revisedFloor: revised.id,
      baseSource: base.source,
      revisedSource: revised.source,
      createdAt: new Date().toISOString(),
      offset,
      clouds: boxes.length,
      affected,
      summary: `Compared ${base.name} with ${revised.name}: ${boxes.length} revision clouds, ${affected} affected items.`,
    })
  }
  return (
    <Modal title="Compare drawings" close={close}>
      <div className="compare">
        <p>
          Align and compare local previews. Pixel differences are review clues, not verified
          architectural changes. Existing geometry is never moved automatically.
        </p>
        <label>
          Base floor
          <select value={base.id} onChange={(event) => setBase(event.target.value)}>
            {floors.filter((floor) => floor.source).map((floor) => (
              <option value={floor.id} key={floor.id}>
                {floor.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Revised floor
          <select value={revised.id} onChange={(event) => setRevised(event.target.value)}>
            {floors.filter((floor) => floor.source).map((floor) => (
              <option value={floor.id} key={floor.id}>
                {floor.name}
              </option>
            ))}
          </select>
        </label>
        <div className="alignment">
          <label>
            Alignment X
            <input
              type="number"
              value={offset.x}
              onChange={(event) => {
                setOffset({ ...offset, x: Number(event.target.value) })
                setBoxes(undefined)
              }}
            />
          </label>
          <label>
            Alignment Y
            <input
              type="number"
              value={offset.y}
              onChange={(event) => {
                setOffset({ ...offset, y: Number(event.target.value) })
                setBoxes(undefined)
              }}
            />
          </label>
        </div>
        <small>
          {matches
            ? matches + ' shared text references supplied the initial alignment.'
            : 'No shared text positions; verify the initial alignment manually.'}
        </small>
        <button
          className="box wide"
          disabled={busy || base.id === revised.id || !base.source || !revised.source}
          onClick={analyze}
        >
          <GitCompare />
          {busy ? 'Comparing locally…' : 'Analyze drawings'}
        </button>
        {error && <p className="notice">{error}</p>}
        {boxes !== undefined && marked && (
          <section className="comparisonResult">
            <h3>
              {boxes.length} revision clouds · {affected} affected items
            </h3>
            {marked.changes?.some((change) => change.label.startsWith('Affected device')) && (
              <p>Affected device review required. No symbol will be moved automatically.</p>
            )}
            {!boxes.length && <p>No differences exceeded the review threshold.</p>}
            <button className="primary wide" onClick={applyComparison}>
              <Check />
              Apply comparison
            </button>
          </section>
        )}
        {!!base.changes?.length && (
          <section className="revisionReview">
            <h3>Revision review · {base.name}</h3>
            {base.changes.map((change) => (
              <div data-testid="revision-change" className="revisionChange" key={change.id}>
                <strong>{change.label}</strong>
                <small>
                  {change.status[0].toUpperCase() + change.status.slice(1)} · {change.detail}
                </small>
                {change.status === 'pending' && (
                  <div className="row">
                    <button onClick={() => review(base.id, change.id, 'accepted')}>
                      <Check />
                      Accept suggestion
                    </button>
                    <button onClick={() => review(base.id, change.id, 'dismissed')}>
                      <X />
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            ))}
          </section>
        )}
        {!!project.comparisons?.length && (
          <section className="revisionLog">
            <h3>Comparison changelog</h3>
            {project.comparisons.map((comparison) => (
              <p key={comparison.id}>
                {comparison.summary} {new Date(comparison.createdAt).toLocaleString()}
              </p>
            ))}
          </section>
        )}
      </div>
    </Modal>
  )
}
