import type { Floor, Point } from './design.ts'
import { z } from 'zod'
export const hintSchema = z.strictObject({
  kind: z.enum(['dimension', 'bar', 'ratio', 'no-scale']),
  text: z.string().max(140),
  ratio: z.number().positive().max(100000).optional(),
  origin: z.enum(['PDF', 'OCR']),
})
export type Hint = z.infer<typeof hintSchema>
const fractions: Record<string, string> = {
  '½': '1/2',
  '¼': '1/4',
  '¾': '3/4',
  '⅛': '1/8',
  '⅜': '3/8',
  '⅝': '5/8',
  '⅞': '7/8',
}
const normalize = (text: string) =>
  text
    .replace(/[½¼¾⅛⅜⅝⅞]/g, (key) => ' ' + fractions[key])
    .replace(/[″”“]/g, '"')
    .replace(/[′’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
export function inches(value: string): number | null {
  const s = normalize(value).replace(/\s*(?:"|in(?:ches)?)$/i, '')
  let n = Number.NaN
  if (/^(?:\d+\.?\d*|\.\d+)$/.test(s)) n = Number(s)
  const f = /^(?:(\d+)[ -])?(\d+)\s*\/\s*(\d+)$/.exec(s)
  if (f && Number(f[3]) > 0 && Number(f[2]) < Number(f[3]))
    n = Number(f[1] || 0) + Number(f[2]) / Number(f[3])
  return n > 0 && n <= 1200000 ? n : null
}
export function scaleHints(lines: string[], origin: Hint['origin'] = 'PDF') {
  const out: Hint[] = []
  const add = (kind: Hint['kind'], s: string, ratio?: number) => {
    if (out.some((h) => h.kind === kind && (ratio ? h.ratio === ratio : h.text === s))) return
    if (out.length >= 20) {
      const replace = out.findIndex((h) => h.kind === 'bar' || h.kind === 'dimension')
      if (replace < 0 || kind === 'dimension' || kind === 'bar') return
      out.splice(replace, 1)
    }
    out.push({ kind, text: s.slice(0, 140), ratio, origin })
  }
  for (const raw of lines) {
    const line = normalize(raw).slice(0, 1500)
    if (/\b(?:not to scale|N\.?T\.?S\.?)\b/i.test(line)) {
      add('no-scale', line)
    }
    let found = false
    for (const m of line.matchAll(
      /((?:\d+ +)?\d+\s*\/\s*\d+|\d*\.?\d+)\s*"\s*=\s*(\d+(?:\.\d+)?)\s*'(?:\s*-?\s*(\d+(?:\.\d+)?)\s*")?/g,
    )) {
      const paper = inches(m[1])
      if (!paper) continue
      const ratio = (Number(m[2]) * 12 + Number(m[3] || 0)) / paper
      if (ratio >= 1 && ratio <= 100000) {
        add('ratio', m[0], ratio)
        found = true
      }
    }
    for (const m of line.matchAll(/(?:^|(?<=\s))1\s*:\s*(\d{1,5}(?:\.\d+)?)(?![\d.]|\s*(?:AM|PM)\b)/g)) {
      if (Number(m[1]) >= 1) {
        add('ratio', m[0].trim(), Number(m[1]))
        found = true
      }
    }
    if (/\b(?:graphic(?:al)?|bar|linear)\s+scale\b|\b0\s+\d+\s+\d+\s*(?:ft|feet|')/i.test(line))
      add('bar', line)
    else if (!found && /\d+\s*'\s*-?\s*[\d /]+"/.test(line)) add('dimension', line)
  }
  return out
}
type Box = { a: Point; b: Point }
export function insideBox(point: Point, box: Box) {
  return (point.x - box.a.x) * (point.x - box.b.x) <= 0 && (point.y - box.a.y) * (point.y - box.b.y) <= 0
}
export function crosses(a: Point, b: Point, box: Box) {
  let low = 0,
    high = 1
  for (const k of ['x', 'y'] as const) {
    const d = b[k] - a[k],
      lo = Math.min(box.a[k], box.b[k]),
      hi = Math.max(box.a[k], box.b[k])
    if (!d) {
      if (a[k] < lo || a[k] > hi) return false
      continue
    }
    const l = (lo - a[k]) / d,
      h = (hi - a[k]) / d
    low = Math.max(low, Math.min(l, h))
    high = Math.min(high, Math.max(l, h))
  }
  return low <= high
}
export function activeScale(floor: Floor, points: Point[]) {
  if (points.length < 2) return null
  let result = floor.scale,
    matched = false
  for (const zone of floor.details || []) {
    if (points.every((p) => insideBox(p, zone))) {
      if (matched) return null
      matched = true
      result = zone.scale
    } else if (points.some((p, i) => i > 0 && crosses(points[i - 1], p, zone))) return null
  }
  return result?.confirmed === false ? null : result
}
