import { useEffect, useState } from 'react'
import { Check, ScanText, X } from 'lucide-react'
import { identifyText, type ArchitectureCandidate } from '../shared/architecture.ts'
import { shapes, validShape } from '../shared/geometry.ts'
import type { Floor, Route, Source } from '../shared/design.ts'
import { uid } from '../shared/design.ts'
import { recognizeText } from './importPlan.ts'
import { Modal } from './ui.tsx'

export function Identification({
  floor,
  source,
  background,
  readOnly,
  close,
  apply,
}: {
  floor: Floor
  source?: Source
  background?: string
  readOnly: boolean
  close: () => void
  apply: (floor: Floor) => boolean
}) {
  const [candidates, setCandidates] = useState<ArchitectureCandidate[]>(floor.candidates || [])
  const [state, setState] = useState('idle')
  useEffect(() => setCandidates(floor.candidates || []), [floor])
  function save(next: ArchitectureCandidate[], addition?: Route) {
    const changed = apply({
      ...floor,
      ...(addition ? { routes: [...floor.routes, addition] } : {}),
      candidates: next,
    })
    if (changed) setCandidates(next)
  }
  function confirm(candidate: ArchitectureCandidate) {
    const reviewed = { ...candidate, status: 'confirmed' as const }
    let addition: Route | undefined
    if (candidate.points && shapes.some((kind) => kind === candidate.kind)) {
      if (!validShape(candidate.kind, candidate.points)) return
      addition = {
        id: uid(),
        kind: candidate.kind as Route['kind'],
        label: candidate.label,
        points: candidate.points,
        locked: false,
        note: 'User-confirmed · ' + candidate.provenance,
      }
    }
    save(
      candidates.map((item) => (item.id === candidate.id ? reviewed : item)),
      addition,
    )
  }
  async function read() {
    if (!background) return
    setState('reading')
    try {
      const text = await recognizeText(background)
      const found = identifyText(text.split('\n'), 'OCR', floor.page)
      const next = [...candidates, ...found].slice(0, 500)
      save(next)
      setState(found.length ? 'done' : 'empty')
    } catch {
      setState('failed')
    }
  }
  return (
    <Modal title="Identify architecture" close={close}>
      <p>
        Offline suggestions are assumptions, not verified geometry. Review labels and provenance
        before confirming. Identification never sets a scale.
      </p>
      {source && source.type !== 'dxf' && (
        <button className="box wide" disabled={!background || state === 'reading'} onClick={read}>
          <ScanText />
          {state === 'reading' ? 'Reading drawing on this computer…' : 'Read drawing text'}
        </button>
      )}
      {state === 'failed' && <p className="notice">Text recognition failed. Trace the evidence manually.</p>}
      {state === 'empty' && <p className="notice">No supported labels were recognized.</p>}
      <div className="candidates">
        {candidates.map((candidate, index) => (
          <div className="candidate" data-testid="candidate" key={candidate.id}>
            <header>
              <strong>{candidate.kind}</strong>
              <small>
                {Math.round(candidate.confidence * 100)}% ·{' '}
                {candidate.status[0].toUpperCase() + candidate.status.slice(1)}
              </small>
            </header>
            <input
              aria-label={'Assumption ' + (index + 1)}
              value={candidate.label}
              maxLength={100}
              disabled={readOnly || candidate.status !== 'suggested'}
              onChange={(event) =>
                setCandidates(
                  candidates.map((item) =>
                    item.id === candidate.id ? { ...item, label: event.target.value } : item,
                  ),
                )
              }
            />
            <small>{candidate.provenance}</small>
            {candidate.points && <small> · {candidate.points.length} geometry points</small>}
            {!readOnly && (
              <div className="row">
                <button
                  disabled={!candidate.label.trim() || candidate.status !== 'suggested'}
                  onClick={() => confirm(candidate)}
                >
                  <Check />
                  Confirm assumption
                </button>
                <button
                  disabled={candidate.status !== 'suggested'}
                  onClick={() =>
                    save(
                      candidates.map((item) =>
                        item.id === candidate.id ? { ...item, status: 'dismissed' } : item,
                      ),
                    )
                  }
                >
                  <X />
                  Dismiss
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      {!candidates.length && <p>No identification evidence yet. Use local text reading or manual tracing.</p>}
      {!readOnly && candidates.some((candidate) => candidate.status === 'suggested') && (
        <button
          className="wide"
          onClick={() => save(candidates.map((candidate) => ({ ...candidate, label: candidate.label.trim() })))}
        >
          Save edited labels
        </button>
      )}
    </Modal>
  )
}
