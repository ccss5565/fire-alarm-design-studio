import { readFileSync } from 'node:fs'
import { isIPv4 } from 'node:net'
import { X509Certificate, createPrivateKey } from 'node:crypto'

export function privateHost(ip: string) {
  if (!isIPv4(ip)) return false
  const [a, b] = ip.split('.').map(Number)
  return (
    ip === '127.0.0.1' ||
    a === 10 ||
    (a === 192 && b === 168) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 100 && b >= 64 && b <= 127)
  )
}

export type Office = { host: string; certFile: string; keyFile: string }
export function officeOptions({ host, certFile, keyFile }: Office) {
  if (!privateHost(host)) throw Error('Choose one private IPv4 address for Studio.')
  if (!certFile || !keyFile) throw Error('Supply a certificate chain and private key for office mode.')
  const cert = readFileSync(certFile),
    key = readFileSync(keyFile)
  const leaf = new X509Certificate(cert)
  if (
    !leaf.checkIP(host) ||
    !leaf.checkPrivateKey(createPrivateKey(key)) ||
    Date.parse(leaf.validFrom) > Date.now() ||
    Date.parse(leaf.validTo) <= Date.now()
  )
    throw Error('Check the office address, certificate dates and matching key.')
  return { cert, key, minVersion: 'TLSv1.2' as const }
}

export function officeConfig(argv: string[], env: NodeJS.ProcessEnv) {
  if (!argv.includes('--office')) return
  if (argv.includes('--desktop')) throw Error('Choose exactly one deployment.')
  if (!env.STUDIO_DATA) throw Error('Specify a dedicated STUDIO_DATA folder for the office.')
  return {
    host: env.STUDIO_BIND || '127.0.0.1',
    certFile: env.STUDIO_CERT || '',
    keyFile: env.STUDIO_KEY || '',
  }
}
