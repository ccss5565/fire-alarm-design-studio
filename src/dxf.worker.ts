import { DxfParser, type ILwpolylineEntity } from 'dxf-parser'
self.onmessage = (event: MessageEvent<string>) => {
  try {
    const drawing = new DxfParser().parseSync(event.data)
    if (!drawing || drawing.entities.length > 30000) throw Error()
    const paths: number[][][] = []
    let left = Infinity,
      top = -Infinity,
      right = -Infinity,
      bottom = Infinity,
      count = 0
    for (const ent of drawing.entities) {
      if (!['LINE', 'LWPOLYLINE', 'POLYLINE'].includes(ent.type)) continue
      const poly = ent as ILwpolylineEntity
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
    for (const path of paths)
      path.forEach(([x, y], i) => {
        const ax = 40 + (x - left) * ratio,
          ay = 40 + (top - y) * ratio
        if (i) ctx.lineTo(ax, ay)
        else ctx.moveTo(ax, ay)
      })
    ctx.stroke()
    canvas
      .convertToBlob()
      .then((b) => postMessage(b))
      .catch(() => postMessage(null))
  } catch {
    postMessage(null)
  }
}
