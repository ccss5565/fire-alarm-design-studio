import {
  extractVectorPageWithGetDocument,
  type VectorExtraction,
  type VectorExtractionInput,
  type VectorPdfGetDocument,
} from '../shared/vectorPlan.ts'

export {
  DEFAULT_VECTOR_EXTRACTION_LIMITS,
  extractVectorPageWithGetDocument,
  normalizeVectorPage,
} from '../shared/vectorPlan.ts'
export type {
  VectorExtraction,
  VectorExtractionInput,
  VectorExtractionLimits,
  VectorPathRecord,
  VectorStroke,
  VectorTextRecord,
} from '../shared/vectorPlan.ts'

export async function extractVectorPage(input: VectorExtractionInput): Promise<VectorExtraction> {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  return extractVectorPageWithGetDocument(getDocument as unknown as VectorPdfGetDocument, input)
}
