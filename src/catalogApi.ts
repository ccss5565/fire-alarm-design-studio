export class CatalogApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export async function catalogRequest<T>(path = '', init: RequestInit = {}): Promise<T> {
  const response = await fetch('/api/v1/catalog' + path, init)
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new CatalogApiError(
      response.status,
      body.error?.code || 'request-failed',
      body.error?.message || 'Catalog request failed. Preserve the draft and try again.',
    )
  }
  return body as T
}
