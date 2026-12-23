import { test as base, type Page } from '@playwright/test'
import { harness } from './fixtures/generation-server.mjs'
import { buildGenerationCandidate } from '../shared/generation.ts'
import { acceptanceIntentDigest } from '../shared/acceptance.ts'

export const test = base.extend<{ generation: Awaited<ReturnType<typeof setup>> }>({
  generation: async ({ page }, use) => {
    const cleanups: (() => Promise<void>)[] = []
    try {
      await use(await setup(page, (fn) => cleanups.push(fn)))
    } finally {
      // A sign-out or navigation may still have a session request in flight.
      // Drain the proxy before shutting down its disposable HTTP service.
      try {
        await page.unrouteAll({ behavior: 'wait' })
      } finally {
        for (const cleanup of cleanups) await cleanup()
      }
    }
  },
})

async function setup(page: Page, after: (fn: () => Promise<void>) => void) {
  const h = await harness({ after })
  const built = await buildGenerationCandidate({ ...h.input, evidence: h.evidence })
  const { candidate, intent } = built
  const key = h.actor + ':' + candidate.id
  const serialized = JSON.stringify({
    version: 1,
    projectId: candidate.id,
    phase: 'pending',
    retained: {
      candidateBytes: JSON.stringify(candidate),
      intentBytes: JSON.stringify(intent),
      digest: await acceptanceIntentDigest(intent),
      status: { state: 'absent' },
      discarded: false,
    },
  })
  const record = { key, accountId: h.actor, projectId: candidate.id, serialized }
  const url = h.app.url + '/#' + candidate.id
  const writes: string[] = []
  const controls = {
    drop: false,
    status: undefined as unknown,
    queries: 0,
    offline: false,
    corrupt: false,
  }
  // Proxy only the disposable service, using its normal synthetic authenticated session.
  await page.route(h.app.url + '/api/v1/**', async (route) => {
    const req = route.request()
    const endpoint = req.url()
    const method = req.method()
    if (endpoint.includes('/catalog/') && controls.offline) return route.abort()
    if (endpoint.includes('/acceptances/')) {
      controls.queries++
      if (controls.status) return route.fulfill({ json: controls.status })
    }
    const write = endpoint === h.endpoint && method === 'PUT'
    if (write) writes.push(req.postData()!)
    const headers = Object.fromEntries(
      Object.entries(req.headers()).filter(
        ([key]) => key.startsWith('x-studio-') || key === 'content-type',
      ),
    )
    const response = await h.request(endpoint, {
      method,
      headers: { ...headers, origin: h.app.url },
      body: req.postDataBuffer() ?? undefined,
    })
    const body = Buffer.from(await response.arrayBuffer())
    if (write && controls.drop && response.ok) return route.abort('connectionreset')
    if (controls.corrupt && endpoint === h.endpoint && method === 'GET') {
      const data = JSON.parse(body.toString())
      data.project.engineering.generations[0].output.base64 = 'AAAA'
      return route.fulfill({ json: data })
    }
    return route.fulfill({ status: response.status, body, contentType: 'application/json' })
  })
  async function open(retain = true) {
    await h.request(h.endpoint + '/lease', {
      method: 'DELETE',
      headers: { origin: h.app.url, 'x-studio-editor': h.editor, 'x-studio-revision': '1' },
    })
    if (retain) {
      await page.goto(h.app.url)
      await page.evaluate(
        (record) =>
          new Promise<void>((resolve, reject) => {
            const request = indexedDB.open('fire-alarm-design-studio-recovery', 1)
            request.onupgradeneeded = () =>
              request.result.createObjectStore('wizard-acceptance', { keyPath: 'key' })
            request.onerror = () => reject(request.error)
            request.onsuccess = () => {
              const tx = request.result.transaction('wizard-acceptance', 'readwrite')
              tx.objectStore('wizard-acceptance').put(record)
              tx.oncomplete = () => {
                request.result.close()
                resolve()
              }
              tx.onabort = () => reject(tx.error)
            }
          }),
        record,
      )
      await page.goto(url)
      await page.reload()
    } else await page.goto(url)
  }
  const saved = async () => (await h.request(h.endpoint)).json()
  return { h, ...built, writes, controls, open, saved, key }
}
