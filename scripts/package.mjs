import { build } from 'vite'
import { readFileSync, writeFileSync, copyFileSync, mkdirSync, mkdtempSync, cpSync } from 'node:fs'
import { resolve, join, dirname } from 'node:path'
import { execFileSync } from 'node:child_process'
if (process.platform !== 'win32' || process.arch !== 'x64')
  throw Error('Use Windows x64 to produce the Windows bundle')
mkdirSync('artifacts', { recursive: true })
const dir = mkdtempSync(resolve('artifacts/Studio-'))
await build({
  configFile: false,
  ssr: {
    noExternal: ['zod', 'decimal.js', 'pdf-lib', '@pdf-lib/standard-fonts', '@pdf-lib/upng', 'pako', 'tslib'],
  },
  build: {
    ssr: 'server/start.ts',
    outDir: dir,
    rollupOptions: { output: { entryFileNames: 'service.mjs' } },
  },
})
// Keep the Node PDF.js loader and its sibling worker together. The legacy
// build loads the native DOMMatrix implementation with createRequire.
for (const name of ['@napi-rs/canvas', '@napi-rs/canvas-win32-x64-msvc']) {
  cpSync(join('node_modules', name), join(dir, 'node_modules', name), { recursive: true })
}
for (const file of ['package.json', 'LICENSE', 'legacy/build/pdf.mjs', 'legacy/build/pdf.worker.mjs']) {
  const path = join('node_modules', 'pdfjs-dist', file)
  mkdirSync(join(dir, dirname(path)), { recursive: true })
  copyFileSync(path, join(dir, path))
}
cpSync('dist', join(dir, 'dist'), { recursive: true })
copyFileSync(process.execPath, join(dir, 'node.exe'))
const notices = [
  'Node.js ' + process.version,
  readFileSync(join(dirname(process.execPath), 'LICENSE'), 'utf8'),
]
const licenseFiles = {
  'decimal.js': 'LICENCE.md',
  loglevel: 'LICENSE-MIT',
  tslib: 'LICENSE.txt',
  'tesseract.js': 'LICENSE.md',
  'pdf-lib': 'LICENSE.md',
  '@pdf-lib/standard-fonts': 'LICENSE.md',
}
for (const name of [
  'react',
  'react-dom',
  'scheduler',
  '@fontsource-variable/inter',
  'lucide-react',
  'qrcode',
  'zod',
  'decimal.js',
  'dxf-parser',
  'loglevel',
  'pdfjs-dist',
  'pdf-lib',
  '@pdf-lib/standard-fonts',
  '@pdf-lib/upng',
  'pako',
  'tslib',
  '@napi-rs/canvas',
  '@napi-rs/canvas-win32-x64-msvc',
  'tesseract.js',
  'tesseract.js-core',
]) {
  const base = join('node_modules', name)
  const meta = JSON.parse(readFileSync(join(base, 'package.json'), 'utf8'))
  // The Windows native package shares the parent canvas license.
  const licenseRoot = name === '@napi-rs/canvas-win32-x64-msvc' ? join('node_modules', '@napi-rs/canvas') : base
  notices.push(name + ' ' + meta.version, readFileSync(join(licenseRoot, licenseFiles[name] ?? 'LICENSE'), 'utf8'))
}
notices.push(
  '@tesseract.js-data/eng 1.0.0 — English trained data, packaged under MIT, https://github.com/naptha/tessdata',
  readFileSync('node_modules/tesseract.js/dist/worker.min.js.LICENSE.txt', 'utf8'),
)
writeFileSync(join(dir, 'Third-party notices.txt'), notices.join('\n\n'))
copyFileSync('artifacts/studio.ico', join(dir, 'studio.ico'))
copyFileSync('windows/START.txt', join(dir, 'START.txt'))
execFileSync(
  join(process.env.WINDIR, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe'),
  [
    '/nologo',
    '/target:winexe',
    '/platform:x64',
    '/optimize+',
    '/out:' + join(dir, 'Studio.exe'),
    '/codepage:65001',
    '/win32icon:' + resolve('artifacts/studio.ico'),
    resolve('windows/Profile.cs'),
    resolve('windows/Studio.cs'),
  ],
  { stdio: 'inherit' },
)
writeFileSync('artifacts/package-path.txt', dir)
execFileSync(process.execPath, ['tests/package.mjs', dir], { stdio: 'inherit' })
console.log('Unsigned development bundle: ' + dir)
