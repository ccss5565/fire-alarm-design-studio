import { getDocument } from 'pdfjs-dist'
import {
  extractVectorPageWithGetDocument,
  type VectorExtractionInput,
  type VectorPdfGetDocument,
} from '../shared/vectorPlan.ts'

type ExtractRequest = {
  requestId: string
  type: 'extract'
  input: Omit<VectorExtractionInput, 'signal' | 'onProgress'>
}

let activeRequestId: string | null = null

self.onmessage = async (event: MessageEvent<ExtractRequest>) => {
  const request = event.data
  if (!request || request.type !== 'extract' || typeof request.requestId !== 'string') return
  const requestId = request.requestId
  activeRequestId = requestId
  try {
    const result = await extractVectorPageWithGetDocument(
      getDocument as unknown as VectorPdfGetDocument,
      {
        ...request.input,
        onProgress: (completedOperators, totalOperators) => {
          if (activeRequestId === requestId) {
            self.postMessage({ requestId, type: 'progress', completedOperators, totalOperators })
          }
        },
      },
    )
    if (activeRequestId === requestId) self.postMessage({ requestId, type: 'result', result })
  } catch (error) {
    if (activeRequestId === requestId) {
      const message = error instanceof Error ? error.message.slice(0, 240) : 'Vector extraction failed.'
      self.postMessage({ requestId, type: 'error', message })
    }
  }
}
