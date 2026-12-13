import { changeRegions, type Box } from '../shared/revisions.ts'

function load(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(Error('Plan preview unavailable'))
    image.src = url
  })
}
function pixels(image: HTMLImageElement, columns: number, rows: number, offset = { x: 0, y: 0 }) {
  const canvas = document.createElement('canvas')
  canvas.width = columns
  canvas.height = rows
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.fillStyle = 'white'
  context.fillRect(0, 0, columns, rows)
  context.drawImage(image, offset.x, offset.y, columns, rows)
  return context.getImageData(0, 0, columns, rows).data
}
export async function planDifferences(
  baseUrl: string,
  revisedUrl: string,
  width: number,
  height: number,
  offset: { x: number; y: number },
): Promise<Box[]> {
  if (!(width > 0 && height > 0)) throw Error('Unsupported drawing dimensions')
  const [base, revised] = await Promise.all([load(baseUrl), load(revisedUrl)])
  const columns = 96
  const rows = Math.max(12, Math.min(96, Math.round((columns * height) / width)))
  const before = pixels(base, columns, rows)
  const after = pixels(revised, columns, rows, {
    x: (offset.x * columns) / width,
    y: (offset.y * rows) / height,
  })
  const values: number[] = []
  for (let i = 0; i < before.length; i += 4) {
    const difference =
      (Math.abs(before[i] - after[i]) +
        Math.abs(before[i + 1] - after[i + 1]) +
        Math.abs(before[i + 2] - after[i + 2])) /
      3
    values.push(Math.round(difference))
  }
  return changeRegions({ columns, rows, values }, width, height)
}
