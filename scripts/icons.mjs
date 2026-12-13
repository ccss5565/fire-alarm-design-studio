import { createCanvas, loadImage } from '@napi-rs/canvas'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export async function renderIcons() {
  const svg = readFileSync('public/mark.svg', 'utf8')
  const pngs = new Map()
  const desktop = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256]
  const header = Buffer.alloc(6 + 16 * desktop.length)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(desktop.length, 4)
  let offset = header.length
  for (const size of [...desktop, 192, 512]) {
    const canvas = createCanvas(size, size)
    const image = await loadImage(
      Buffer.from(svg.replace('<svg ', '<svg width="' + size + '" height="' + size + '" ')),
    )
    canvas.getContext('2d').drawImage(image, 0, 0, size, size)
    const png = canvas.toBuffer('image/png')
    pngs.set(size, png)
    const i = desktop.indexOf(size)
    if (i < 0) continue
    const entry = 6 + i * 16
    header[entry] = header[entry + 1] = size % 256
    header.writeUInt16LE(1, entry + 4)
    header.writeUInt16LE(32, entry + 6)
    header.writeUInt32LE(png.length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    offset += png.length
  }
  return { ico: Buffer.concat([header, ...desktop.map((s) => pngs.get(s))]), pngs }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { ico, pngs } = await renderIcons()
  mkdirSync('artifacts', { recursive: true })
  writeFileSync('artifacts/studio.ico', ico)
  for (const s of [192, 512]) writeFileSync('dist/studio-' + s + '.png', pngs.get(s))
}
