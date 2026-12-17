import { useEffect, useMemo, useState } from 'react'
import type { CatalogPackage } from '../shared/catalog.ts'
import type { Project } from '../shared/design.ts'
import type { Engineering, SelectionContent, SnapshotEnvelope } from '../shared/engineering.ts'
import {
  applyEquipmentCandidate, candidateDigest, equipmentCandidateSchema, evaluateGroup,
  panelOptions, previewEquipment, resolveModelFacts, settingChoices, shortlistModels,
  type EquipmentCandidate, type EquipmentGroup, type EquipmentIntent,
} from '../shared/equipment.ts'
import { catalogRequest } from './catalogApi.ts'

type Props = {
  project: Project
  rev: number
  actor: string
  readOnly: boolean
  advanced: boolean
  close: () => void
  accept: (next: Project, intent: EquipmentIntent) => Promise<boolean>
}

type Summary = { kind: 'catalog' | 'rules'; id: string; revision: number }
const useKinds: Record<string, string[]> = { NAC: ['HS', 'V'], SLC: ['S', 'H', 'F'] }
const groupLabels: Record<string, string> = { NAC: 'Horn-strobe model', SLC: 'SLC device model' }
const settingLabel = (key: string) => key[0].toUpperCase() + key.slice(1) + ' setting'
const factLabels: Record<string, string> = {
  standby: 'Standby', alarm: 'Alarm', hours: 'Standby time', minutes: 'Alarm time',
  factor: 'Adjustment factor', battery: 'Battery', aux: 'Auxiliary', other: 'Other',
  supplyLimit: 'Supply limit', auxLimit: 'Auxiliary limit',
}
const factLabel = (path: string) =>
  factLabels[path] ??
  path.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase())

export function Equipment({ project, rev, actor, readOnly, advanced, close, accept }: Props) {
  const [packages, setPackages] = useState<CatalogPackage[]>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [manufacturer, setManufacturer] = useState('')
  const [panelId, setPanelId] = useState('')
  const [search, setSearch] = useState('')
  const [choices, setChoices] = useState<Record<string, string>>({}) // intendedUse -> modelId
  const [groupSettings, setGroupSettings] = useState<Record<string, Record<string, string>>>({})
  const [deselected, setDeselected] = useState<Record<string, Record<string, true>>>({})

  useEffect(() => {
    void (async () => {
      try {
        const summaries = await catalogRequest<Summary[]>('/packages')
        setPackages(await Promise.all(summaries.filter((item) => item.kind === 'catalog')
          .map((item) => catalogRequest<CatalogPackage>(`/packages/catalog/${item.id}/${item.revision}`))))
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Installed catalog packages are unavailable')
      }
    })()
  }, [])

  const panels = useMemo(() => panelOptions(packages ?? []), [packages])
  const manufacturers = [...new Set(panels.map((entry) => entry.model.manufacturer))].sort()
  const panelEntry = panels.find((entry) => entry.model.id === panelId)
  const panelFacts = useMemo(
    () => (panelEntry ? resolveModelFacts(panelEntry.model, {}, 'worksheet') : []),
    [panelEntry],
  )
  const savedSelections: SnapshotEnvelope<SelectionContent>[] =
    (project.engineering as Engineering | undefined)?.selections ?? []
  const savedTargets = new Set(savedSelections
    .filter((envelope) => envelope.content.target.kind === 'device')
    .map((envelope) => envelope.content.target.id))
  const savedPanel = savedSelections.find((envelope) => envelope.content.target.kind === 'worksheet')
    ?.content.model
  const hasEvidence = savedSelections.length > 0
  // Devices placed after saved equipment evidence exists are never silently
  // included in a staged group; they need an explicit Add to group action.
  const [added, setAdded] = useState<Record<string, Record<string, true>>>({})
  const panelChanged = !!(panelEntry && savedPanel &&
    (savedPanel.id !== panelEntry.model.id || savedPanel.revision !== panelEntry.model.revision))

  function chooseModel(intendedUse: string, modelId: string) {
    setChoices((current) => ({ ...current, [intendedUse]: modelId }))
    if (panelEntry && modelId) {
      const entry = shortlistModels(panelEntry.package, panelEntry.model, intendedUse)
        .find((candidateEntry) => candidateEntry.model.id === modelId)
      if (entry) {
        const documented = settingChoices(panelEntry.package, panelEntry.model, entry.model, intendedUse)
        setGroupSettings((current) => ({
          ...current,
          [intendedUse]: Object.fromEntries(Object.entries(documented).map(([key, values]) => [key, values[0]])),
        }))
      }
    }
  }

  const candidate: EquipmentCandidate | undefined = useMemo(() => {
    if (!panelEntry) return undefined
    const groups: EquipmentGroup[] = []
    for (const [intendedUse, modelId] of Object.entries(choices)) {
      if (!modelId) continue
      const entry = shortlistModels(panelEntry.package, panelEntry.model, intendedUse)
        .find((candidateEntry) => candidateEntry.model.id === modelId)
      if (!entry) continue
      const settings = groupSettings[intendedUse] ?? {}
      const documented = settingChoices(panelEntry.package, panelEntry.model, entry.model, intendedUse)
      if (Object.keys(documented).some((key) => !settings[key])) return undefined
      const ids = project.floors.flatMap((floor) => floor.devices)
        .filter((device) => useKinds[intendedUse]?.includes(device.kind))
        .filter((device) => !hasEvidence || savedTargets.has(device.id) || added[intendedUse]?.[device.id])
        .map((device) => device.id)
        .filter((id) => !deselected[intendedUse]?.[id])
      if (!ids.length) return undefined
      groups.push({
        id: `${intendedUse}:${modelId}`, package: {
          packageId: panelEntry.package.id, revision: panelEntry.package.revision,
          digest: panelEntry.package.digest,
        },
        modelId, modelRevision: entry.model.revision, intendedUse, settings,
        modules: [], endOfLineConditions: [], deviceIds: ids,
      })
    }
    const built = {
      baseRevision: rev,
      panel: {
        package: {
          packageId: panelEntry.package.id, revision: panelEntry.package.revision,
          digest: panelEntry.package.digest,
        },
        modelId: panelEntry.model.id, modelRevision: panelEntry.model.revision,
      },
      groups,
    }
    return equipmentCandidateSchema.safeParse(built).success ? built : undefined
  }, [panelEntry, choices, groupSettings, deselected, added, project, rev])

  const [preview, setPreview] = useState<{
    next?: Project
    estimates?: ReturnType<typeof previewEquipment>
    failures: string[]
  }>()
  useEffect(() => {
    setPreview(undefined)
    if (!candidate || !panelEntry) return
    void (async () => {
      const failures: string[] = []
      for (const group of candidate.groups) {
        const evaluation = evaluateGroup(panelEntry.package, panelEntry.model, group)
        if (evaluation.state !== 'compatible') failures.push(`${group.id}: ${evaluation.state}`)
      }
      if (failures.length) {
        setPreview({ failures })
        return
      }
      try {
        const applied = await applyEquipmentCandidate({
          project, candidate, packages: [panelEntry.package], actor,
        })
        setPreview({ next: applied.project, estimates: previewEquipment(applied.project), failures })
      } catch (cause) {
        setPreview(undefined)
        setError(cause instanceof Error ? cause.message : 'Preview failed')
      }
    })()
  }, [candidate])

  async function apply() {
    if (!candidate || !preview?.next || preview.failures.length || readOnly) return
    const unassigned = Object.entries(choices)
      .filter(([, modelId]) => modelId)
      .flatMap(([intendedUse]) =>
        project.floors.flatMap((floor) => floor.devices)
          .filter((device) => useKinds[intendedUse]?.includes(device.kind))
          .filter((device) => hasEvidence && !savedTargets.has(device.id) && !added[intendedUse]?.[device.id])
          .map((device) => device.label))
    if (unassigned.length && !window.confirm(
      `${unassigned.join(', ')} ${unassigned.length === 1 ? 'is' : 'are'} not assigned to a group and will keep ` +
      `${unassigned.length === 1 ? 'its' : 'their'} current values. Apply equipment anyway?`,
    )) return
    setBusy(true)
    setError('')
    try {
      const intent: EquipmentIntent = {
        baseRevision: rev, candidateDigest: await candidateDigest(candidate), candidate,
      }
      await accept(preview.next, intent)
      close()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Equipment save failed. The equipment preview is still available.')
    } finally {
      setBusy(false)
    }
  }

  const number = (value: number | null | undefined, unit: string) =>
    value === null || value === undefined
      ? 'Unavailable'
      : `${value.toLocaleString('en-US', { maximumFractionDigits: 12 })} ${unit}`

  // Provenance per preview value: Catalog when every contributing field comes
  // from the staged candidate, Manual when none do, Mixed otherwise, and
  // Unavailable whenever the engine cannot compute the value.
  const provenanceFor = (
    worksheetPaths: string[],
    devicePaths: string[],
    value: number | null | undefined,
  ): 'Catalog' | 'Manual' | 'Mixed' | 'Unavailable' => {
    if (value === null || value === undefined) return 'Unavailable'
    if (!panelEntry || !candidate) return 'Manual'
    const catalogWorksheet = new Set(panelFacts.map((mapping) => mapping.path))
    const grouped = new Set(candidate.groups.flatMap((group) => group.deviceIds))
    const sources = new Set<string>()
    for (const path of worksheetPaths) {
      if (catalogWorksheet.has(path)) sources.add('catalog')
      else if ((project.worksheet as Record<string, unknown> | undefined)?.[path] !== undefined) {
        sources.add('manual')
      }
    }
    for (const floor of project.floors) {
      for (const device of floor.devices) {
        const load = device.load as Record<string, unknown> | undefined
        for (const path of devicePaths) {
          if (grouped.has(device.id)) sources.add('catalog')
          else if (load?.[path] !== undefined) sources.add('manual')
        }
      }
    }
    if (!sources.size) return 'Unavailable'
    return sources.size > 1 ? 'Mixed' : sources.has('catalog') ? 'Catalog' : 'Manual'
  }

  const searchMatches = (text: string) => !search.trim() ||
    text.toLowerCase().includes(search.trim().toLowerCase())

  return (
    <section className="equipment" aria-label="Equipment selection">
      {error && <p className="notice" role="alert">{error}</p>}
      {panelChanged && (
        <p className="alert" role="alert">
          Panel changed — dependent group evidence requires review
        </p>
      )}
      {savedSelections.length > 0 && (
        <details>
          <summary>Saved equipment evidence ({savedSelections.length})</summary>
          <ul>
            {savedSelections.map((envelope) => {
              const target = envelope.content.target
              const label = target.kind === 'worksheet'
                ? 'Panel worksheet'
                : project.floors.flatMap((floor) => floor.devices)
                    .find((device) => device.id === target.id)?.label ?? 'Removed device'
              return (
                <li key={envelope.content.selectionId}>
                  {label} · {envelope.content.model.manufacturer}{' '}
                  {envelope.content.model.model} rev {envelope.content.model.revision}
                </li>
              )
            })}
          </ul>
        </details>
      )}
      <label>
        Panel manufacturer
        <select
          value={manufacturer}
          onChange={(event) => {
            setManufacturer(event.target.value)
            setPanelId('')
            setChoices({})
          }}
        >
          <option value="">Choose…</option>
          {manufacturers.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>
      <label>
        Panel model
        <select value={panelId} onChange={(event) => {
          setPanelId(event.target.value)
          setChoices({})
          setDeselected({})
          setAdded({})
        }}>
          <option value="">Choose…</option>
          {panels
            .filter((entry) => entry.model.manufacturer === manufacturer)
            .map((entry) => (
              <option key={entry.model.id} value={entry.model.id}>
                {entry.model.model} · revision {entry.model.revision}
              </option>
            ))}
        </select>
      </label>
      {panelEntry && (
        <div aria-label="Panel documented values">
          {panelFacts.map(({ fact, path }) => (
            <span key={path} className="tag">{factLabel(path)}: {fact.value} {fact.unit}</span>
          ))}
        </div>
      )}
      {panelEntry && (
        <>
          <input
            aria-label="Search catalog"
            placeholder="Search suggestions"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {search.trim() && (
            <button type="button" onClick={() => setSearch('')}>Clear search</button>
          )}
          {(['NAC', 'SLC'] as const).map((intendedUse) => {
            const shortlist = shortlistModels(panelEntry.package, panelEntry.model, intendedUse)
            if (!shortlist.length) return null
            const visible = shortlist.filter((entry) =>
              searchMatches(`${entry.model.manufacturer} ${entry.model.model} ${entry.model.deviceClass}`))
            const modelId = choices[intendedUse] ?? ''
            const entry = shortlist.find((candidateEntry) => candidateEntry.model.id === modelId)
            const documented = entry
              ? settingChoices(panelEntry.package, panelEntry.model, entry.model, intendedUse)
              : {}
            const devices = project.floors.flatMap((floor) =>
              floor.devices
                .filter((device) => useKinds[intendedUse].includes(device.kind))
                .map((device) => ({ device, floor: floor.name })))
            // A device is in the staged group only when the candidate builder will
            // include it: saved targets (or everything before first evidence) plus
            // explicitly added new devices, minus checkbox deselections.
            const included = (id: string) =>
              (!hasEvidence || savedTargets.has(id) || !!added[intendedUse]?.[id]) &&
              !deselected[intendedUse]?.[id]
            const selectedCount = devices.filter(({ device }) => included(device.id)).length
            const evaluation = entry && candidate?.groups.find((group) => group.intendedUse === intendedUse)
              ? evaluateGroup(
                  panelEntry.package, panelEntry.model,
                  candidate.groups.find((group) => group.intendedUse === intendedUse)!,
                )
              : undefined
            return (
              <fieldset key={intendedUse}>
                <legend>{intendedUse} devices</legend>
                <label>
                  {groupLabels[intendedUse]}
                  <select
                    value={modelId}
                    onChange={(event) => chooseModel(intendedUse, event.target.value)}
                  >
                    <option value="">Choose…</option>
                    {visible.map((candidateEntry) => (
                      <option key={candidateEntry.model.id} value={candidateEntry.model.id}>
                        {candidateEntry.model.manufacturer} {candidateEntry.model.model} · revision{' '}
                        {candidateEntry.model.revision} · {candidateEntry.model.deviceClass} ·{' '}
                        {candidateEntry.assertions.length} documented assertion(s)
                      </option>
                    ))}
                  </select>
                </label>
                {search.trim() && !visible.length && (
                  <p>No installed catalog option matches</p>
                )}
                {entry && Object.entries(documented).map(([key, values]) => (
                  <label key={key}>
                    {settingLabel(key)}
                    <select
                      value={groupSettings[intendedUse]?.[key] ?? values[0]}
                      onChange={(event) => setGroupSettings((current) => ({
                        ...current,
                        [intendedUse]: { ...current[intendedUse], [key]: event.target.value },
                      }))}
                    >
                      {values.map((value) => <option key={value} value={value}>{value}</option>)}
                    </select>
                  </label>
                ))}
                {entry && (
                  <div aria-label={`${intendedUse} device assignment`}>
                    <p>{selectedCount} selected</p>
                    {devices.map(({ device, floor }) => (
                      <label key={device.id}>
                        <input
                          type="checkbox"
                          checked={included(device.id)}
                          onChange={(event) => {
                            if (event.target.checked) {
                              setDeselected((current) => {
                                const next = { ...current[intendedUse] }
                                delete next[device.id]
                                return { ...current, [intendedUse]: next }
                              })
                              if (hasEvidence && !savedTargets.has(device.id)) {
                                setAdded((current) => ({
                                  ...current,
                                  [intendedUse]: { ...current[intendedUse], [device.id]: true },
                                }))
                              }
                            } else {
                              setDeselected((current) => ({
                                ...current,
                                [intendedUse]: { ...current[intendedUse], [device.id]: true },
                              }))
                            }
                          }}
                        />
                        {device.label} · {floor} · …{device.id.slice(-6)}
                      </label>
                    ))}
                  </div>
                )}
                {entry && hasEvidence && (() => {
                  const unassigned = devices.filter(({ device }) =>
                    !savedTargets.has(device.id) && !added[intendedUse]?.[device.id])
                  return unassigned.length > 0 && (
                    <div className="alert" role="alert" aria-label={`${intendedUse} unassigned devices`}>
                      <p>New unassigned devices</p>
                      {unassigned.map(({ device, floor }) => (
                        <p key={device.id}>
                          {device.label} · {floor} · …{device.id.slice(-6)}{' '}
                          <button
                            type="button"
                            disabled={readOnly}
                            onClick={() => setAdded((current) => ({
                              ...current,
                              [intendedUse]: { ...current[intendedUse], [device.id]: true },
                            }))}
                          >
                            Add to group
                          </button>
                        </p>
                      ))}
                    </div>
                  )
                })()}
                {evaluation && evaluation.state !== 'compatible' && (
                  <p className="alert" role="alert">
                    {groupLabels[intendedUse]}: {evaluation.state} — required documented evidence is not
                    satisfied for the exact settings, count and topology.
                  </p>
                )}
                {advanced && entry && candidate && (
                  <table>
                    <tbody>
                      {resolveModelFacts(entry.model, groupSettings[intendedUse] ?? {}, 'device')
                        .map(({ fact, path }) => (
                          <tr key={path}>
                            <td>{path}</td>
                            <td>{fact.value} {fact.unit}</td>
                            <td>{fact.id} · {fact.source?.documentId}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                )}
              </fieldset>
            )
          })}
        </>
      )}
      {preview?.estimates && (
        <div aria-label="Estimated power">
          <h3>Estimated power</h3>
          {panelChanged && <p className="tag">Stale — panel change under review</p>}
          <p>
            Required {number(preview.estimates.required, 'Ah')} ·{' '}
            {provenanceFor(['standby', 'alarm', 'hours', 'minutes', 'factor', 'battery'],
              ['standby', 'alarm'], preview.estimates.required)}
          </p>
          <p>
            Remaining {number(preview.estimates.batteryRemaining, 'Ah')} ·{' '}
            {provenanceFor(['standby', 'alarm', 'hours', 'minutes', 'factor', 'battery'],
              ['standby', 'alarm'], preview.estimates.batteryRemaining)}
          </p>
          <p>
            Supply remaining {number(preview.estimates.supply.remaining, 'mA')} ·{' '}
            {provenanceFor(['supplyLimit', 'other', 'aux'], ['other', 'nacMa', 'slcMa', 'aux'],
              preview.estimates.supply.remaining)}
          </p>
          <p>
            Auxiliary remaining {number(preview.estimates.aux.remaining, 'mA')} ·{' '}
            {provenanceFor(['auxLimit', 'aux'], ['aux'], preview.estimates.aux.remaining)}
          </p>
          {advanced && preview.estimates.issues.length > 0 && (
            <ul>
              {preview.estimates.issues.map((issue, index) => (
                <li key={index}>{issue.label}: {issue.problem}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {preview && preview.failures.length > 0 && (
        <ul aria-label="Group failures">
          {preview.failures.map((failure) => <li key={failure} role="alert">{failure}</li>)}
        </ul>
      )}
      <div className="actions">
        <button
          className="box wide"
          disabled={busy || readOnly || !candidate || !preview?.next || preview.failures.length > 0}
          onClick={apply}
        >
          Apply equipment
        </button>
        <button type="button" disabled={busy} onClick={close}>Cancel</button>
      </div>
    </section>
  )
}
