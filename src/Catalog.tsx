import { useEffect, useState } from 'react'
import { FileCheck2, FileJson, ShieldCheck, TriangleAlert } from 'lucide-react'
import { contentDigest } from '../shared/canonical.ts'
import type {
  CatalogDraftContent,
  CatalogPackage,
  ReviewAttestation,
  SourceDocument,
} from '../shared/catalog.ts'
import type { Coverage } from '../shared/coverage.ts'
import type { RuleDefinition, RuleDraftContent, RulePackage } from '../shared/rules.ts'
import type { Account } from './Accounts.tsx'
import { Modal } from './ui.tsx'
import { CatalogApiError, catalogRequest } from './catalogApi.ts'
import './catalog.css'

const jsonHeaders = { 'content-type': 'application/json' }
const activeDraftKey = 'studio-catalog-active-draft'

type Capability = {
  packageId: string
  packageRevision: number
  packageDigest: string
  modelId: string
  modelRevision: number
  manufacturer: string
  model: string
  deviceClass: string
  gate: number
  verification: string
}
type CoverageAggregate = Coverage & { capabilities: Capability[] }
type PackageSummary = {
  kind: 'catalog' | 'rules'
  id: string
  revision: number
  digest: string
  createdAt: string
  createdBy: string
  rollbackOf: number | null
}
type PublishedPackage = CatalogPackage | RulePackage
type DraftBase = {
  id: string
  packageId: string
  baseRevision: number
  revision: number
  updatedAt: string
  updatedBy: string
  reason: string
}
type PackageDraft = DraftBase & (
  | { kind: 'catalog'; content: CatalogDraftContent }
  | { kind: 'rules'; content: RuleDraftContent }
)
type History = { comparisons: ReviewAttestation[]; reviews: ReviewAttestation[] }
type DraftFact = CatalogDraftContent['models'][number]['facts'][number]

function emptySourceContent(packageId: string): CatalogDraftContent {
  const document: SourceDocument = {
    id: 'synthetic-doc', packageId, publisher: 'Synthetic Publisher', title: 'Synthetic Ratings',
    documentNumber: 'DOC-1', revision: 'A', publishedAt: null, effectiveAt: null, ecn: null,
    landingUrl: 'https://example.invalid/source', downloadUrl: null, region: 'Test',
    applicability: ['Synthetic Panel A'], originalSha256: null, mediaType: null, byteCount: null,
    attachmentId: null, retrievedAt: new Date().toISOString(), retrievalMethod: 'manual-upload',
    lawfulCacheBasis: 'Synthetic test document created for this run', currentnessCheckedAt: null,
    currentness: 'unknown', verification: 'unverified', reviewer: null, reviewReference: null,
  }
  const fact: DraftFact = {
    id: 'synthetic-current', revision: 1, subjectId: 'synthetic-panel', fieldPath: 'alarmCurrent',
    value: '0.500', unit: 'A', conditions: { waveform: 'filtered-dc', candela: '15' },
    source: { documentId: document.id, revision: document.revision, digest: 'a'.repeat(64) },
    locator: {
      pageLabel: '2', pdfPageIndex: 2, section: null, table: 'Electrical ratings', figure: null,
      row: 'Panel A', column: 'Alarm', note: null,
    },
    excerpt: null, applicability: [], exceptions: [], unresolvedQuestions: [],
    extraction: 'manual-transcription', verification: 'unverified', verifier: null, verifiedAt: null,
    reviewNote: null, supersedes: null, supersededBy: null,
  }
  return {
    sources: [document],
    models: [{
      id: 'synthetic-panel', revision: 1, manufacturer: 'Synthetic', family: 'Test Family',
      model: 'Panel A', deviceClass: 'panel', lifecycle: 'unknown', region: 'Test',
      hardwareRevisions: [], firmwareRevisions: [], manualRevisions: ['DOC-1 A'], listingFactIds: [],
      factIds: [fact.id], facts: [fact], customOrigin: null, verification: 'unverified',
    }],
    compatibility: [],
  }
}

function emptyRuleContent(packageId: string): RuleDraftContent {
  const definition: RuleDefinition = {
    id: 'studio.continuous', packageId, revision: 1, digest: 'a'.repeat(64),
    title: 'Studio continuous reserve', kind: 'studio-policy', operation: 'continuous-capacity',
    operationVersion: 1,
    inputs: {
      used: { type: 'decimal', unit: 'A', sourceRequired: false },
      limit: { type: 'decimal', unit: 'A', sourceRequired: false },
    },
    applicability: { op: 'always' }, exceptions: [], unresolvedConditions: [],
    threshold: { output: 'remaining', comparison: 'gte', value: '0' },
    explanation: 'Studio policy, not law or a manufacturer limit.', sourceLocators: [],
    professionalReview: 'none', verification: 'source-checked', jurisdiction: null,
    adoptedEdition: null, amendments: [], effectiveApplicability: null, sourceFactIds: [],
  }
  return { definitions: [definition], codeProfile: null }
}

function verificationLabel(value: string) {
  return value === 'source-checked' ? 'Source checked'
    : value === 'engineering-reviewed' ? 'Engineering reviewed'
      : value === 'conflicting' ? 'Blocked by conflict'
        : value === 'incomplete' ? 'Incomplete' : 'Unverified'
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 32768) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768))
  }
  return btoa(binary)
}

async function sha256(bytes: Uint8Array) {
  const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource)
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function packagePath(value: Pick<PublishedPackage, 'kind' | 'id' | 'revision'>) {
  return `/packages/${value.kind}/${value.id}/${value.revision}`
}

export function Catalog({ user, close }: { user: Account; close: () => void }) {
  const administrator = user.role === 'Admin'
  const [tab, setTab] = useState('coverage')
  const [coverage, setCoverage] = useState<CoverageAggregate>()
  const [packages, setPackages] = useState<PackageSummary[]>([])
  const [draft, setDraft] = useState<PackageDraft>()
  const [sourceEditor, setSourceEditor] = useState<CatalogDraftContent>(() => emptySourceContent('synthetic.catalog'))
  const [ruleEditor, setRuleEditor] = useState<RuleDraftContent>(() => emptyRuleContent('studio.electrical'))
  const [sourcePackageId, setSourcePackageId] = useState('synthetic.catalog')
  const [rulePackageId, setRulePackageId] = useState('studio.electrical')
  const [sourceReason, setSourceReason] = useState('Create synthetic source evidence')
  const [ruleReason, setRuleReason] = useState('Create named synthetic Studio policy')
  const [publicationReason, setPublicationReason] = useState('')
  const [sourceFile, setSourceFile] = useState<File>()
  const [fileMetadata, setFileMetadata] = useState<{ bytes: number; digest: string }>()
  const [sourceDirty, setSourceDirty] = useState(false)
  const [ruleDirty, setRuleDirty] = useState(false)
  const [invalidated, setInvalidated] = useState(false)
  const [comparisonNote, setComparisonNote] = useState('')
  const [published, setPublished] = useState<PublishedPackage>()
  const [selectedPackage, setSelectedPackage] = useState<PublishedPackage>()
  const [selectedKey, setSelectedKey] = useState('')
  const [history, setHistory] = useState<History>({ comparisons: [], reviews: [] })
  const [reviewNotice, setReviewNotice] = useState('')
  const [readerA, setReaderA] = useState('')
  const [readingA, setReadingA] = useState('')
  const [readerB, setReaderB] = useState('')
  const [readingB, setReadingB] = useState('')
  const [reconciliation, setReconciliation] = useState('')
  const [reviewScope, setReviewScope] = useState('')
  const [reviewDecision, setReviewDecision] = useState('reviewed')
  const [reviewNote, setReviewNote] = useState('')
  const [rollbackReason, setRollbackReason] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function act(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Catalog request failed. Preserve the draft and try again.')
    } finally {
      setBusy(false)
    }
  }

  async function refreshPackages() {
    setPackages(await catalogRequest<PackageSummary[]>('/packages'))
  }

  function showTab(next: string) {
    setTab(next)
    if (next === 'packages' || next === 'history') void act(refreshPackages)
  }

  function adoptDraft(value: PackageDraft) {
    setDraft(value)
    setPublished(undefined)
    setPublicationReason('')
    localStorage.setItem(activeDraftKey, value.id)
    if (value.kind === 'catalog') {
      setSourceEditor(value.content)
      setSourcePackageId(value.packageId)
      setSourceDirty(false)
      setTab('sources')
    } else {
      setRuleEditor(value.content)
      setRulePackageId(value.packageId)
      setRuleDirty(false)
      setTab('packages')
    }
  }

  useEffect(() => {
    void act(async () => {
      const [coverageResult, packageResult] = await Promise.all([
        catalogRequest<CoverageAggregate>('/coverage'),
        catalogRequest<PackageSummary[]>('/packages'),
      ])
      setCoverage(coverageResult)
      setPackages(packageResult)
      const id = localStorage.getItem(activeDraftKey)
      if (id && administrator) {
        try {
          adoptDraft(await catalogRequest<PackageDraft>('/drafts/' + id))
        } catch {
          localStorage.removeItem(activeDraftKey)
        }
      }
    })
  }, [])

  const document = sourceEditor.sources[0]
  const model = sourceEditor.models[0]
  const fact = model?.facts[0]
  const sourceState = fact?.verification ?? 'incomplete'
  const originalCached = document?.attachmentId !== null && document?.retrievalMethod === 'manual-upload'

  function resetSourceComparison(content: CatalogDraftContent): CatalogDraftContent {
    const currentModel = content.models[0]
    const currentFact = currentModel?.facts[0]
    if (!currentModel || !currentFact) return content
    if (['source-checked', 'engineering-reviewed'].includes(currentFact.verification)) setInvalidated(true)
    return {
      ...content,
      models: [{
        ...currentModel,
        verification: 'unverified',
        facts: [{
          ...currentFact,
          verification: 'unverified', verifier: null, verifiedAt: null, reviewNote: null,
        }],
      }],
    }
  }

  function editSource(next: CatalogDraftContent) {
    setSourceEditor(resetSourceComparison(next))
    setSourceDirty(true)
    setPublished(undefined)
  }

  function updateFact(update: Partial<DraftFact>) {
    if (!model || !fact) return
    editSource({
      ...sourceEditor,
      models: [{ ...model, facts: [{ ...fact, ...update }] }],
    })
  }

  function updateLocator(update: Partial<NonNullable<DraftFact['locator']>>) {
    if (!fact?.locator) return
    updateFact({ locator: { ...fact.locator, ...update } })
  }

  function newSourceDraft() {
    const id = 'synthetic.catalog'
    setDraft(undefined)
    setSourcePackageId(id)
    setSourceEditor(emptySourceContent(id))
    setSourceFile(undefined)
    setFileMetadata(undefined)
    setSourceDirty(false)
    setInvalidated(false)
    setComparisonNote('')
    setPublished(undefined)
    setNotice('')
    localStorage.removeItem(activeDraftKey)
  }

  async function chooseSourceFile(file: File | undefined) {
    setSourceFile(file)
    setFileMetadata(undefined)
    if (!file) return
    const bytes = new Uint8Array(await file.arrayBuffer())
    setFileMetadata({ bytes: bytes.length, digest: await sha256(bytes) })
  }

  async function attachSource() {
    if (!document || !model || !fact || !sourcePackageId.trim()) return
    let created: PackageDraft | undefined
    await act(async () => {
      created = await catalogRequest<PackageDraft>('/drafts', {
        method: 'POST', headers: jsonHeaders,
        body: JSON.stringify({
          kind: 'catalog', packageId: sourcePackageId, baseRevision: 0, reason: sourceReason,
        }),
      })
      let prepared = { ...document, packageId: sourcePackageId }
      let pdfBase64: string | undefined
      if (sourceFile) {
        const bytes = new Uint8Array(await sourceFile.arrayBuffer())
        const digest = await sha256(bytes)
        prepared = {
          ...prepared,
          originalSha256: digest,
          mediaType: 'application/pdf',
          byteCount: bytes.length,
          attachmentId: null,
          retrievalMethod: 'manual-upload',
        }
        pdfBase64 = bytesToBase64(bytes)
      } else {
        prepared = {
          ...prepared,
          originalSha256: null, mediaType: null, byteCount: null, attachmentId: null,
        }
      }
      const response = await catalogRequest<{ source: SourceDocument }>('/sources', {
        method: 'POST', headers: jsonHeaders,
        body: JSON.stringify({ source: prepared, ...(pdfBase64 ? { pdfBase64 } : {}) }),
      })
      const nextFact = {
        ...fact,
        source: fact.source ? {
          ...fact.source,
          documentId: response.source.id,
          revision: response.source.revision,
          digest: await contentDigest(response.source),
        } : null,
      }
      const next = { ...sourceEditor, sources: [response.source], models: [{ ...model, facts: [nextFact] }] }
      setSourceEditor(next)
      setDraft(created)
      setSourceDirty(true)
      localStorage.setItem(activeDraftKey, created.id)
      setNotice(sourceFile ? 'Original bytes staged. Save the draft, then confirm the source comparison.' : 'Source reference staged without cached original bytes.')
    })
  }

  async function saveSourceDraft() {
    if (!draft || draft.kind !== 'catalog' || !document || !model || !fact) return
    await act(async () => {
      const sourceWithDigest = { ...document }
      const nextFact = {
        ...fact,
        source: fact.source ? { ...fact.source, digest: await contentDigest(sourceWithDigest) } : null,
      }
      const content = { ...sourceEditor, models: [{ ...model, facts: [nextFact] }] }
      const updated = await catalogRequest<PackageDraft>('/drafts/' + draft.id, {
        method: 'PUT', headers: jsonHeaders,
        body: JSON.stringify({ revision: draft.revision, content }),
      })
      if (updated.kind !== 'catalog') throw Error('Unexpected draft response.')
      setDraft(updated)
      setSourceEditor(updated.content)
      setSourceDirty(false)
      setNotice('Draft saved. Confirm the independent source comparison before publication.')
    })
  }

  async function confirmSource() {
    if (!draft || draft.kind !== 'catalog' || !fact || sourceDirty || !comparisonNote.trim()) return
    await act(async () => {
      const updated = await catalogRequest<PackageDraft>(`/drafts/${draft.id}/verify`, {
        method: 'POST', headers: jsonHeaders,
        body: JSON.stringify({
          revision: draft.revision, factId: fact.id, verifier: user.id, note: comparisonNote,
        }),
      })
      if (updated.kind !== 'catalog') throw Error('Unexpected draft response.')
      setDraft(updated)
      setSourceEditor(updated.content)
      setInvalidated(false)
      setNotice('Source comparison recorded. Review the exact revision before publication.')
    })
  }

  async function publishCatalogDraft() {
    if (!draft || draft.kind !== 'catalog' || sourceDirty || !publicationReason.trim()) return
    await act(async () => {
      try {
        const result = await catalogRequest<CatalogPackage>(`/drafts/${draft.id}/publish`, {
          method: 'POST', headers: jsonHeaders,
          body: JSON.stringify({ revision: draft.revision, reason: publicationReason }),
        })
        setPublished(result)
        setDraft(undefined)
        localStorage.removeItem(activeDraftKey)
        await refreshPackages()
        setNotice('Synthetic package published. Existing projects remain pinned.')
      } catch (cause) {
        if (cause instanceof CatalogApiError && cause.code === 'source-unavailable') {
          throw new CatalogApiError(cause.status, cause.code, 'The required verified source bytes are unavailable. The exact draft remains recoverable.')
        }
        throw cause
      }
    })
  }

  function newRulePackage() {
    const id = 'studio.electrical'
    setDraft(undefined)
    setRulePackageId(id)
    setRuleEditor(emptyRuleContent(id))
    setRuleDirty(false)
    setPublished(undefined)
    setSelectedPackage(undefined)
    setPublicationReason('')
    localStorage.removeItem(activeDraftKey)
  }

  function editRule(update: Partial<RuleDefinition>) {
    setRuleEditor((current) => ({ ...current, definitions: [{ ...current.definitions[0], ...update }] }))
    setRuleDirty(true)
    setPublished(undefined)
  }

  async function saveRuleDraft() {
    if (!ruleEditor.definitions[0] || !rulePackageId.trim() || !ruleReason.trim()) return
    await act(async () => {
      let current: Extract<PackageDraft, { kind: 'rules' }> | undefined = draft?.kind === 'rules' ? draft : undefined
      if (!current) {
        current = await catalogRequest<Extract<PackageDraft, { kind: 'rules' }>>('/drafts', {
          method: 'POST', headers: jsonHeaders,
          body: JSON.stringify({ kind: 'rules', packageId: rulePackageId, baseRevision: 0, reason: ruleReason }),
        })
      }
      const definition = { ...ruleEditor.definitions[0], packageId: current.packageId }
      definition.digest = await contentDigest(definition)
      const content = { ...ruleEditor, definitions: [definition] }
      const updated = await catalogRequest<PackageDraft>('/drafts/' + current.id, {
        method: 'PUT', headers: jsonHeaders,
        body: JSON.stringify({ revision: current.revision, content }),
      })
      if (updated.kind !== 'rules') throw Error('Unexpected draft response.')
      setDraft(updated)
      setRuleEditor(updated.content)
      setRuleDirty(false)
      localStorage.setItem(activeDraftKey, updated.id)
      setNotice('Rule draft saved with an independent definition digest.')
    })
  }

  async function publishRuleDraft() {
    if (!draft || draft.kind !== 'rules' || ruleDirty || !publicationReason.trim()) return
    await act(async () => {
      const result = await catalogRequest<RulePackage>(`/drafts/${draft.id}/publish`, {
        method: 'POST', headers: jsonHeaders,
        body: JSON.stringify({ revision: draft.revision, reason: publicationReason }),
      })
      setPublished(result)
      setDraft(undefined)
      localStorage.removeItem(activeDraftKey)
      await refreshPackages()
      setNotice('Synthetic rule package published. No adopted-code rule is enabled.')
    })
  }

  async function importPackage(file: File | undefined) {
    if (!file) return
    await act(async () => {
      const value = JSON.parse(await file.text()) as PublishedPackage
      const result = await catalogRequest<PublishedPackage>('/packages/import', {
        method: 'POST', headers: jsonHeaders, body: JSON.stringify(value),
      })
      await refreshPackages()
      setNotice(`Imported ${result.id} revision ${result.revision}`)
    })
  }

  async function inspect(summary: PackageSummary) {
    await act(async () => {
      const result = await catalogRequest<PublishedPackage>(`/packages/${summary.kind}/${summary.id}/${summary.revision}`)
      setSelectedPackage(result)
      setPublished(undefined)
    })
  }

  async function selectReviewPackage(key: string) {
    setSelectedKey(key)
    setReviewNotice('')
    setHistory({ comparisons: [], reviews: [] })
    if (!key) {
      setSelectedPackage(undefined)
      return
    }
    await act(async () => {
      const [kind, id, revision] = key.split(':')
      const path = `/packages/${kind}/${id}/${revision}`
      const [packageResult, historyResult] = await Promise.all([
        catalogRequest<PublishedPackage>(path),
        catalogRequest<History>(path + '/attestations'),
      ])
      setSelectedPackage(packageResult)
      setHistory(historyResult)
    })
  }

  async function attest(gate: 'G3' | 'G4') {
    if (!selectedPackage) return
    await act(async () => {
      const isComparison = gate === 'G3'
      const assertion = selectedPackage.kind === 'catalog' ? selectedPackage.compatibility[0] : undefined
      await catalogRequest(packagePath(selectedPackage) + '/attestations', {
        method: 'POST', headers: jsonHeaders,
        body: JSON.stringify({
          digest: selectedPackage.digest,
          subjectDigest: selectedPackage.digest,
          reviewer: isComparison ? `${readerA} + ${readerB}` : user.id,
          scope: isComparison ? `Compatibility assertion ${assertion?.id}: independent readings reconciled` : reviewScope,
          decision: isComparison ? 'reconciled' : reviewDecision,
          note: isComparison ? `${readingA}\n${readingB}\n${reconciliation}` : reviewNote,
          gate,
        }),
      })
      setHistory(await catalogRequest<History>(packagePath(selectedPackage) + '/attestations'))
      setReviewNotice(isComparison ? 'G3 reconciliation recorded' : 'G4 review recorded')
      if (isComparison) {
        setReaderA(''); setReadingA(''); setReaderB(''); setReadingB(''); setReconciliation('')
      } else {
        setReviewScope(''); setReviewNote('')
      }
    })
  }

  async function rollbackSelected() {
    if (!selectedPackage || !rollbackReason.trim()) return
    await act(async () => {
      const result = await catalogRequest<PublishedPackage>(packagePath(selectedPackage) + '/rollback', {
        method: 'POST', headers: jsonHeaders, body: JSON.stringify({ reason: rollbackReason }),
      })
      await refreshPackages()
      setNotice(`Rollback created ${result.id} revision ${result.revision}. Existing projects remain pinned.`)
      setRollbackReason('')
    })
  }

  const latestSelectedRevision = selectedPackage
    ? Math.max(...packages.filter((item) => item.kind === selectedPackage.kind && item.id === selectedPackage.id).map((item) => item.revision))
    : 0

  return (
    <Modal title="Catalog" close={close}>
      <div className="catalog">
        <nav className="catalog-tabs" aria-label="Catalog views">
          <button aria-pressed={tab === 'coverage'} onClick={() => showTab('coverage')}>Coverage</button>
          <button aria-pressed={tab === 'sources'} onClick={() => showTab('sources')}>Sources &amp; facts</button>
          <button aria-pressed={tab === 'packages'} onClick={() => showTab('packages')}>Packages</button>
          {administrator && <button aria-pressed={tab === 'history'} onClick={() => showTab('history')}>Review history</button>}
        </nav>
        {error && <div className="error" role="alert"><TriangleAlert />{error}</div>}
        {notice && <p className="catalog-success" role="status">{notice}</p>}

        {tab === 'coverage' && (
          <section className="catalog-view">
            <div className="catalog-heading">
              <div><h2>Manufacturer coverage</h2><p>Research gaps remain visible. No candidate is enabled by a synthetic document.</p></div>
            </div>
            {!coverage ? <p>Loading coverage…</p> : (
              <>
                <h3>Initial candidates</h3>
                <div className="catalog-table">
                  {coverage.candidates.map((candidate) => (
                    <article key={candidate.id} className="catalog-row">
                      <div><strong>{candidate.manufacturer} {candidate.model}</strong><small>{candidate.family} · {candidate.deviceClass}</small></div>
                      <span className="catalog-badge">Research lead</span>
                      <span>{verificationLabel(candidate.verification)}</span>
                      <span>Gate {candidate.gate}</span>
                      <button disabled aria-label={`Select ${candidate.model}`}>Select {candidate.model}</button>
                      <p>{candidate.missingEvidence.join(' · ')}</p>
                      <small>Last checked: {candidate.lastChecked ?? 'Not checked'} · Reviewer: {candidate.reviewer ?? 'Unassigned'}</small>
                    </article>
                  ))}
                </div>
                <h3>Verified package capabilities</h3>
                {coverage.capabilities.length === 0 ? <p>No installed catalog capabilities.</p> : coverage.capabilities.map((capability) => (
                  <article className="catalog-row" key={`${capability.packageId}:${capability.packageRevision}:${capability.modelId}`}>
                    <div><strong>{capability.manufacturer} {capability.model}</strong><small>{capability.packageId} · package revision {capability.packageRevision} · model revision {capability.modelRevision}</small></div>
                    <span>{verificationLabel(capability.verification)}</span><span>Gate {capability.gate}</span>
                  </article>
                ))}
                <h3>Production coverage gaps</h3>
                <div className="catalog-grid">
                  {coverage.panelTargets.map((target) => (
                    <article key={target.id}><strong>{target.manufacturer}</strong><p>{target.families.join(' · ')}</p><small>{target.status} · {target.missingEvidence.join(' · ')}</small></article>
                  ))}
                  {coverage.deviceTargets.map((target) => (
                    <article key={target.id}><strong>{target.target}</strong><p>{target.categories.join(' · ')}</p><small>{target.status} · {target.missingEvidence.join(' · ')}</small></article>
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        {tab === 'sources' && (
          <section className="catalog-view">
            <div className="catalog-heading"><div><h2>Sources &amp; facts</h2><p>Manual transcription and source comparison remain separate from professional review.</p></div>{administrator && <button className="box" onClick={newSourceDraft}>New source draft</button>}</div>
            {!administrator ? <p className="notice">Read-only catalog access. Source drafts and review history require an administrator.</p> : (
              <>
                {published?.kind === 'catalog' && (
                  <div className="catalog-published">
                    <FileCheck2 /><h3>Published revision {published.revision}</h3><code>{published.id}</code>
                    <p>{published.models.every((item) => item.verification === 'source-checked') ? 'Source checked' : 'Published with unresolved evidence'}</p>
                    <small>Immutable digest {published.digest}</small>
                  </div>
                )}
                <div className="catalog-form">
                  <div className="catalog-fields two">
                    <label>Package ID<input disabled={busy || !!draft} value={sourcePackageId} onChange={(event) => {
                      const id = event.target.value
                      setSourcePackageId(id)
                      setSourceEditor((current) => ({ ...current, sources: current.sources.map((item) => ({ ...item, packageId: id })) }))
                    }} /></label>
                    <label>Draft reason<input disabled={busy || !!draft} value={sourceReason} onChange={(event) => setSourceReason(event.target.value)} /></label>
                  </div>
                  {document && !draft && (
                    <>
                      <div className="catalog-fields two">
                        <label>Lawful cache basis<input required disabled={busy} value={document.lawfulCacheBasis ?? ''} onChange={(event) => setSourceEditor({ ...sourceEditor, sources: [{ ...document, lawfulCacheBasis: event.target.value }] })} /></label>
                        <label>Official URL<input type="url" disabled={busy} value={document.landingUrl ?? ''} onChange={(event) => setSourceEditor({ ...sourceEditor, sources: [{ ...document, landingUrl: event.target.value }] })} /></label>
                      </div>
                      <label>Source PDF<input type="file" accept="application/pdf" disabled={busy} onChange={(event) => void act(() => chooseSourceFile(event.target.files?.[0]))} /></label>
                      {fileMetadata && <p className="catalog-hash">{fileMetadata.bytes} bytes · Browser SHA-256 <code>{fileMetadata.digest}</code></p>}
                      <button className="box" disabled={busy || !document.lawfulCacheBasis?.trim() || !sourcePackageId.trim() || !sourceReason.trim()} onClick={() => void attachSource()}>Attach source</button>
                    </>
                  )}
                  {draft?.kind === 'catalog' && document && model && fact && (
                    <>
                      <div className="catalog-evidence">
                        <span>Derived evidence available</span>
                        <span>{originalCached ? 'Original document cached' : 'Original document unavailable'}</span>
                        <span>Draft revision {draft.revision}</span>
                      </div>
                      {draft.baseRevision > 0 && <p className="notice">Correcting this record invalidates affected prior comparisons and exact-revision reviews. Existing projects remain pinned.</p>}
                      {invalidated && <p className="notice">Editing invalidates the prior source comparison.</p>}
                      <div className="catalog-fields two">
                        <label>Exact model<input disabled={busy} value={model.model} onChange={(event) => editSource({ ...sourceEditor, models: [{ ...model, model: event.target.value, facts: model.facts }] })} /></label>
                        <label>Alarm current<input disabled={busy} value={fact.value ?? ''} onChange={(event) => updateFact({ value: event.target.value })} /></label>
                        <label>Page label<input disabled={busy} value={fact.locator?.pageLabel ?? ''} onChange={(event) => updateLocator({ pageLabel: event.target.value })} /></label>
                        <label>PDF page index<input type="number" min="1" disabled={busy} value={fact.locator?.pdfPageIndex ?? ''} onChange={(event) => updateLocator({ pdfPageIndex: event.target.value ? Number(event.target.value) : null })} /></label>
                      </div>
                      <label>Table and row<input disabled={busy} value={`${fact.locator?.table ?? ''} / ${fact.locator?.row ?? ''}`} onChange={(event) => {
                        const [table, ...rest] = event.target.value.split(' / ')
                        updateLocator({ table: table || null, row: rest.join(' / ') || null })
                      }} /></label>
                      <div className="catalog-state"><strong>{verificationLabel(sourceState)}</strong><button className="box" disabled={busy || !fact.value || !fact.unit || !fact.source || !fact.locator} onClick={() => void saveSourceDraft()}>Mark Source checked</button></div>
                      <label>Source comparison note<textarea disabled={busy || sourceDirty} value={comparisonNote} onChange={(event) => setComparisonNote(event.target.value)} /></label>
                      <button className="box" disabled={busy || sourceDirty || !comparisonNote.trim()} onClick={() => void confirmSource()}>Confirm source check</button>
                      <button className="box" disabled aria-label="Select Panel A">Select Panel A</button>
                      <hr />
                      <label>Publication reason<input disabled={busy} value={publicationReason} onChange={(event) => setPublicationReason(event.target.value)} /></label>
                      <button className="primary" disabled={busy || sourceDirty || !publicationReason.trim()} onClick={() => void publishCatalogDraft()}>Publish revision</button>
                    </>
                  )}
                </div>
              </>
            )}
          </section>
        )}

        {tab === 'packages' && (
          <section className="catalog-view">
            <div className="catalog-heading"><div><h2>Immutable packages</h2><p>Installed rules and catalog evidence remain separate. No installed rules means no catalog rule Pass.</p></div>{administrator && <button className="box" onClick={newRulePackage}>New rule package</button>}</div>
            {administrator && <label className="catalog-import"><FileJson />Import package JSON<input type="file" accept="application/json" disabled={busy} onChange={(event) => void importPackage(event.target.files?.[0])} /></label>}
            {published?.kind === 'rules' && <div className="catalog-published"><FileCheck2 /><h3>Published revision {published.revision}</h3><code>{published.id}</code><p>Source checked</p><small>Immutable digest {published.digest}</small></div>}
            {administrator && draft?.kind !== 'catalog' && (
              <div className="catalog-form">
                <h3>Named Studio rule</h3>
                <div className="catalog-fields two">
                  <label>Rule package ID<input disabled={busy || !!draft} value={rulePackageId} onChange={(event) => {
                    setRulePackageId(event.target.value)
                    editRule({ packageId: event.target.value })
                  }} /></label>
                  <label>Rule title<input disabled={busy} value={ruleEditor.definitions[0]?.title ?? ''} onChange={(event) => editRule({ title: event.target.value })} /></label>
                </div>
                <label>Draft reason<input disabled={busy || !!draft} value={ruleReason} onChange={(event) => setRuleReason(event.target.value)} /></label>
                <label>Rule explanation<textarea disabled={busy} value={ruleEditor.definitions[0]?.explanation ?? ''} onChange={(event) => editRule({ explanation: event.target.value })} /></label>
                <p className="notice">Operation continuous-capacity@1 · typed decimal inputs in A · threshold remaining ≥ 0 · applicability always · Studio policy only.</p>
                <button className="box" disabled={busy || !rulePackageId.trim() || !ruleReason.trim() || !ruleEditor.definitions[0]?.title.trim()} onClick={() => void saveRuleDraft()}>Save rule draft</button>
                {draft?.kind === 'rules' && <>
                  <label>Publication reason<input disabled={busy} value={publicationReason} onChange={(event) => setPublicationReason(event.target.value)} /></label>
                  <button className="primary" disabled={busy || ruleDirty || !publicationReason.trim()} onClick={() => void publishRuleDraft()}>Publish rule revision</button>
                </>}
              </div>
            )}
            <div className="catalog-table">
              {packages.map((summary) => (
                <article className="catalog-row" key={`${summary.kind}:${summary.id}:${summary.revision}`}>
                  <div><strong>{summary.id}</strong><small>{summary.kind} · revision {summary.revision} · {summary.createdBy}</small></div>
                  <code>{summary.digest.slice(0, 16)}…</code>
                  <button className="box" disabled={busy} onClick={() => void inspect(summary)}>Inspect revision</button>
                </article>
              ))}
              {!packages.length && <p>No installed packages.</p>}
            </div>
            {selectedPackage && (
              <div className="catalog-inspection">
                <h3>{selectedPackage.id} · revision {selectedPackage.revision}</h3>
                <code>{selectedPackage.digest}</code>
                {selectedPackage.kind === 'catalog' ? selectedPackage.models.map((item) => (
                  <article key={item.id} className="catalog-row">
                    <div><strong>{item.manufacturer} {item.model}</strong><small>Model revision {item.revision} · {item.manualRevisions.join(', ')}</small></div>
                    <span>{verificationLabel(item.verification)}</span>
                    <button disabled={item.verification !== 'source-checked' || item.facts.some((value) => !value.locator || !value.source)} onClick={() => setNotice('Evidence is eligible. Apply it explicitly from a project worksheet.')}>Select {item.model}</button>
                    {item.facts.map((value) => <p key={value.id}>{value.fieldPath}: {value.value ?? 'Missing'} {value.unit ?? ''} · {verificationLabel(value.verification)} · {value.locator ? `Page ${value.locator.pageLabel ?? value.locator.pdfPageIndex}` : 'Pinpoint required'}</p>)}
                  </article>
                )) : selectedPackage.definitions.map((definition) => (
                  <article key={definition.id} className="catalog-row"><div><strong>{definition.title}</strong><small>{definition.kind} · {definition.operation}@{definition.operationVersion}</small></div><span>{verificationLabel(definition.verification)}</span><p>{definition.explanation}</p></article>
                ))}
                {administrator && latestSelectedRevision > selectedPackage.revision && <>
                  <p className="notice">Rollback creates a new global revision. Existing projects remain pinned to their exact evidence.</p>
                  <label>Rollback reason<input value={rollbackReason} onChange={(event) => setRollbackReason(event.target.value)} /></label>
                  <button className="box" disabled={busy || !rollbackReason.trim()} onClick={() => void rollbackSelected()}>Rollback to this revision</button>
                </>}
              </div>
            )}
          </section>
        )}

        {tab === 'history' && administrator && (
          <section className="catalog-view">
            <div className="catalog-heading"><div><h2>Review history</h2><p>G3 source comparisons and G4 professional reviews are separate exact-revision records.</p></div></div>
            <label>Exact package revision<select value={selectedKey} onChange={(event) => void selectReviewPackage(event.target.value)}>
              <option value="">Choose a package revision</option>
              {packages.map((summary) => <option key={`${summary.kind}:${summary.id}:${summary.revision}`} value={`${summary.kind}:${summary.id}:${summary.revision}`}>{summary.kind} · {summary.id} · revision {summary.revision}</option>)}
            </select></label>
            {reviewNotice && <p className="catalog-success" role="status">{reviewNotice}</p>}
            {selectedPackage && (
              <>
                <div className="catalog-review-columns">
                  <section><h3>G3 source comparisons</h3>{history.comparisons.length === 0 ? <p>No comparisons recorded.</p> : history.comparisons.map((item) => <article key={item.id}><strong>{item.decision}</strong><p>{item.scope}</p><small>{item.reviewer} · {item.at}</small></article>)}</section>
                  <section><h3>G4 professional reviews</h3>{history.reviews.length === 0 ? <p>No professional reviews recorded.</p> : history.reviews.map((item) => <article key={item.id}><strong>{item.decision}</strong><p>{item.scope}</p><small>{item.reviewer} · {item.at}</small></article>)}</section>
                </div>
                {selectedPackage.kind === 'catalog' && selectedPackage.compatibility.length > 0 && <div className="catalog-form">
                  <h3>Independent assertion readings</h3>
                  <p>Collect both independent readings before reconciliation. Neither reading is populated from the other.</p>
                  <div className="catalog-fields two">
                    <label>Independent reader A<input value={readerA} onChange={(event) => setReaderA(event.target.value)} /></label>
                    <label>Independent reader B<input value={readerB} onChange={(event) => setReaderB(event.target.value)} /></label>
                  </div>
                  <label>Independent reading A<textarea value={readingA} onChange={(event) => setReadingA(event.target.value)} /></label>
                  <label>Independent reading B<textarea value={readingB} onChange={(event) => setReadingB(event.target.value)} /></label>
                  <label>Reconciliation note<textarea value={reconciliation} onChange={(event) => setReconciliation(event.target.value)} /></label>
                  <button className="box" disabled={busy || !readerA.trim() || !readerB.trim() || readerA.trim() === readerB.trim() || !readingA.trim() || !readingB.trim() || !reconciliation.trim()} onClick={() => void attest('G3')}>Reconcile assertion</button>
                </div>}
                <div className="catalog-form">
                  <h3><ShieldCheck /> Exact-revision professional attestation</h3>
                  <label>Review scope<input value={reviewScope} onChange={(event) => setReviewScope(event.target.value)} /></label>
                  <label>Review decision<input value={reviewDecision} onChange={(event) => setReviewDecision(event.target.value)} /></label>
                  <label>Professional review note<textarea value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} /></label>
                  <button className="box" disabled={busy || !reviewScope.trim() || !reviewDecision.trim() || !reviewNote.trim()} onClick={() => void attest('G4')}>Record G4 review</button>
                </div>
              </>
            )}
          </section>
        )}
      </div>
    </Modal>
  )
}
