import { contentDigest } from '../shared/canonical.ts'
import type { AlgorithmPin } from '../shared/planGeneration.ts'
import type { VectorExtraction } from '../shared/vectorPlan.ts'

export type PlanAnalysisCache = {
  get(sourceSha256: string, page: number, algorithm: AlgorithmPin): Promise<VectorExtraction | null>
  put(sourceSha256: string, page: number, algorithm: AlgorithmPin, value: VectorExtraction): Promise<void>
  clear(sourceSha256?: string): Promise<void>
}

const PREFIX = 'studio-plan-analysis@1'
const DEFAULT_MAXIMUM_BYTES = 2 * 1024 * 1024
const SHA256 = /^[0-9a-f]{64}$/

type CacheEntry = {
  kind: 'studio-plan-analysis-entry@1'
  sourceSha256: string
  page: number
  algorithm: AlgorithmPin
  value: VectorExtraction
}

function bytes(value: string): number {
  return new TextEncoder().encode(value).byteLength
}

export function generationCacheKey(sourceSha256: string, page: number, algorithm: AlgorithmPin): string {
  if (!SHA256.test(sourceSha256) || !Number.isInteger(page) || page < 1 ||
    !algorithm.name.trim() || !Number.isInteger(algorithm.version) || algorithm.version < 1) {
    throw new Error('Invalid plan analysis cache identity.')
  }
  return `${PREFIX}:${sourceSha256}:${page}:${encodeURIComponent(algorithm.name)}:${algorithm.version}`
}

function identityMatches(entry: CacheEntry, sourceSha256: string, page: number, algorithm: AlgorithmPin): boolean {
  return entry.kind === 'studio-plan-analysis-entry@1' && entry.sourceSha256 === sourceSha256 &&
    entry.page === page && entry.algorithm.name === algorithm.name && entry.algorithm.version === algorithm.version &&
    entry.value.source.sha256 === sourceSha256 && entry.value.source.page === page &&
    entry.value.algorithm === 'pdfjs-operator-text@1'
}

async function validExtraction(value: VectorExtraction): Promise<boolean> {
  if (!value || typeof value !== 'object' || !SHA256.test(value.digest) ||
    !Array.isArray(value.paths) || !Array.isArray(value.text) || !Array.isArray(value.findings)) return false
  try {
    return await contentDigest(value) === value.digest
  } catch {
    return false
  }
}

export function createPlanAnalysisCache(storage: Storage, maximumBytes = DEFAULT_MAXIMUM_BYTES): PlanAnalysisCache {
  if (!Number.isSafeInteger(maximumBytes) || maximumBytes < 1) throw new Error('Cache byte limit must be positive.')
  return {
    async get(sourceSha256, page, algorithm) {
      const key = generationCacheKey(sourceSha256, page, algorithm)
      const raw = storage.getItem(key)
      if (raw === null) return null
      if (bytes(raw) > maximumBytes) {
        storage.removeItem(key)
        return null
      }
      try {
        const entry = JSON.parse(raw) as CacheEntry
        if (!entry || typeof entry !== 'object' || !entry.value ||
          !identityMatches(entry, sourceSha256, page, algorithm) || !await validExtraction(entry.value)) {
          storage.removeItem(key)
          return null
        }
        return structuredClone(entry.value)
      } catch {
        storage.removeItem(key)
        return null
      }
    },
    async put(sourceSha256, page, algorithm, value) {
      const key = generationCacheKey(sourceSha256, page, algorithm)
      const entry: CacheEntry = {
        kind: 'studio-plan-analysis-entry@1', sourceSha256, page,
        algorithm: { ...algorithm }, value: structuredClone(value),
      }
      if (!identityMatches(entry, sourceSha256, page, algorithm) || !await validExtraction(value)) return
      const raw = JSON.stringify(entry)
      if (bytes(raw) > maximumBytes) return
      storage.setItem(key, raw)
    },
    async clear(sourceSha256) {
      if (sourceSha256 !== undefined && !SHA256.test(sourceSha256)) throw new Error('Invalid source SHA-256.')
      const prefix = sourceSha256 ? `${PREFIX}:${sourceSha256}:` : `${PREFIX}:`
      const keys: string[] = []
      for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index)
        if (key?.startsWith(prefix)) keys.push(key)
      }
      for (const key of keys) storage.removeItem(key)
    },
  }
}
