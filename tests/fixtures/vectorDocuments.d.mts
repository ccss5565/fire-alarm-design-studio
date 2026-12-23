export type VectorTextFixture = {
  x: number
  y: number
  size: number
  value: string
  rotationDegrees?: 0 | 90 | 180 | 270
}

export type VectorPageFixture = {
  widthPt: number
  heightPt: number
  operators: string
  text?: VectorTextFixture[]
  rotate?: 0 | 90 | 180 | 270
}

export declare function onePageVectorPdf(page: VectorPageFixture): Uint8Array
export declare function multiPageVectorPdf(pages: VectorPageFixture[]): Uint8Array
export declare function syntheticTwoRoomPdf(options?: {
  dimensionText?: string
  titleHint?: string | null
  pageLabel?: string
}): Uint8Array
export declare function syntheticTwoRoomConflictPdf(): Uint8Array
export declare function syntheticTwoRoomMultipagePdf(): Uint8Array
export declare function encryptedVectorPdf(): Uint8Array
export declare function rectangleOperators(x: number, y: number, width: number, height: number): string
export declare function dimensionOperators(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  extension?: number,
): string
export declare function openingOperators(x: number, y: number, width: number): string

export type ScaleDimensionFixture = {
  text: string
  measuredPt: string
  angle?: 0 | 90
  exterior?: boolean
  slot?: number
}

export declare function scaleDrawingExtraction(input: {
  dimensions: ScaleDimensionFixture[]
  envelope?: boolean
  notes?: string[]
  sheetBorder?: boolean
  additionalRectangles?: { x: number; y: number; width: number; height: number }[]
}): Promise<import('../../shared/vectorPlan.ts').VectorExtraction>

export declare function exteriorDimensionExtraction(options?: Partial<ScaleDimensionFixture> & {
  envelope?: boolean
  notes?: string[]
}): Promise<import('../../shared/vectorPlan.ts').VectorExtraction>

export type RoomFixturePoint = [number, number]
export type RoomFixtureTransform = {
  scale?: number
  rotateDegrees?: 0 | 90 | 180 | 270
  translate?: [number, number]
}
export type RoomFixturePath = {
  points: RoomFixturePoint[]
  close?: boolean
  commands?: (
    | { op: 'move' | 'line'; to: RoomFixturePoint }
    | { op: 'curve'; c1: RoomFixturePoint; c2: RoomFixturePoint; to: RoomFixturePoint }
    | { op: 'close' }
  )[]
}
export declare function roomDrawingExtraction(input: {
  paths: RoomFixturePath[]
  text?: VectorTextFixture[]
  widthPt?: number
  heightPt?: number
  transform?: RoomFixtureTransform
  reverseSource?: boolean
}): Promise<import('../../shared/vectorPlan.ts').VectorExtraction>
export declare function twoRoomPlanExtraction(options?: {
  leftLabel?: string
  rightLabel?: string
  sharedWallDoor?: boolean
  leftWindow?: boolean
  transform?: RoomFixtureTransform
  reverseSource?: boolean
  widthPt?: number
  heightPt?: number
}): Promise<import('../../shared/vectorPlan.ts').VectorExtraction>
export declare function bedroomBathPlanExtraction(options?: {
  leftLabel?: string | null
  rightLabel?: string | null
  leftWindow?: boolean
  closet?: boolean
  transform?: RoomFixtureTransform
  reverseSource?: boolean
  widthPt?: number
  heightPt?: number
}): Promise<import('../../shared/vectorPlan.ts').VectorExtraction>

export function syntheticVectorDocument(): {
  bytes: Uint8Array
  sourceId: string
  filename: string
  page: number
}
export function independentPlans(): {
  label: string
  variants: {
    name: string
    label: string
    bytes: Uint8Array
    left: number
    top: number
    right: number
    bottom: number
    panel: { x: number; y: number }
  }[]
}[]
