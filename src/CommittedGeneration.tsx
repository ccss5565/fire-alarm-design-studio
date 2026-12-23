import { useEffect, useMemo, useState } from 'react'
import type { Project } from '../shared/design.ts'
import type { Engineering } from '../shared/engineering.ts'
import {
  compareGenerationPdf,
  inspectCommittedGeneration,
  type GenerationInspection,
  type GenerationRecord,
} from '../shared/generation.ts'
import { GeneratedSheet } from './GeneratedSheet.tsx'
import { Modal, download } from './ui.tsx'

async function inspect(project: Project, record: GenerationRecord, signal: AbortSignal) {
  const pins = [
    record.equipment.panel?.package,
    ...record.equipment.groups.map((group) => group.package),
  ]
  const paths = new Set(
    pins.flatMap((pin) =>
      pin
        ? ['/api/v1/catalog/packages/catalog/' + encodeURIComponent(pin.packageId) + '/' + pin.revision]
        : [],
    ),
  )
  const catalogPackages = []
  for (const path of paths) {
    const response = await fetch(path, { signal }).catch(() => null)
    if (response?.ok) catalogPackages.push(await response.json())
  }
  return inspectCommittedGeneration({
    project,
    generationId: record.generationId,
    catalogPackages,
    async readManual(id) {
      const response = await fetch('/api/v1/catalog/attachments/' + encodeURIComponent(id), {
        signal,
      }).catch(() => null)
      return response?.ok ? new Uint8Array(await response.arrayBuffer()) : null
    },
  })
}

export function useGenerationInspection(project: Project) {
  const records = (project.engineering as Engineering | undefined)?.generations
  const [checked, setChecked] = useState<{
    project: Project
    results: GenerationInspection[]
    failed?: boolean
  }>()
  useEffect(() => {
    if (!records?.length) return
    const controller = new AbortController()
    async function check() {
      const results = []
      for (const record of records ?? []) {
        if (controller.signal.aborted) return
        results.push(
          await inspect(
            project,
            record,
            AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
          ),
        )
      }
      if (!controller.signal.aborted) setChecked({ project, results })
    }
    void check().catch(() => {
      if (!controller.signal.aborted) setChecked({ project, results: [], failed: true })
    })
    return () => controller.abort()
  }, [project, records])
  if (!records?.length) return undefined
  if (checked?.project !== project) return { pending: true, blocked: true, results: [] }
  // A later design edit can invalidate the electrical results without damaging the sealed record.
  // Hide stale sheets, but keep editing and Undo available for the current project.
  const stale = checked.results.filter(
    (result) =>
      result.integrity.length > 0 &&
      result.integrity.every((finding) => finding.code === 'generation-electrical-stale'),
  )
  const results = checked.results.filter((result) => !stale.includes(result))
  return {
    pending: false,
    results,
    stale: stale.length,
    blocked: !!checked.failed || results.some((result) => result.replay === 'integrity-blocked'),
  }
}

export function CommittedGeneration({
  project,
  inspection,
}: {
  project: Project
  inspection: NonNullable<ReturnType<typeof useGenerationInspection>>
}) {
  const [open, setOpen] = useState(false)
  const [index, select] = useState(0)
  if (inspection.pending)
    return (
      <div className="accessNotice" role="status">
        Checking saved plan evidence…
      </div>
    )
  if (inspection.blocked)
    return (
      <div className="accessNotice" role="alert">
        <span>
          <strong>Generated plan is read-only. </strong>
          {inspection.results.flatMap((r) => r.integrity.map((f) => f.explanation)).join(' ') ||
            'Unable to inspect the saved evidence.'}
        </span>
        <button className="box" onClick={() => download('Plan-diagnosis.fads', JSON.stringify(project))}>
          Export for diagnosis
        </button>
      </div>
    )
  const warning = inspection.stale ? (
    <span role="status">
      Saved sheet is stale. Electrical inputs changed. Undo the change or review the updated design.
    </span>
  ) : null
  if (!inspection.results.length) return <div className="accessNotice">{warning}</div>
  const result = inspection.results[index] ?? inspection.results[0]
  return (
    <div className="accessNotice">
      {warning}
      <span>
        <strong>Saved plan · {result.record.request.sheet.identifier}</strong> ·{' '}
        {result.replay === 'fresh-validation'
          ? 'Checked against installed equipment and original manuals.'
          : 'Sealed replay · No fresh manufacturer or code validation.'}
      </span>
      {inspection.results.length > 1 && (
        <select
          aria-label="Saved generation"
          value={index}
          onChange={(event) => select(Number(event.target.value))}
        >
          {inspection.results.map(({ record }, i) => (
            <option key={record.generationId} value={i}>
              {record.request.sheet.identifier} · {record.generatedAt}
            </option>
          ))}
        </select>
      )}
      <button className="box" onClick={() => setOpen(true)}>
        View saved sheet
      </button>
      {open && (
        <Modal title="Saved generated plan" close={() => setOpen(false)}>
          <SavedSheet key={result.record.generationId} result={result} />
        </Modal>
      )}
    </div>
  )
}

function SavedSheet({ result }: { result: GenerationInspection }) {
  const { record, currentElectrical } = result
  const [comparison, setComparison] = useState('')
  const pdf = useMemo(
    () => ({
      ...record.output,
      bytes: Uint8Array.from(atob(record.output.base64), (character) => character.charCodeAt(0)),
    }),
    [record],
  )
  return (
    <>
      <p>
        {result.replay === 'fresh-validation' ? 'Installed equipment verified' : 'Sealed replay'} ·{' '}
        {currentElectrical?.calculation.state}
      </p>
      <GeneratedSheet
        result={{ scene: record.scene, findings: record.findings }}
        pdf={pdf}
        comparison={
          record.comparison ? <pre>{JSON.stringify(record.comparison, null, 2)}</pre> : undefined
        }
      />
      <details>
        <summary>Recalculated electrical results</summary>
        <pre>{JSON.stringify(currentElectrical, null, 2)}</pre>
      </details>
      <button
        className="box"
        onClick={async () => {
          setComparison('Comparing…')
          try {
            const check = await compareGenerationPdf(record)
            setComparison(
              [
                check.sceneMatches ? 'Scene matches' : 'Scene changed',
                check.bytesMatch ? 'PDF bytes match' : 'PDF bytes differ',
                'pdf-lib ' + check.pdfLibVersion + (check.libraryChanged ? ' (version changed)' : ''),
              ].join(' · '),
            )
          } catch {
            setComparison('Comparison failed. The saved PDF is unchanged.')
          }
        }}
      >
        Compare regenerated PDF
      </button>
      <p role="status">{comparison}</p>
    </>
  )
}
