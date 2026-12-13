import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { renderIcons } from '../scripts/icons.mjs'
test('flame artwork is packaged at desktop DPI sizes and as installable PWA icons', async () => {
  const { ico, pngs } = await renderIcons()
  assert.equal(ico.readUInt16LE(2), 1)
  const sizes = []
  for (let i = 0; i < ico.readUInt16LE(4); i++) {
    const index = 6 + 16 * i
    const offset = ico.readUInt32LE(index + 12)
    assert.equal(ico.readUInt32BE(offset), 0x89504e47)
    sizes.push(ico.readUInt32BE(offset + 16))
  }
  for (const expected of [16, 24, 32, 48, 64, 128, 256]) assert.ok(sizes.includes(expected))
  const manifest = JSON.parse(readFileSync('public/studio.webmanifest'))
  for (const size of [192, 512]) {
    assert.ok(
      manifest.icons.some((i) => i.src === '/studio-' + size + '.png' && i.sizes === size + 'x' + size),
    )
    assert.equal(pngs.get(size).readUInt32BE(16), size)
  }
})
