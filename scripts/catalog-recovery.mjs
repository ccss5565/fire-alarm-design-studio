import { resolve } from 'node:path'
import { openCatalog } from '../server/catalog.ts'
import { backupCatalog, restoreCatalog } from '../server/catalogRecovery.ts'

const [command, source, destination] = process.argv.slice(2)
if (!['backup', 'restore'].includes(command) || !source || !destination) {
  throw Error('Use backup <catalog.sqlite> <new-backup-directory> or restore <verified-backup-directory> <new-restore-directory>.')
}

if (command === 'backup') {
  const store = openCatalog(resolve(source))
  try {
    await backupCatalog(store, resolve(destination))
  } finally {
    store.close()
  }
  console.log('Verified catalog backup created in a new directory.')
} else {
  await restoreCatalog(resolve(source), resolve(destination))
  console.log('Verified catalog restored to a new directory.')
}
