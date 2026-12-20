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
