import { DxfParser, type ILwpolylineEntity } from 'dxf-parser'
import { layerKind } from '../shared/architecture.ts'
self.onmessage = (event: MessageEvent<string>) => {
  try {
    const drawing = new DxfParser().parseSync(event.data)
    if (!drawing || drawing.entities.length > 30000) throw Error()
    const paths: number[][][] = []
    const layers: string[] = []
    let left = Infinity,
      top = -Infinity,
      right = -Infinity,
      bottom = Infinity,
      count = 0
    for (const ent of drawing.entities) {
      if (!['LINE', 'LWPOLYLINE', 'POLYLINE'].includes(ent.type)) continue
      const poly = ent as ILwpolylineEntity & { layer?: string }
      if (!poly.vertices || poly.vertices.some((v) => v.bulge)) continue
      const path = poly.vertices.map(({ x, y }) => {
        if (!Number.isFinite(x + y) || ++count > 100000) throw Error()
        left = Math.min(left, x)
        right = Math.max(right, x)
        top = Math.max(top, y)
        bottom = Math.min(bottom, y)
        return [x, y]
      })
      if (path.length < 2) continue
      if (poly.shape) path.push(path[0])
      paths.push(path)
      layers.push(poly.layer || '0')
    }
    const size = Math.max(right - left, top - bottom)
    if (!Number.isFinite(size) || size <= 0) throw Error()
    const ratio = 2000 / size
    const canvas = new OffscreenCanvas(
      Math.max(100, Math.ceil((right - left) * ratio) + 80),
      Math.max(100, Math.ceil((top - bottom) * ratio) + 80),
    )
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.strokeStyle = '#445063'
    ctx.lineWidth = 2
    ctx.beginPath()
    const candidates: { kind: string; label: string; points: number[][] }[] = []
    for (const [index, path] of paths.entries()) {
      const screen = path.map(([x, y]) => [40 + (x - left) * ratio, 40 + (top - y) * ratio])
      screen.forEach(([x, y], i) => {
        if (i) ctx.lineTo(x, y)
        else ctx.moveTo(x, y)
      })
      const kind = layerKind(layers[index])
      if (kind && screen.length <= 500 && candidates.length < 500)
        candidates.push({ kind, label: layers[index], points: screen })
    }
    ctx.stroke()
    canvas
      .convertToBlob()
      .then((blob) => postMessage({ blob, candidates }))
      .catch(() => postMessage(null))
  } catch {
    postMessage(null)
  }
}
