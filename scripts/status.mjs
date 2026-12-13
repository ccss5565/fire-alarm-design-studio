import { resultsTable } from './results.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
const read = (name) => readFileSync(name, 'utf8').replaceAll('\r\n', '\n')
const app = JSON.parse(read('package.json')).version
const { checkpoint, tests, runs, security, progress } = JSON.parse(read('evidence/current.json'))
const tasks = read('TASKS.md')
  .split('\n')
  .filter((line) => line.startsWith('**'))
  .join('\n\n')
const spec = read('MASTER_PROMPT.md').split('\n')
const counts = {
  'Not started': 0,
  'In progress': 0,
  'Awaiting verification': 0,
  Verified: 0,
  Blocked: 0,
}
const records = []
let area = 'Scope'
for (const [index, line] of spec.entries()) {
  if (line.startsWith('#')) {
    area = line.replace(/^#+ /, '')
    continue
  }
  if (!line.trim() || index === 1 || line === 'Panel and system families:') continue
  const num = index + 1
  const id = 'FAS-' + String(num).padStart(3, '0')
  const [state, work, evidence] = progress[num] || ['Not started', 'See TASKS.md', 'Pending']
  if (!Object.hasOwn(counts, state)) throw Error('Bad state for ' + id)
  if (state === 'Verified' && (!evidence || evidence === 'Pending'))
    throw Error('Missing evidence for ' + id)
  counts[state]++
  const title = line
    .replace(/^(- |\d+\. )/, '')
    .replaceAll('*', '')
    .replaceAll('|', '/')
    .slice(0, 85)
  records.push(
    [
      '',
      id,
      '[' + title + (line.length > 85 ? '…' : '') + '](MASTER_PROMPT.md#L' + num + ')',
      area.split(' ')[0],
      state,
      work,
      evidence,
      '',
    ]
      .join(' | ')
      .trim(),
  )
}
const total = records.length
const outputs = {
  'REQUIREMENTS.md': [
    '# Requirements and acceptance matrix',
    '',
    'Generated with npm run status. Each ID follows the immutable 0.1.0 source line. Follow its link for the entire acceptance criterion, including every subclause. Keep existing IDs when extending scope. Dependencies and milestone order are in TASKS.md. An incomplete subclause keeps its whole row open.',
    '',
    '| ID | Source and acceptance | § | State | Work | Evidence or blocker |',
    '|---|---|---|---|---|---|',
    ...records,
  ].join('\n'),
  'STATUS.md': [
    '# Development status',
    '',
    'Application ' + app + ' · specification 0.1.0 · **Pre-production, release blocked**',
    '',
    counts.Verified +
      ' of ' +
      total +
      ' source requirements verified (' +
      ((100 * counts.Verified) / total).toFixed(1) +
      '%). Scope includes compound requirements. This count does not measure effort or approval.',
    '',
    ...Object.entries(counts).map(([name, n]) => '- ' + name + ' — ' + n),
    '',
    '## Last recorded evidence',
    '',
    'Last confirmed remote checkpoint [' +
      checkpoint.slice(0, 7) +
      '](https://github.com/ccss5565/fire-alarm-design-studio/commit/' +
      checkpoint +
      '). Newer work needs separate verification.',
    '',
    resultsTable(checkpoint, runs),
    '',
    tests,
    '',
    security,
    '',
    '## Work queue',
    '',
    tasks,
    '',
    '[Evidence history](evidence/) · [Requirement matrix](REQUIREMENTS.md) · [Open risks](KNOWN_ISSUES.md) · [CI](../../actions)',
  ].join('\n'),
}
for (const [file, value] of Object.entries(outputs)) {
  if (process.argv.includes('--check')) {
    if (read(file) !== value + '\n') throw Error('Stale ' + file + '. Run npm run status.')
  } else writeFileSync(file, value + '\n')
}
