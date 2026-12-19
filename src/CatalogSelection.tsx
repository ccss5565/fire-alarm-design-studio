import { useEffect, useState } from 'react'
import type { CatalogPackage, CompatibilityQuery, Fact } from '../shared/catalog.ts'
import { contentDigest } from '../shared/canonical.ts'
import type { Project } from '../shared/design.ts'
import { settingsContext } from '../shared/engineering.ts'
import type {
  Engineering,
  RunContext,
  SelectionContent,
  SnapshotEnvelope,
} from '../shared/engineering.ts'
import type { RulePackage } from '../shared/rules.ts'
import { isCircuit } from '../shared/geometry.ts'
import { catalogRequest } from './catalogApi.ts'
import {
  applyCatalogGroup,
  buildSelectionSnapshot,
  calibrationReference,
  createCalculationRun,
  projectRuleInputs,
} from './engineeringActions.ts'

type Summary = { kind: 'catalog' | 'rules'; id: string; revision: number }
type Props = {
  project: Project
  target: SelectionContent['target']
  actor: string
  close: () => void
  applied: (project: Project) => void
}

const paths: Record<string, string> = {
  nacCurrent: 'nacMa', slcCurrent: 'slcMa', standbyCurrent: 'standby', alarmCurrent: 'alarm',
  auxiliaryCurrent: 'aux', otherCurrent: 'other',
}
const settingNames = {
  candela: 'Candela setting', tone: 'Horn signal setting', waveform: 'Waveform setting',
  mode: 'Operating mode setting', sync: 'Synchronization setting', voltage: 'Voltage setting',
}
type SettingName = keyof typeof settingNames
const initialSettings: Record<SettingName, string> = {
  candela: '', tone: '', waveform: '', mode: '', sync: '', voltage: '',
}

export function CatalogSelection({ project, target, actor, close, applied }: Props) {
  const [summaries, setSummaries] = useState<Summary[]>([])
  const [rules, setRules] = useState<RulePackage[]>([])
  const [published, setPublished] = useState<CatalogPackage>()
  const [packageKey, setPackageKey] = useState('')
  const [modelId, setModelId] = useState('')
  const [panelId, setPanelId] = useState('')
  const [intendedUse, setIntendedUse] = useState('')
  const [settings, setSettings] = useState(initialSettings)
  const [count, setCount] = useState('')
  const [selection, setSelection] = useState<SnapshotEnvelope<SelectionContent>>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const model = published?.models.find((candidate) => candidate.id === modelId)
  const panels = published?.models.filter((candidate) => candidate.deviceClass === 'panel' && candidate.id !== modelId) ?? []
  const checkedFacts = model?.facts.filter((fact) =>
    ['source-checked', 'engineering-reviewed'].includes(fact.verification) && paths[fact.fieldPath]) ?? []
  const conflict = !!model && (model.verification === 'conflicting' ||
    model.facts.some((fact) => fact.verification === 'conflicting'))

  useEffect(() => {
    void (async () => {
      try {
        const packages = await catalogRequest<Summary[]>('/packages')
        setSummaries(packages)
        setRules(await Promise.all(packages.filter((item) => item.kind === 'rules').map((item) =>
          catalogRequest<RulePackage>(`/packages/rules/${item.id}/${item.revision}`))))
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Catalog packages are unavailable')
      }
    })()
  }, [])

  function resetPreview() {
    setSelection(undefined)
    setError('')
  }

  async function choosePackage(key: string) {
    setPackageKey(key)
    setPublished(undefined)
    setModelId('')
    setPanelId('')
    resetPreview()
    if (!key) return
    setBusy(true)
    try {
      const [, id, revision] = key.split(':')
      setPublished(await catalogRequest<CatalogPackage>(`/packages/catalog/${id}/${revision}`))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Exact catalog package is unavailable')
    } finally {
      setBusy(false)
    }
  }

  async function preview() {
    if (!published || !model || !intendedUse || !count ||
        Object.values(settings).some((value) => !value.trim())) {
      setError('Choose the exact model, intended use, device count, and every operating setting.')
      return
    }
    setBusy(true)
    resetPreview()
    try {
      let pairing: CompatibilityQuery | undefined
      const panel = panels.find((candidate) => candidate.id === panelId)
      if (panel) {
        const currentFact = checkedFacts.find((fact) => fact.fieldPath === 'nacCurrent')
        pairing = {
          circuitType: intendedUse,
          settings: { ...settings },
          participants: [
            { role: 'panel', manufacturer: panel.manufacturer, model: panel.model, modelRevision: panel.revision },
            { role: 'appliance', manufacturer: model.manufacturer, model: model.model, modelRevision: model.revision },
          ],
          modules: [], endOfLineConditions: [], count: Number(count),
          current: currentFact?.value && currentFact.unit
            ? { value: currentFact.value, unit: currentFact.unit }
            : null,
        }
      }
      const built = await buildSelectionSnapshot({
        project, package: published, modelId, compatibilityIds: [], pairing, target, actor,
      })
      setSelection(built)
      if (conflict) setError('Blocked by conflict')
    } catch (cause) {
      setError(conflict ? 'Blocked by conflict' : cause instanceof Error ? cause.message : 'Selection failed')
    } finally {
      setBusy(false)
    }
  }

  async function applySelection() {
    if (!selection || conflict) return
    setBusy(true)
    setError('')
    try {
      const mappings = checkedFacts.map((fact) => ({
        path: paths[fact.fieldPath], factId: fact.id, value: fact.value!, unit: fact.unit!,
      }))
      let next = await applyCatalogGroup({ project, selection, mappings, actor })
      if (rules.length) {
        const definitions = rules.flatMap((item) => item.definitions)
        const { inputs, units } = projectRuleInputs(next, definitions)
        const engineering = next.engineering as Engineering
        const appliedSelection = engineering.selections.at(-1)!
        const sourceFacts = selection.content.model.facts.filter((fact) =>
          ['source-checked', 'engineering-reviewed'].includes(fact.verification))
        const context: RunContext = {
          catalogPackages: [selection.content.package],
          rulePackages: rules.map((item) => ({ packageId: item.id, revision: item.revision, digest: item.digest })),
          selections: engineering.selections.map((item) => ({
            selectionId: item.content.selectionId, digest: item.digest,
          })),
          models: [{ id: selection.content.model.id, revision: selection.content.model.revision }],
          facts: sourceFacts.map((fact) => ({ id: fact.id, revision: fact.revision })),
          sources: [...new Set(sourceFacts.map((fact) => fact.source!.digest))],
          assertions: selection.content.compatibility.map((assertion) => ({
            id: assertion.id, revision: assertion.revision,
          })),
          ...(await settingsContext(engineering.selections.map((item) => item.content))),
          selectionBasis: 'referenced-selections',
          assignments: await Promise.all(next.floors.flatMap((floor) => floor.devices)
            .filter((device) => device.load?.nac || device.load?.slc)
            .map(async (device) => ({ id: device.id, digest: await contentDigest(device) }))),
          routes: await Promise.all(next.floors.flatMap((floor) => floor.routes).filter(isCircuit)
            .map(async (route) => ({ id: route.id, digest: await contentDigest(route) }))),
          calibration: await Promise.all(next.floors.filter((floor) => floor.scale || floor.details?.length)
            .map(async (floor) => ({ id: floor.id, digest: await calibrationReference(floor) }))),
          codeProfile: engineering.codeProfile ?? null,
          operationVersions: [...new Set(definitions.map((definition) =>
            `${definition.operation}@${definition.operationVersion}`))],
        }
        const run = await createCalculationRun({
          project: next, actor, context, inputs, units, ruleDefinitions: definitions, sourceFacts,
          manualOverrides: appliedSelection.content.appliedFields.flatMap((field) => {
            if (field.previousValue === null) return []
            const fact = sourceFacts.find((candidate) => candidate.id === field.factId)
            return [{
              path: field.path,
              value: { value: field.previousValue, unit: fact?.unit ?? null, verification: 'unverified' as const },
              reason: 'Previous manual worksheet value retained before explicit catalog application',
            }]
          }),
          assumptions: ['Synthetic and manually entered project inputs remain subject to professional review'],
        })
        next = {
          ...next,
          engineering: {
            ...engineering,
            rulePackages: context.rulePackages,
            calculationRuns: [...engineering.calculationRuns, run],
          },
        }
      }
      applied(next)
      close()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Catalog application failed')
    } finally {
      setBusy(false)
    }
  }

  const pinpoint = (fact: Fact) => Object.entries(fact.locator ?? {})
    .filter((entry): entry is [string, string | number] => entry[1] !== null)
    .map(([key, value]) => `${key}=${value}`).join(';')
  const originalState = selection?.content.sources.some((source) => source.attachmentId !== null)
    ? 'Original document cached' : 'Original document unavailable'

  return (
    <section className="catalogSelection" aria-label="Catalog selection">
      <header>
        <strong>From catalog</strong>
        <button type="button" onClick={close}>Cancel</button>
      </header>
      <div className="calcFields">
        <label>
          Catalog package
          <select value={packageKey} disabled={busy} onChange={(event) => void choosePackage(event.target.value)}>
            <option value="">Choose an exact package</option>
            {summaries.filter((item) => item.kind === 'catalog').map((item) => (
              <option key={`${item.id}:${item.revision}`} value={`catalog:${item.id}:${item.revision}`}>
                {item.id} · revision {item.revision}
              </option>
            ))}
          </select>
        </label>
        <label>
          Exact catalog model
          <select value={modelId} disabled={!published || busy} onChange={(event) => {
            setModelId(event.target.value); setPanelId(''); resetPreview()
          }}>
            <option value="">Choose a model</option>
            {published?.models.map((item) => <option key={item.id} value={item.id}>{item.model} · revision {item.revision}</option>)}
          </select>
        </label>
        <label>
          Intended use
          <select value={intendedUse} onChange={(event) => { setIntendedUse(event.target.value); resetPreview() }}>
            <option value="">Choose intended use</option>
            <option value="NAC">NAC</option>
            <option value="SLC">SLC</option>
          </select>
        </label>
        <label>
          Panel model
          <select value={panelId} disabled={!model} onChange={(event) => { setPanelId(event.target.value); resetPreview() }}>
            <option value="">No panel pairing</option>
            {panels.map((item) => <option key={item.id} value={item.id}>{item.model} · revision {item.revision}</option>)}
          </select>
        </label>
        {(Object.keys(settingNames) as SettingName[]).map((key) => (
          <label key={key}>
            {settingNames[key]}
            <input value={settings[key]} onChange={(event) => {
              setSettings({ ...settings, [key]: event.target.value }); resetPreview()
            }} />
          </label>
        ))}
        <label>
          Installed device count
          <input type="number" min="0" step="1" value={count} onChange={(event) => {
            setCount(event.target.value); resetPreview()
          }} />
        </label>
      </div>
      <button type="button" className="box" disabled={busy} onClick={() => void preview()}>Preview exact values</button>
      {error && <p role="alert" className={conflict ? 'negative' : ''}>{error}</p>}
      {selection && (
        <div className="catalogPreview">
          <h4>{selection.content.model.model} · revision {selection.content.model.revision}</h4>
          <p>
            {selection.content.compatibility.length ? 'Compatible · G3' : 'Compatibility not evaluated'}
            {' · '}{originalState}
          </p>
          <p><b>Settings:</b> {Object.entries(settings).map(([key, value]) => `${key}=${value}`).join(' · ')}</p>
          <p><b>Fields that will change:</b> {checkedFacts.map((fact) => paths[fact.fieldPath]).join(', ') || 'None'}</p>
          {selection.content.model.facts.map((fact) => {
            const source = selection.content.sources.find((candidate) =>
              candidate.id === fact.source?.documentId && candidate.revision === fact.source.revision)
            return (
              <div key={fact.id} className="catalogFact">
                <strong>{fact.value !== null ? `${fact.value} ${fact.unit}` : 'Value unavailable'}</strong>
                <span>{fact.fieldPath} · {fact.verification}</span>
                <small>{source ? `${source.documentNumber} ${source.revision}` : 'Source unavailable'} · {pinpoint(fact)}</small>
                <small>Conditions: {fact.conditions ? Object.entries(fact.conditions).map(([key, value]) => `${key}=${value}`).join(' · ') : 'Unavailable'}</small>
              </div>
            )
          })}
          <button type="button" className="primary" disabled={busy || conflict} onClick={() => void applySelection()}>
            Apply selected values
          </button>
        </div>
      )}
    </section>
  )
}
