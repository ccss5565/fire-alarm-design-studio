type Cleanup = { after(callback: () => Promise<void>): void }
export function harness(cleanup: Cleanup): Promise<any>
export function commitSyntheticGeneration(
  cleanup: Cleanup,
  comparison?: import('../../shared/generation.ts').GenerationIntent['comparison'],
): Promise<any>
