import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = ref.current!
    node.showModal()
    return () => node.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section>
        <header>
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </section>
    </dialog>
  )
}
export function download(name: string, contents: string, type = 'application/json') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([contents], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
export class LeaseLost extends Error {}
export async function api(path = '', init?: RequestInit) {
  const response = await fetch('/api/v1/projects' + path, init)
  if (response.status === 423) throw new LeaseLost()
  if (!response.ok)
    throw Error(
      response.status === 409
        ? 'Another edit was saved first. Export your copy before reloading.'
        : response.status === 413
          ? 'Project exceeds 24 MiB. Export a copy.'
          : 'Could not access this project. Check the local service.',
    )
  return response.json()
}
export function save(
  project: import('../shared/design.ts').Project,
  revision: number,
  editor?: string,
  intent?: import('../shared/upgrades.ts').ProjectUpgradeIntent |
    import('../shared/placementDecisions.ts').PlacementAcceptanceIntent |
    import('../shared/equipment.ts').EquipmentIntent |
    import('../shared/placementEquipment.ts').PlacementEquipmentIntent |
    import('../shared/survey.ts').SurveyIntent,
) {
  const command = intent && 'kind' in intent && intent.kind === 'placementEquipment'
    ? { placementEquipment: intent }
    : intent && 'candidateDigest' in intent
      ? { equipment: intent }
      : intent && 'surveyDigest' in intent
        ? { survey: intent }
        : intent && 'decisionId' in intent
          ? { placement: intent }
          : intent
            ? { upgrade: intent }
            : {}
  return api('/' + project.id, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', ...(editor ? { 'x-studio-editor': editor } : {}) },
    body: JSON.stringify({ project, revision, ...command }),
  })
}
