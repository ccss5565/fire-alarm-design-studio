import { defineConfig } from 'vite'
import { execFileSync } from 'node:child_process'
import pkg from './package.json' with { type: 'json' }
export default defineConfig({
  define: {
    __VERSION__: JSON.stringify(pkg.version),
    __BUILD__: JSON.stringify(
      process.env.GITHUB_SHA?.slice(0, 7) ||
        execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim() + '-local',
    ),
  },
})
