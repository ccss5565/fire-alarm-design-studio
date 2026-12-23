export type OwnerSampleSet = {
  directory: string
  sourcePath: string
  targetPath: string
  logoPath: string
  sourceSha256: 'ded6edbf49f1734a190767671f28c016a23b96eb5435e937127fe2f773668be8'
  targetSha256: '50af13646875fb3bdbc51ff7b064c3dee5fbedd9f76dbd8e03f204f9515d8aaa'
  logoSha256: '0c8bc8dbc68cc1d9dd5163669071c38eca42fedceb7da9af6a7ec7e512012468'
}
export function loadOwnerSamples(environment?: NodeJS.ProcessEnv): Promise<
  OwnerSampleSet & {
    source: Buffer
    target: Buffer
    logo: Buffer
  }
>
export function assertProductionHasNoOwnerFixtures(files: { path: string; text: string }[]): void
