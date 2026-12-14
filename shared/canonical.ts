function stringValue(value: string) {
  if (/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u.test(value)) {
    throw Error('Canonical strings must be well-formed Unicode')
  }
  return JSON.stringify(value)
}

export function canonicalize(value: unknown): string {
  if (value === null) return 'null'
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  if (typeof value === 'string') return stringValue(value)
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) throw Error('Use safe integers or decimal strings, not binary fractions')
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) return '[' + Array.from(value, (item) => canonicalize(item)).join(',') + ']'
  if (typeof value === 'object' && value) {
    const record = value as Record<string, unknown>
    return '{' + Object.keys(record).sort().map((key) => {
      if (record[key] === undefined) throw Error('Canonical content has undefined at ' + key)
      return stringValue(key) + ':' + canonicalize(record[key])
    }).join(',') + '}'
  }
  throw Error('Unsupported canonical value: ' + typeof value)
}

export async function contentDigest(content: object): Promise<string> {
  if (typeof content !== 'object' || content === null || Array.isArray(content)) throw Error('Expected a record')
  const copy: Record<string, unknown> = { ...content }
  delete copy.digest
  const bytes = new TextEncoder().encode(canonicalize(copy))
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}
