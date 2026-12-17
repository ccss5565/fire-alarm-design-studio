import { projectSchema, type Project } from './design.ts'
import {
  sealSurveyDevice,
  sealSurveyPathway,
  surveyDigest,
  surveySchema,
  type Survey,
  type SurveyDeviceRecord,
  type SurveyIntent,
  type SurveyPathwayRecord,
} from './survey.ts'

export async function buildSurveyAcceptance(
  currentProject: Project,
  baseRevision: number,
  additions: { devices?: SurveyDeviceRecord[]; pathways?: SurveyPathwayRecord[] },
): Promise<{ project: Project; intent: SurveyIntent }> {
  if (!Number.isSafeInteger(baseRevision) || baseRevision < 1) {
    throw new Error('A positive base revision is required.')
  }
  const project = projectSchema.parse(currentProject)
  const devices = additions.devices ?? []
  const pathways = additions.pathways ?? []
  if (!devices.length && !pathways.length) {
    throw new Error('A survey acceptance requires at least one record.')
  }
  const floors = new Map(project.floors.map((floor) => [floor.id, floor]))
  for (const record of [...devices, ...pathways]) {
    if (!floors.has(record.floorId)) throw new Error('A survey record floor is not present in the project.')
    if (record.baseRevision !== baseRevision) {
      throw new Error('A survey record base revision does not match this acceptance.')
    }
  }
  const existing = surveySchema.parse(project.survey ?? { devices: [], pathways: [] })
  const priorIds = new Set(
    [...existing.devices, ...existing.pathways].map((envelope) => envelope.content.recordId),
  )
  for (const record of [...devices, ...pathways]) {
    if (record.supersedes !== null && !priorIds.has(record.supersedes)) {
      throw new Error('A survey record supersedes a record that is not in the project.')
    }
  }
  const next: Survey = surveySchema.parse({
    devices: [...existing.devices, ...(await Promise.all(devices.map(sealSurveyDevice)))],
    pathways: [...existing.pathways, ...(await Promise.all(pathways.map(sealSurveyPathway)))],
  })
  return {
    project: projectSchema.parse({ ...project, survey: next }),
    intent: { baseRevision, surveyDigest: await surveyDigest(next) },
  }
}
