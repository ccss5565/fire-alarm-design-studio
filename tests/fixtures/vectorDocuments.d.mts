export type VectorTextFixture = {
  x: number
  y: number
  size: number
  value: string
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
