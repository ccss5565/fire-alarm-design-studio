import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import {
  extractVectorPageWithGetDocument,
  type VectorExtractionInput,
  type VectorPdfGetDocument,
} from '../shared/vectorPlan.ts'

// The extraction worker has its own PDF.js instance, separate from the viewer.
GlobalWorkerOptions.workerSrc = workerUrl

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
  let completedOperators = 0
  let totalOperators = 0
  const report = () => {
    if (activeRequestId === requestId) {
      self.postMessage({ requestId, type: 'progress', completedOperators, totalOperators })
    }
  }
  report()
  const heartbeat = setInterval(report, 200)
  try {
    const result = await extractVectorPageWithGetDocument(
      getDocument as unknown as VectorPdfGetDocument,
      {
        ...request.input,
        onProgress: (completed, total) => {
          completedOperators = completed
          totalOperators = total
          report()
        },
      },
    )
    if (activeRequestId === requestId) self.postMessage({ requestId, type: 'result', result })
  } catch (error) {
    if (activeRequestId === requestId) {
      const message = error instanceof Error ? error.message.slice(0, 240) : 'Vector extraction failed.'
      self.postMessage({ requestId, type: 'error', message })
    }
  } finally {
    clearInterval(heartbeat)
  }
}
