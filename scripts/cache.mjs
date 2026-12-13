import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== 'sw.js')
  .map(
    (f) =>
      '/' +
      (f.parentPath.replaceAll('\\', '/').replace(/^dist\/?/, '') + '/' + f.name).replace(/^\//, ''),
  )
  .sort()
const sum = createHash('sha256')
for (const file of files) sum.update(readFileSync('dist' + file))
const version = 'studio-' + sum.digest('hex').slice(0, 16)
writeFileSync(
  'dist/sw.js',
  `
const key=${JSON.stringify(version)}
const shell=${JSON.stringify(files.map((f) => (f === '/index.html' ? '/' : f)))}
self.addEventListener('install',event=>event.waitUntil(caches.open(key).then(cache=>cache.addAll(shell))))
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('studio-')&&k!==key).map(k=>caches.delete(k))))))
self.addEventListener('fetch',event=>{
 const u=new URL(event.request.url)
 if(u.origin!==location.origin||event.request.method!=='GET'||!shell.includes(u.pathname))return
 event.respondWith(caches.open(key).then(cache=>cache.match(u.pathname)).then(hit=>hit||fetch(event.request)))
})
`,
)
