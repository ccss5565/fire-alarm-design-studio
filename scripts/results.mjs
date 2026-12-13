// Each row represents a fixed test inventory, never a count of release gates.
export function resultsTable(checkpoint, runs) {
  if (!Array.isArray(runs) || !runs.length) return 'No test counts recorded. Verification pending.'
  const rows = runs.map(({ commit, completed, job, suites, total, passed, failed, skipped, notRun }) => {
    const counts = [passed, failed, skipped, notRun]
    if (
      ![total, ...counts].every((n) => Number.isSafeInteger(n) && n >= 0) ||
      !total ||
      counts.reduce((sum, n) => sum + n, 0) !== total
    )
      throw Error('Test counts must cover the entire recorded suite')
    if (
      !/^[0-9a-f]{40}$/.test(commit) ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(completed) ||
      !Number.isFinite(Date.parse(completed)) ||
      new Date(completed).toISOString().replace('.000Z', 'Z') !== completed ||
      !Number.isSafeInteger(job) ||
      job < 1 ||
      typeof suites !== 'string' ||
      !suites.trim() ||
      /[|\r\n]/.test(suites)
    )
      throw Error('Invalid test provenance')
    const status = commit === checkpoint ? 'Recorded checkpoint' : 'Earlier or different build'
    const link =
      '[Run ' + job + '](https://github.com/ccss5565/fire-alarm-design-studio/actions/runs/' + job + ')'
    return (
      '| ' +
      [
        link,
        commit.slice(0, 7) + ' (' + status + ')',
        completed.replace('T', ' ').slice(0, -1),
        suites,
        ...counts,
      ].join(' | ') +
      ' |'
    )
  })
  return [
    '| Windows run | Source | Finished (UTC) | Counted tests | Passed | Failed | Skipped | Not run |',
    '| --- | --- | --- | --- | ---: | ---: | ---: | ---: |',
    ...rows,
  ].join('\n')
}
