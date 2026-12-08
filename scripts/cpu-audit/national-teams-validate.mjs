import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const proof = path.resolve('docs/performance/equipes-nationales-2026-12-07')
mkdirSync(proof, { recursive: true })
const commands = [
  ['cpu', ['--experimental-vm-modules', '--test', 'tests/cpu/*.test.mjs']],
  ['unit', ['--experimental-vm-modules', '--test', 'tests/unit/*.test.ts']],
  ['typescript', ['node_modules/typescript/bin/tsc', '--noEmit', '--incremental', 'false']],
  ['eslint', ['node_modules/eslint/bin/eslint.js', 'lib/equipes-nationales/data.ts', 'lib/equipes-nationales/dashboard.ts', 'lib/equipes-nationales/campaign-counts.ts', 'app/dashboard/equipes-nationales/[id]/page.tsx', 'components/dashboard/national-team-campaigns.tsx']],
]
const results = []
for (const [name, args] of commands) {
  const start = Date.now()
  const result = spawnSync(process.execPath, args, { encoding: 'utf8', windowsHide: true, maxBuffer: 20 * 1024 * 1024 })
  if (result.error) throw result.error
  const log = result.stdout + result.stderr
  const logName = name === 'cpu' || name === 'unit' ? `${name}-tests.log` : `${name}.log`
  writeFileSync(path.join(proof, logName), log)
  const summary = { name, command: `node ${args.join(' ')}`, exitCode: result.status, elapsedMs: Date.now() - start, log: logName }
  for (const key of ['tests', 'pass', 'fail']) {
    const match = log.match(new RegExp(`(?:ℹ|#) ${key} (\\d+)`))
    if (match) summary[key] = Number(match[1])
  }
  results.push(summary); console.log(JSON.stringify(summary))
}
writeFileSync(path.join(proof, 'validation.json'), JSON.stringify({ createdAt: new Date().toISOString(), node: process.version, results }, null, 2) + '\n')
if (results.some(row => row.exitCode !== 0)) process.exitCode = 1
