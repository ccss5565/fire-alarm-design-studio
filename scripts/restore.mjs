import { restore } from '../server/archives.ts'
import { resolve } from 'node:path'
const [file, key, directory] = process.argv.slice(2)
if (!directory) throw Error('Provide archive, recovery key file and a NEW directory.')
await restore(resolve(file), resolve(key), resolve(directory))
console.log(
  'Verified project database restored to a new profile. Start an isolated local instance and enroll a new administrator.',
)
