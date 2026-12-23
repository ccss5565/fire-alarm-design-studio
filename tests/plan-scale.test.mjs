import test from 'node:test'
import assert from 'node:assert/strict'
import {
  exteriorDimensionExtraction,
  scaleDrawingExtraction,
} from './fixtures/vectorDocuments.mjs'
import {
  confirmPlanScale,
  exactFraction,
  formatPaperScale,
  fractionEqual,
  proposePlanScale,
} from '../shared/planScale.ts'
import { lengthFeet, makeProject } from '../shared/design.ts'

const fraction = (numerator, denominator = '1') => ({ numerator: String(numerator), denominator: String(denominator) })
const checkValues = proposal => proposal.checks.map(check => `${check.paperInchesPerPlanFoot.numerator}/${check.paperInchesPerPlanFoot.denominator}`)
const findingCodes = proposal => [...new Set(proposal.findings.map(finding => finding.code))]
const validConfirmation = (proposal, overrides = {}) => ({
  proposal,
  selectedDimensionId: proposal.selectedDimensionId ?? proposal.dimensions[0]?.id ?? '',
  conflictResolution: null,
  confirmedBy: 'synthetic-reviewer',
  confirmedAt: '2026-12-20T12:00:00.000Z',
  ...overrides,
})

test('exact fractions reduce decimal and rational text with BigInt and reject zero denominators', () => {
  assert.deepEqual(exactFraction('38.0'), fraction(38))
  assert.deepEqual(exactFraction('0.125'), fraction(1, 8))
  assert.deepEqual(exactFraction('346.5'), fraction(693, 2))
  assert.deepEqual(exactFraction('6/8'), fraction(3, 4))
  assert.deepEqual(exactFraction('-6/-8'), fraction(3, 4))
  assert.deepEqual(exactFraction('90071992547409931234567890/2'), fraction('45035996273704965617283945'))
  for (const value of ['', '1/0', '0/0', '1e-3', 'NaN', '1/2/3']) {
    assert.throws(() => exactFraction(value), /fraction|decimal|denominator|finite/i)
  }
  assert.equal(fractionEqual(fraction(2, 16), fraction(1, 8)), true)
  assert.equal(fractionEqual(fraction(1, 8), fraction(1, 4)), false)
  assert.throws(() => fractionEqual(fraction(1, 0), fraction(1)), /denominator/i)
})

test('38 feet measured as 342 points independently establishes 1/8 inch per foot', async () => {
  const extraction = await exteriorDimensionExtraction({ text: "38'-0\"", measuredPt: '342' })
  const proposal = await proposePlanScale({ extraction, titleHints: ['1/8" = 1\'-0"'] })
  assert.deepEqual(proposal.paperInchesPerPlanFoot, fraction(1, 8))
  assert.deepEqual(proposal.ratioDenominator, fraction(96))
  assert.deepEqual(proposal.planFeetPerPdfPoint, fraction(1, 9))
  assert.equal(proposal.findings.length, 0)
  assert.equal(formatPaperScale(proposal.paperInchesPerPlanFoot), '1/8″ = 1′-0″')
  assert.equal(proposal.dimensions.length, 1)
  assert.deepEqual(proposal.dimensions[0].feet, fraction(38))
  assert.deepEqual(proposal.dimensions[0].measuredLengthPt, fraction(342))
  assert.ok(proposal.dimensions[0].exteriorEvidence.length >= 2)
  assert.deepEqual(proposal.checks.map(check => check.state), ['agrees', 'agrees'])
  assert.equal('confirmedBy' in proposal, false)
})

test('fractional feet and feet-inch text retain exact scale arithmetic', async () => {
  for (const text of ["38'-6\"", "38 1/2'-0\""]) {
    const extraction = await exteriorDimensionExtraction({ text, measuredPt: '346.5' })
    const proposal = await proposePlanScale({ extraction, titleHints: ['1/8" = 1\'-0"'] })
    assert.deepEqual(proposal.dimensions[0].feet, fraction(77, 2))
    assert.deepEqual(proposal.dimensions[0].measuredLengthPt, fraction(693, 2))
    assert.deepEqual(proposal.planFeetPerPdfPoint, fraction(1, 9))
    assert.deepEqual(proposal.paperInchesPerPlanFoot, fraction(1, 8))
    assert.deepEqual(proposal.ratioDenominator, fraction(96))
  }
})

test('non-unit paper fractions derive exact scale and ratio denominator', async () => {
  const extraction = await exteriorDimensionExtraction({ text: "20'-0\"", measuredPt: '270' })
  const proposal = await proposePlanScale({ extraction, titleHints: ['3/16" = 1\'-0"'] })
  assert.deepEqual(proposal.paperInchesPerPlanFoot, fraction(3, 16))
  assert.deepEqual(proposal.planFeetPerPdfPoint, fraction(2, 27))
  assert.deepEqual(proposal.ratioDenominator, fraction(64))
  assert.equal(formatPaperScale(proposal.paperInchesPerPlanFoot), '3/16″ = 1′-0″')
  assert.equal(proposal.findings.length, 0)
})

test('rotated exterior dimension associates rotated text and vertical measured endpoints exactly', async () => {
  const extraction = await exteriorDimensionExtraction({ text: "38'-0\"", measuredPt: '342', angle: 90 })
  const proposal = await proposePlanScale({ extraction, titleHints: ['1/8" = 1\'-0"'] })
  assert.equal(proposal.findings.length, 0)
  assert.deepEqual(proposal.paperInchesPerPlanFoot, fraction(1, 8))
  const observation = proposal.dimensions[0]
  assert.equal(observation.endpoints[0].x, observation.endpoints[1].x)
  assert.notEqual(observation.endpoints[0].y, observation.endpoints[1].y)
  assert.deepEqual(observation.measuredLengthPt, fraction(342))
  const text = extraction.text.find(item => item.text.includes('38'))
  assert.equal(text.orientationDegrees, '-90')
})

test('interior-only geometry remains a check and cannot become an exterior basis or confirmation', async () => {
  const extraction = await exteriorDimensionExtraction({ text: "10'-0\"", measuredPt: '90', exterior: false })
  const proposal = await proposePlanScale({ extraction, titleHints: [] })
  assert.equal(proposal.selectedDimensionId, null)
  assert.equal(proposal.paperInchesPerPlanFoot, null)
  assert.equal(proposal.dimensions.length, 1)
  assert.deepEqual(proposal.dimensions[0].exteriorEvidence, [])
  assert.deepEqual(proposal.checks[0].paperInchesPerPlanFoot, fraction(1, 8))
  assert.deepEqual(findingCodes(proposal), ['scale-exterior-unresolved'])
  const result = await confirmPlanScale(validConfirmation(proposal, {
    conflictResolution: {
      findingCodes: ['scale-exterior-unresolved'],
      action: 'use-selected-dimension',
      note: 'Attempt to use an interior chain.',
    },
  }))
  assert.ok(result.findings.some(finding => finding.code === 'scale-selection-invalid'))
  assert.equal('digest' in result, false)
})

test('a misleading interior dimension is retained as a conflicting check without automatic selection', async () => {
  const extraction = await scaleDrawingExtraction({ dimensions: [
    { text: "38'-0\"", measuredPt: '342' },
    { text: "10'-0\"", measuredPt: '180', exterior: false },
  ] })
  const proposal = await proposePlanScale({ extraction, titleHints: ['1/8" = 1\'-0"'] })
  assert.equal(proposal.selectedDimensionId, null)
  assert.equal(proposal.paperInchesPerPlanFoot, null)
  assert.ok(findingCodes(proposal).includes('scale-dimension-conflict'))
  assert.ok(checkValues(proposal).includes('1/8'))
  assert.ok(checkValues(proposal).includes('1/4'))
  assert.equal(proposal.dimensions.filter(dimension => dimension.exteriorEvidence.length > 0).length, 1)
  assert.equal(proposal.checks.length, 3)
})

test('multiple matching exterior dimensions agree exactly and retain every observation', async () => {
  const extraction = await scaleDrawingExtraction({ dimensions: [
    { text: "38'-0\"", measuredPt: '342' },
    { text: "20'-0\"", measuredPt: '180' },
  ] })
  const proposal = await proposePlanScale({ extraction, titleHints: ['1/8" = 1\'-0"'] })
  assert.equal(proposal.findings.length, 0)
  assert.equal(proposal.dimensions.length, 2)
  assert.equal(proposal.dimensions.every(dimension => dimension.exteriorEvidence.length > 0), true)
  assert.ok(proposal.dimensions.some(dimension => dimension.id === proposal.selectedDimensionId))
  assert.deepEqual(proposal.paperInchesPerPlanFoot, fraction(1, 8))
  assert.deepEqual(checkValues(proposal), ['1/8', '1/8', '1/8'])
})

test('dimension association needs no arrow or tick paths', async () => {
  const extraction = await exteriorDimensionExtraction({ text: "38'-0\"", measuredPt: '342' })
  assert.equal(extraction.paths.length, 4)
  const proposal = await proposePlanScale({ extraction, titleHints: [] })
  assert.equal(proposal.findings.length, 0)
  assert.deepEqual(proposal.paperInchesPerPlanFoot, fraction(1, 8))
  assert.equal(proposal.dimensions[0].extensionPathIds.length, 2)
})

test('complete dimension linework without outer-envelope evidence stays unresolved', async () => {
  const extraction = await exteriorDimensionExtraction({ text: "38'-0\"", measuredPt: '342', envelope: false })
  const proposal = await proposePlanScale({ extraction, titleHints: ['1/8" = 1\'-0"'] })
  assert.equal(proposal.selectedDimensionId, null)
  assert.equal(proposal.planFeetPerPdfPoint, null)
  assert.deepEqual(proposal.dimensions[0].exteriorEvidence, [])
  assert.deepEqual(findingCodes(proposal), ['scale-exterior-unresolved'])
})

test('a larger sheet border does not replace the dimension-associated architectural envelope', async () => {
  const extraction = await scaleDrawingExtraction({
    dimensions: [{ text: "38'-0\"", measuredPt: '342' }],
    sheetBorder: true,
  })
  const proposal = await proposePlanScale({ extraction, titleHints: ['1/8" = 1\'-0"'] })
  assert.deepEqual(proposal.findings, [])
  assert.deepEqual(proposal.paperInchesPerPlanFoot, fraction(1, 8))
  const evidence = proposal.dimensions[0].exteriorEvidence
  assert.ok(evidence.some(value => value.startsWith('dimension-associated-architectural-envelope:')))
  assert.ok(evidence.some(value => value.startsWith('measured-endpoints-on-shared-architectural-edge:')))
  assert.ok(evidence.some(value => value.startsWith('architectural-envelope-contained-by:')))
})

test('an unrelated larger detail rectangle cannot steal architectural exterior status', async () => {
  const extraction = await scaleDrawingExtraction({
    dimensions: [{ text: "38'-0\"", measuredPt: '342' }],
    additionalRectangles: [{ x: 560, y: 180, width: 500, height: 300 }],
  })
  const proposal = await proposePlanScale({ extraction, titleHints: [] })
  assert.deepEqual(proposal.findings, [])
  assert.deepEqual(proposal.paperInchesPerPlanFoot, fraction(1, 8))
  assert.ok(proposal.dimensions[0].exteriorEvidence.some(value =>
    value.startsWith('dimension-associated-architectural-envelope:')))
})

test('multiple quadrilaterals sharing the measured edge are ambiguous and fail closed', async () => {
  const extraction = await scaleDrawingExtraction({
    dimensions: [{ text: "38'-0\"", measuredPt: '342' }],
    additionalRectangles: [{ x: 100, y: 150, width: 422, height: 400 }],
  })
  const proposal = await proposePlanScale({ extraction, titleHints: [] })
  assert.equal(proposal.selectedDimensionId, null)
  assert.equal(proposal.paperInchesPerPlanFoot, null)
  assert.deepEqual(proposal.dimensions[0].exteriorEvidence, [])
  assert.deepEqual(findingCodes(proposal), ['scale-exterior-unresolved'])
})

test('title conflict preserves both 1/8 and 1/4 and requires explicit measured-dimension selection', async () => {
  const extraction = await exteriorDimensionExtraction({ text: "38'-0\"", measuredPt: '342' })
  const proposal = await proposePlanScale({ extraction, titleHints: ['1/4" = 1\'-0"'] })
  assert.equal(proposal.selectedDimensionId, null)
  assert.equal(proposal.paperInchesPerPlanFoot, null)
  assert.deepEqual(findingCodes(proposal), ['scale-title-conflict'])
  assert.ok(checkValues(proposal).includes('1/8'))
  assert.ok(checkValues(proposal).includes('1/4'))

  const blocked = await confirmPlanScale(validConfirmation(proposal, {
    selectedDimensionId: proposal.dimensions[0].id,
  }))
  assert.deepEqual(blocked, { findings: proposal.findings })

  const confirmed = await confirmPlanScale(validConfirmation(proposal, {
    selectedDimensionId: proposal.dimensions[0].id,
    conflictResolution: {
      findingCodes: ['scale-title-conflict'],
      action: 'use-selected-dimension',
      note: 'The measured exterior dimension is the reviewed basis; the title hint is retained as conflicting evidence.',
    },
  }))
  assert.equal(confirmed.selectedDimensionId, proposal.dimensions[0].id)
  assert.deepEqual(confirmed.paperInchesPerPlanFoot, fraction(1, 8))
  assert.deepEqual(confirmed.planFeetPerPdfPoint, fraction(1, 9))
  assert.deepEqual(confirmed.conflictResolution.findingCodes, ['scale-title-conflict'])
  assert.deepEqual(proposal.checks.map(check => check.paperInchesPerPlanFoot), [fraction(1, 8), fraction(1, 4)])
})

test('conflict resolution must name every displayed finding and include a rationale', async () => {
  const extraction = await scaleDrawingExtraction({ dimensions: [
    { text: "38'-0\"", measuredPt: '342' },
    { text: "20'-0\"", measuredPt: '90' },
  ] })
  const proposal = await proposePlanScale({ extraction, titleHints: ['1/4" = 1\'-0"'] })
  assert.deepEqual(findingCodes(proposal).sort(), ['scale-dimension-conflict', 'scale-title-conflict'])
  const selectedDimensionId = proposal.dimensions.find(dimension =>
    dimension.exteriorEvidence.length > 0 && dimension.feet.numerator === '38' && dimension.feet.denominator === '1'
  ).id
  const incomplete = await confirmPlanScale(validConfirmation(proposal, {
    selectedDimensionId,
    conflictResolution: {
      findingCodes: ['scale-title-conflict'],
      action: 'use-selected-dimension',
      note: 'Only the title disagreement is addressed.',
    },
  }))
  assert.deepEqual(incomplete, { findings: proposal.findings })
  const noRationale = await confirmPlanScale(validConfirmation(proposal, {
    selectedDimensionId,
    conflictResolution: {
      findingCodes: findingCodes(proposal),
      action: 'use-selected-dimension',
      note: '  ',
    },
  }))
  assert.ok(noRationale.findings.some(finding => finding.code === 'scale-conflict-resolution-invalid'))
  const confirmed = await confirmPlanScale(validConfirmation(proposal, {
    selectedDimensionId,
    conflictResolution: {
      findingCodes: findingCodes(proposal).reverse(),
      action: 'use-selected-dimension',
      note: 'Reviewed every retained dimension and title value; selected this measured exterior dimension explicitly.',
    },
  }))
  assert.deepEqual(confirmed.paperInchesPerPlanFoot, fraction(1, 8))
  assert.equal(confirmed.proposalDigest, proposal.digest)
})

test('correction reparses against the same measured geometry and records the corrected text', async () => {
  const extraction = await exteriorDimensionExtraction({ text: "38'-0\"", measuredPt: '342' })
  const proposal = await proposePlanScale({ extraction, titleHints: ['1/4" = 1\'-0"'] })
  const confirmed = await confirmPlanScale(validConfirmation(proposal, {
    selectedDimensionId: proposal.dimensions[0].id,
    correctedText: "76'-0\"",
    conflictResolution: {
      findingCodes: ['scale-title-conflict'],
      action: 'use-corrected-dimension',
      note: 'The selected exterior text was corrected after review; its 342-point measured geometry is unchanged.',
    },
  }))
  assert.equal(confirmed.correctedText, "76'-0\"")
  assert.deepEqual(confirmed.planFeetPerPdfPoint, fraction(2, 9))
  assert.deepEqual(confirmed.paperInchesPerPlanFoot, fraction(1, 16))
  assert.deepEqual(confirmed.ratioDenominator, fraction(192))
  assert.equal(confirmed.proposalDigest, proposal.digest)
})

test('a correction that creates a title conflict requires new resolution and seals original and corrected checks', async () => {
  const extraction = await exteriorDimensionExtraction({ text: "38'-0\"", measuredPt: '342' })
  const proposal = await proposePlanScale({ extraction, titleHints: ['1/8" = 1\'-0"'] })
  const selectedDimensionId = proposal.dimensions[0].id
  const original = structuredClone(proposal)
  assert.deepEqual(proposal.findings, [])
  assert.deepEqual(checkValues(proposal), ['1/8', '1/8'])

  const blocked = await confirmPlanScale(validConfirmation(proposal, {
    selectedDimensionId,
    correctedText: "76'-0\"",
  }))
  assert.equal('digest' in blocked, false)
  assert.deepEqual(findingCodes(blocked), ['scale-title-conflict'])
  assert.ok(blocked.findings[0].message.includes('1/16'))
  assert.ok(blocked.findings[0].message.includes('1/8'))

  const confirmed = await confirmPlanScale(validConfirmation(proposal, {
    selectedDimensionId,
    correctedText: "76'-0\"",
    conflictResolution: {
      findingCodes: ['scale-title-conflict'],
      action: 'use-corrected-dimension',
      note: 'Reviewed the corrected 76-foot exterior dimension against the retained 1/8 title hint; the corrected 1/16 value is intentional.',
    },
  }))
  assert.equal(confirmed.correctedText, "76'-0\"")
  assert.deepEqual(confirmed.findings, blocked.findings)
  assert.deepEqual(checkValues(confirmed), ['1/16', '1/8'])
  assert.deepEqual(confirmed.checks.map(check => check.state), ['agrees', 'conflicts'])
  assert.deepEqual(confirmed.conflictResolution.findingCodes, ['scale-title-conflict'])
  assert.equal(confirmed.proposalDigest, original.digest)
  assert.deepEqual(proposal, original)
  assert.deepEqual(checkValues(proposal), ['1/8', '1/8'])
})

test('a correction that creates a dimension conflict requires resolution against the other dimension', async () => {
  const extraction = await scaleDrawingExtraction({ dimensions: [
    { text: "38'-0\"", measuredPt: '342' },
    { text: "20'-0\"", measuredPt: '180' },
  ] })
  const proposal = await proposePlanScale({ extraction, titleHints: [] })
  const selectedDimensionId = proposal.dimensions.find(dimension => dimension.feet.numerator === '38').id
  assert.deepEqual(proposal.findings, [])

  const blocked = await confirmPlanScale(validConfirmation(proposal, {
    selectedDimensionId,
    correctedText: "76'-0\"",
  }))
  assert.equal('digest' in blocked, false)
  assert.deepEqual(findingCodes(blocked), ['scale-dimension-conflict'])
  assert.ok(blocked.findings[0].message.includes('1/16'))
  assert.ok(blocked.findings[0].message.includes('1/8'))

  const confirmed = await confirmPlanScale(validConfirmation(proposal, {
    selectedDimensionId,
    correctedText: "76'-0\"",
    conflictResolution: {
      findingCodes: ['scale-dimension-conflict'],
      action: 'use-corrected-dimension',
      note: 'Reviewed the corrected exterior dimension and retained the unchanged second dimension as conflicting evidence.',
    },
  }))
  assert.deepEqual(confirmed.findings, blocked.findings)
  assert.deepEqual(checkValues(confirmed).sort(), ['1/16', '1/8'])
  assert.deepEqual(proposal.checks.map(check => check.paperInchesPerPlanFoot), [fraction(1, 8), fraction(1, 8)])
})

test('dimension and title conflicts remain visible when no exterior candidate exists', async () => {
  const titleExtraction = await exteriorDimensionExtraction({ text: "10'-0\"", measuredPt: '90', exterior: false })
  const titleProposal = await proposePlanScale({ extraction: titleExtraction, titleHints: ['1/4" = 1\'-0"'] })
  assert.deepEqual(findingCodes(titleProposal).sort(), ['scale-exterior-unresolved', 'scale-title-conflict'])
  assert.ok(checkValues(titleProposal).includes('1/8'))
  assert.ok(checkValues(titleProposal).includes('1/4'))

  const dimensionExtraction = await scaleDrawingExtraction({ dimensions: [
    { text: "10'-0\"", measuredPt: '90', exterior: false },
    { text: "20'-0\"", measuredPt: '90', exterior: false, slot: 1 },
  ] })
  const dimensionProposal = await proposePlanScale({ extraction: dimensionExtraction, titleHints: [] })
  assert.deepEqual(findingCodes(dimensionProposal).sort(), ['scale-dimension-conflict', 'scale-exterior-unresolved'])
  assert.ok(checkValues(dimensionProposal).includes('1/8'))
  assert.ok(checkValues(dimensionProposal).includes('1/16'))
})

test('malformed corrections, absent explicit candidate, actor, or timestamp fail closed', async () => {
  const extraction = await exteriorDimensionExtraction({ text: "38'-0\"", measuredPt: '342' })
  const proposal = await proposePlanScale({ extraction, titleHints: [] })
  const selectedDimensionId = proposal.dimensions[0].id
  const malformed = await confirmPlanScale(validConfirmation(proposal, {
    selectedDimensionId,
    correctedText: 'not a measured length',
  }))
  assert.ok(malformed.findings.some(finding => finding.code === 'scale-correction-invalid'))
  for (const overrides of [
    { selectedDimensionId: '' },
    { selectedDimensionId, confirmedBy: ' ' },
    { selectedDimensionId, confirmedAt: '' },
    { selectedDimensionId, confirmedAt: 'not-a-time' },
    { selectedDimensionId, confirmedAt: '2027-02-30T12:00:00.000Z' },
    { selectedDimensionId, confirmedAt: '2028-02-30T12:00:00.000Z' },
  ]) {
    const result = await confirmPlanScale(validConfirmation(proposal, overrides))
    assert.equal('digest' in result, false)
    assert.ok(result.findings.length > 0)
  }
  const leapDay = await confirmPlanScale(validConfirmation(proposal, {
    selectedDimensionId,
    confirmedAt: '2028-02-29T12:00:00.000Z',
  }))
  assert.equal(leapDay.confirmedAt, '2028-02-29T12:00:00.000Z')
})

test('source-byte changes change proposal identity while actor and time never enter detection IDs', async () => {
  const firstExtraction = await exteriorDimensionExtraction({ notes: ['SYNTHETIC REVISION A'] })
  const secondExtraction = await exteriorDimensionExtraction({ notes: ['SYNTHETIC REVISION B'] })
  assert.notEqual(firstExtraction.source.sha256, secondExtraction.source.sha256)
  const first = await proposePlanScale({ extraction: firstExtraction, titleHints: [] })
  const repeated = await proposePlanScale({ extraction: firstExtraction, titleHints: [] })
  const second = await proposePlanScale({ extraction: secondExtraction, titleHints: [] })
  assert.equal(first.digest, repeated.digest)
  assert.notEqual(first.digest, second.digest)
  assert.notEqual(first.dimensions[0].id, second.dimensions[0].id)
  const detectionId = first.dimensions[0].id
  const confirmedA = await confirmPlanScale(validConfirmation(first, {
    confirmedBy: 'ACTOR-DETECTION-NEVER-A',
    confirmedAt: '2026-12-20T12:00:00.000Z',
  }))
  const confirmedB = await confirmPlanScale(validConfirmation(first, {
    confirmedBy: 'ACTOR-DETECTION-NEVER-B',
    confirmedAt: '2027-01-01T00:00:00.000Z',
  }))
  assert.equal(first.dimensions[0].id, detectionId)
  assert.equal(confirmedA.selectedDimensionId, detectionId)
  assert.equal(confirmedB.selectedDimensionId, detectionId)
  assert.notEqual(confirmedA.digest, confirmedB.digest)
  assert.equal(JSON.stringify(first).includes('ACTOR-DETECTION-NEVER'), false)
})

test('proposal tampering and action/correction mismatches cannot be confirmed', async () => {
  const extraction = await exteriorDimensionExtraction({ text: "38'-0\"", measuredPt: '342' })
  const proposal = await proposePlanScale({ extraction, titleHints: ['1/4" = 1\'-0"'] })
  const selectedDimensionId = proposal.dimensions[0].id
  const tampered = await confirmPlanScale(validConfirmation({ ...proposal, digest: '0'.repeat(64) }, {
    selectedDimensionId,
    conflictResolution: {
      findingCodes: ['scale-title-conflict'],
      action: 'use-selected-dimension',
      note: 'A valid resolution cannot authenticate altered proposal bytes.',
    },
  }))
  assert.ok(tampered.findings.some(finding => finding.code === 'scale-proposal-digest'))
  const mismatch = await confirmPlanScale(validConfirmation(proposal, {
    selectedDimensionId,
    correctedText: "76'-0\"",
    conflictResolution: {
      findingCodes: ['scale-title-conflict'],
      action: 'use-selected-dimension',
      note: 'The action must agree with the requested correction.',
    },
  }))
  assert.ok(mismatch.findings.some(finding => finding.code === 'scale-conflict-resolution-invalid'))
})

test('legacy unconfirmed floor scales remain unavailable and unchanged', () => {
  const project = makeProject('Synthetic legacy control')
  const floor = project.floors[0]
  floor.scale = { a: { x: 0, y: 0 }, b: { x: 10, y: 0 }, feet: 3.19, confirmed: false }
  const before = structuredClone(floor.scale)
  assert.equal(lengthFeet(floor, [{ x: 0, y: 0 }, { x: 10, y: 0 }]), null)
  assert.deepEqual(floor.scale, before)
})
