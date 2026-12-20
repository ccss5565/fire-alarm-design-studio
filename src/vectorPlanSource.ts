import type { VectorExtraction, VectorExtractionInput } from '../shared/vectorPlan.ts'

export { DEFAULT_VECTOR_EXTRACTION_LIMITS } from '../shared/vectorPlan.ts'
export type {
  VectorExtraction,
  VectorExtractionInput,
  VectorExtractionLimits,
  VectorPathRecord,
  VectorStroke,
  VectorTextRecord,
} from '../shared/vectorPlan.ts'

type WorkerRequest = {
  requestId: string
  type: 'extract'
  input: Omit<VectorExtractionInput, 'signal' | 'onProgress'>
}
type WorkerResponse =
  | { requestId: string; type: 'progress'; completedOperators: number; totalOperators: number }
  | { requestId: string; type: 'result'; result: VectorExtraction }
  | { requestId: string; type: 'error'; message: string }

function abortError(): DOMException {
  return new DOMException('Aborted', 'AbortError')
}

export function extractVectorPage(input: VectorExtractionInput): Promise<VectorExtraction> {
  if (input.signal?.aborted) return Promise.reject(abortError())
  return new Promise<VectorExtraction>((resolve, reject) => {
    const worker = new Worker(new URL('./vectorPlan.worker.ts', import.meta.url), { type: 'module' })
    const requestId = crypto.randomUUID()
    let settled = false
    const cleanup = () => {
      input.signal?.removeEventListener('abort', aborted)
      worker.onmessage = null
      worker.onerror = null
      worker.onmessageerror = null
      worker.terminate()
    }
    const succeed = (result: VectorExtraction) => {
      if (settled) return
      settled = true
      cleanup()
      resolve(structuredClone(result))
    }
    const fail = (error: Error | DOMException) => {
      if (settled) return
      settled = true
      cleanup()
      reject(error)
    }
    const aborted = () => fail(abortError())
    input.signal?.addEventListener('abort', aborted, { once: true })
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const message = event.data
      if (settled || !message || message.requestId !== requestId) return
      if (message.type === 'progress') {
        if (Number.isSafeInteger(message.completedOperators) && Number.isSafeInteger(message.totalOperators)) {
          input.onProgress?.(message.completedOperators, message.totalOperators)
        }
        return
      }
      if (message.type === 'result') {
        if (typeof message.result === 'object' && message.result !== null) succeed(message.result)
        else fail(Error('Vector extraction worker returned malformed output.'))
        return
      }
      if (message.type === 'error') {
        fail(Error(typeof message.message === 'string' ? message.message.slice(0, 240) : 'Vector extraction failed.'))
      }
    }
    worker.onerror = () => fail(Error('Vector extraction worker failed.'))
    worker.onmessageerror = () => fail(Error('Vector extraction worker returned non-cloneable output.'))

    const request: WorkerRequest = {
      requestId,
      type: 'extract',
      input: {
        bytes: input.bytes.slice(),
        sourceId: input.sourceId,
        filename: input.filename,
        page: input.page,
        ...(input.limits ? { limits: input.limits } : {}),
      },
    }
    try {
      worker.postMessage(request)
    } catch {
      fail(Error('Vector extraction request could not be cloned.'))
    }
  })
}
