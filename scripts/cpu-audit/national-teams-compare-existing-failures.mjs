import { readFileSync, readdirSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

// Recheck the existing static-source failures against the saved pre-audit lib
// snapshot and the pre-audit detail-page orchestration. No production I/O.
const reference = path.resolve('.cache/cpu-audit/national-teams-before')
const proof = path.resolve('docs/performance/equipes-nationales-2026-12-07')
const log = readFileSync(path.join(proof, 'unit-tests.log'), 'utf8')
const files = [...new Set([...log.matchAll(/^test at (tests[\\/]unit[\\/][^:]+):/gm)].map(match => match[1].replaceAll('\\', '/')))]
if (!files.length) throw Error('No failed unit test files found')
function copySources(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name)
    if (entry.isDirectory()) copySources(file)
    else if (/\.(?:ts|tsx|css|mjs)$/.test(file)) {
      const target = path.join(reference, file)
      mkdirSync(path.dirname(target), { recursive: true }); copyFileSync(file, target)
    }
  }
}
for (const directory of ['app', 'components', 'tests/unit', 'scripts/cpu-audit']) copySources(directory)
const pageFile = path.join(reference, 'app/dashboard/equipes-nationales/[id]/page.tsx')
const page = readFileSync(pageFile, 'utf8')
  .replace('  getNationalTeamDetailSelections,', '  getCampaignSelections,')
  .replace('  const teamSelectionsPromise = getTeamSelections(id, { fresh: true })\n  const campaignsPromise = getNationalTeamCampaigns(id, { fresh: true })\n', '')
  .replace('    teamSelectionsPromise,', '    getTeamSelections(id, { fresh: true }),')
  .replace('    campaignsPromise,', '    getNationalTeamCampaigns(id, { fresh: true }),')
  .replace('getNationalTeamDetailSelections(id, { teamSelections: teamSelectionsPromise, campaigns: campaignsPromise })', 'getCampaignSelections(id, { fresh: true })')
  .replace('{ fresh: true, staffOnly: true }', '{ fresh: true }')
  .replace('getMemberActorLabels(staffRows, { requestedOnly: true })', 'getMemberActorLabels(staffRows)')
writeFileSync(pageFile, page)
const result = spawnSync(process.execPath, ['--experimental-vm-modules', '--test', ...files], { cwd: reference, encoding: 'utf8', windowsHide: true, maxBuffer: 10 * 1024 * 1024 })
if (result.error) throw result.error
writeFileSync(path.join(proof, 'baseline-existing-failures.log'), result.stdout + result.stderr)
const names = text => [...text.matchAll(/^✖ (.+) \([\d.]+ms\)/gm)].map(match => match[1])
const expected = [...new Set(names(log))], observed = [...new Set(names(result.stdout))]
const comparison = { createdAt: new Date().toISOString(), method: 'saved pre-audit lib snapshot; detail-page orchestration restored; unchanged app/components sources copied; only failed unit test files rerun', expectedFailures: expected, baselineFailures: observed, sameFailures: JSON.stringify(expected.sort()) === JSON.stringify(observed.sort()), baselineExitCode: result.status, testFiles: files }
writeFileSync(path.join(proof, 'existing-failures.json'), JSON.stringify(comparison, null, 2) + '\n')
console.log(JSON.stringify({ sameFailures: comparison.sameFailures, currentFailures: expected.length, baselineFailures: observed.length }))
if (!comparison.sameFailures) process.exitCode = 1
