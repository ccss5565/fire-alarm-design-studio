import { copyFileSync } from 'node:fs'
const files = {
  'node_modules/tesseract.js/dist/worker.min.js': 'ocr-worker.js',
  'node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js': 'ocr-core.js',
  'node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz': 'eng.traineddata.gz',
}
for (const [src, file] of Object.entries(files)) copyFileSync(src, 'dist/assets/' + file)
