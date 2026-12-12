import { scaleHints } from '../shared/scales.ts'
import { useEffect, useState } from 'react'
import { type Floor, type Source, newFloor, uid } from '../shared/design.ts'
const dataUrl = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(Error('File read failed'))
    reader.readAsDataURL(file)
  })
const bytes = (file: Source) => Uint8Array.from(atob(file.base64), (s) => s.charCodeAt(0))
async function pdf(file: Source) {
  const [lib, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  lib.GlobalWorkerOptions.workerSrc = worker.default
  return lib.getDocument({
    data: bytes(file),
    maxImageSize: 24000000,
    useWasm: false,
    stopAtErrors: true,
  }).promise
}
function dimensions(w: number, h: number) {
  if (!Number.isFinite(w + h) || w <= 0 || h <= 0 || w * h > 24000000 || Math.max(w / h, h / w) > 15)
    throw Error('Unsupported dimensions')
  const ratio = 1100 / Math.max(w, h)
  return { width: w * ratio, height: h * ratio }
}
async function raster(file: Source) {
  let blob: Blob
  if (file.type === 'dxf') {
    blob = await new Promise<Blob>((resolve, reject) => {
      const w = new Worker(new URL('./dxf.worker.ts', import.meta.url), { type: 'module' })
      const stop = () => {
        clearTimeout(timeout)
        w.terminate()
      }
      const timeout = setTimeout(() => {
        stop()
        reject(Error('Drawing too complex'))
      }, 6000)
      w.onerror = () => {
        stop()
        reject(Error('Drawing unreadable'))
      }
      w.onmessage = ({ data }) => {
        stop()
        if (data instanceof Blob) resolve(data)
        else reject(Error('No supported linework'))
      }
      w.postMessage(new TextDecoder().decode(bytes(file)))
    })
  } else blob = new Blob([bytes(file)], { type: 'image/' + file.type })
  const img = await createImageBitmap(blob)
  try {
    const size = dimensions(img.width, img.height)
    const canvas = document.createElement('canvas')
    const ratio = Math.min(1, 2600 / Math.max(img.width, img.height))
    canvas.width = Math.round(img.width * ratio)
    canvas.height = Math.round(img.height * ratio)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return { ...size, url: canvas.toDataURL('image/png') }
  } finally {
    img.close()
  }
}
export async function importPlan(file: File) {
  if (!file.size || file.size > 8 * 1024 * 1024) throw Error('Size limit')
  const ext = file.name.toLowerCase().split('.').pop()?.replace(/^jpg$/, 'jpeg')
  if (ext !== 'pdf' && ext !== 'dxf' && ext !== 'png' && ext !== 'jpeg') throw Error('Format')
  const source: Source = {
    id: uid(),
    type: ext,
    name: file.name,
    base64: (await dataUrl(file)).split(',')[1],
  }
  const name =
    file.name
      .replace(/\.[^.]+$/, '')
      .trim()
      .slice(0, 80) || 'Imported'
  const floors: Floor[] = []
  if (ext === 'pdf') {
    const doc = await pdf(source)
    try {
      if (doc.numPages > 25) throw Error('Page limit')
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i)
        const { width, height } = page.getViewport({ scale: 1 })
        const text = await page.getTextContent().catch(() => null)
        const lines: string[] = []
        let line = ''
        for (const item of text?.items ?? []) {
          if (!('str' in item)) continue
          line += item.str
          if (item.hasEOL || line.length > 320) {
            lines.push(line)
            line = ''
          }
        }
        if (line) lines.push(line)
        const hints = scaleHints(lines)
        floors.push({
          paperWidth: width,
          hints,
          scan: lines.join('').trim().length < 4,
          ...newFloor(doc.numPages > 1 ? name + ' · ' + i : name),
          source: source.id,
          page: i,
          ...dimensions(width, height),
        })
      }
    } finally {
      await doc.loadingTask.destroy()
    }
  } else {
    const { width, height } = await raster(source)
    floors.push({ ...newFloor(name), source: source.id, width, height })
  }
  return { source, floors }
}
async function render(file: Source, n: number) {
  if (file.type !== 'pdf') return (await raster(file)).url
  const doc = await pdf(file)
  try {
    const page = await doc.getPage(n)
    const v = page.getViewport({ scale: 1 })
    dimensions(v.width, v.height)
    const viewport = page.getViewport({ scale: 2600 / Math.max(v.width, v.height) })
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(viewport.width)
    canvas.height = Math.round(viewport.height)
    await page.render({ canvas, viewport }).promise
    return canvas.toDataURL('image/png')
  } finally {
    await doc.loadingTask.destroy()
  }
}
export function usePlan(source: Source | undefined, page = 1) {
  const [result, set] = useState<{ source: Source; page: number; url?: string }>()
  useEffect(() => {
    let active = true
    if (source)
      render(source, page)
        .then((url) => {
          if (active) set({ source, page, url })
        })
        .catch(() => {
          if (active) set({ source, page })
        })
    return () => {
      active = false
    }
  }, [source, page])
  if (!source) return {}
  if (result?.source !== source || result.page !== page) return { pending: true }
  return result.url ? { url: result.url } : { error: true }
}
