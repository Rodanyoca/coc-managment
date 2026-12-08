import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { nationalTeamsFixture } from './national-teams-fixture.mjs'
import { loadServerModule } from './module-harness.mjs'

const [baselineRoot, candidateRoot = process.cwd(), output, subset] = process.argv.slice(2)
if (!baselineRoot || !output) throw Error('Usage: node --experimental-vm-modules SCRIPT BASELINE_ROOT CANDIDATE_ROOT OUTPUT.json')
if (subset && subset !== 'dashboard') throw Error('Only supported subset: dashboard')
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
const results = {
  environment: { node: process.version, platform: process.platform, createdAt: new Date().toISOString(), metric: 'process.cpuUsage user+system; not production Active CPU or latency', network: 'offline; actual domain modules and Sheets adapter; Google SDK transport mocked; no credentials', rounds: 5, warmups: 2, sampleMinElapsedMs: 80, order: 'AB/BA alternating', serialization: 'outside CPU timing; measured separately as UTF-8 JSON bytes' },
  sourceHashes: {}, scenarios: [], concurrency: [], campaignCounts: [],
}
for (const file of ['lib/equipes-nationales/data.ts', 'lib/equipes-nationales/dashboard.ts']) {
  results.sourceHashes[file] = Object.fromEntries([['baseline', baselineRoot], ['candidate', candidateRoot]].map(([label, root]) => [label, createHash('sha256').update(readFileSync(path.resolve(root, file))).digest('hex')]))
}
async function sample(fixture, scenario) {
  const start = performance.now(), cpu = process.cpuUsage(); let iterations = 0
  do { fixture.reset(); await fixture.invoke(scenario); iterations++ } while (iterations < 2 || performance.now() - start < 80)
  const used = process.cpuUsage(cpu)
  return { cpuMs: (used.user + used.system) / 1000 / iterations, elapsedMs: (performance.now() - start) / iterations, iterations }
}
for (const count of [100, 1000, 10000]) {
  const fixtures = [await nationalTeamsFixture(baselineRoot, count), await nationalTeamsFixture(candidateRoot, count)]
  for (const scenario of (subset ? ['dashboard'] : ['list', 'team', 'missing-team', 'campaigns', 'roster', 'members', 'actor-members', 'mobilizations', 'summary', 'dashboard', 'detail'])) {
    const outputs = [], io = [], payloadBytes = []
    for (const fixture of fixtures) {
      fixture.reset(true); const value = await fixture.invoke(scenario)
      payloadBytes.push(Buffer.byteLength(JSON.stringify(value) ?? 'undefined'))
      outputs.push(JSON.stringify(fixture.displayValue(scenario, value)) ?? 'undefined'); const cold = fixture.metrics()
      fixture.reset(); await fixture.invoke(scenario); io.push({ cold, warm: fixture.metrics() })
    }
    assert.equal(outputs[1], outputs[0], `Output changed: ${scenario}/${count}`)
    for (const fixture of fixtures) for (let i = 0; i < 2; i++) await fixture.invoke(scenario)
    const samples = [[], []]
    for (let round = 0; round < 5; round++) for (const index of round % 2 ? [1, 0] : [0, 1]) samples[index].push(await sample(fixtures[index], scenario))
    const row = { scenario, rowsPerSource: count, equivalent: true, equivalence: scenario === 'detail' ? 'all displayed data and requested staff labels; unrelated actor labels intentionally omitted' : 'complete JSON output', baseline: { medianCpuMs: median(samples[0].map(s => s.cpuMs)), responseBytes: payloadBytes[0], ...io[0] }, candidate: { medianCpuMs: median(samples[1].map(s => s.cpuMs)), responseBytes: payloadBytes[1], ...io[1] }, samples }
    row.cpuReductionPercent = (1 - row.candidate.medianCpuMs / row.baseline.medianCpuMs) * 100
    results.scenarios.push(row)
    console.log(JSON.stringify({ scenario, count, baselineCpuMs: row.baseline.medianCpuMs, candidateCpuMs: row.candidate.medianCpuMs, reduction: Math.round(row.cpuReductionPercent), coldReads: [io[0].cold.googleReadRequests, io[1].cold.googleReadRequests] }))
  }
}
for (const concurrent of [1, 8, 16]) {
  for (const scenario of (subset ? ['dashboard'] : ['list', 'detail', 'members', 'dashboard'])) {
    const row = { scenario, concurrent, rowsPerSource: 1000 }
    const outputs = []
    for (const [label, root] of [['baseline', baselineRoot], ['candidate', candidateRoot]]) {
      const fixture = await nationalTeamsFixture(root, 1000); fixture.reset(true)
      const start = performance.now(), cpu = process.cpuUsage()
      const values = await Promise.all(Array.from({ length: concurrent }, () => fixture.invoke(scenario)))
      const used = process.cpuUsage(cpu)
      assert.ok(values.every(value => JSON.stringify(value) === JSON.stringify(values[0])))
      assert.equal(fixture.raw.state.writes.length, 0)
      outputs.push(JSON.stringify(fixture.displayValue(scenario, values[0])))
      row[label] = { cpuMs: (used.user + used.system) / 1000, elapsedMs: performance.now() - start, ...fixture.metrics() }
    }
    assert.equal(outputs[1], outputs[0], `Concurrent output changed: ${scenario}/${concurrent}`)
    results.concurrency.push(row)
  }
}
if (!subset) {
const { countCampaignAssignments } = await loadServerModule(candidateRoot, 'lib/equipes-nationales/campaign-counts.ts', {})
const legacyCounts = (campaigns, athletes, staff) => {
  const result = new Map()
  for (const campaign of campaigns) {
    const athleteCount = athletes.filter(item => item.id_campagne === campaign.id_campagne && item.id_statut_selection !== 'RETIRE').length
    const staffCount = staff.filter(item => item.id_campagne === campaign.id_campagne).length
    result.set(campaign.id_campagne, { athletes: athleteCount, staff: staffCount, total: athleteCount + staffCount })
  }
  return result
}
for (const count of [100, 1000, 10000]) {
  const campaigns = Array.from({ length: count / 10 }, (_, i) => ({ id_campagne: `CAM${i}` }))
  const athletes = Array.from({ length: count }, (_, i) => ({ id_campagne: `CAM${i % campaigns.length}`, id_statut_selection: i % 3 ? 'SELECTIONNE' : 'RETIRE' }))
  const staff = Array.from({ length: count }, (_, i) => ({ id_campagne: `CAM${i % campaigns.length}` }))
  assert.equal(JSON.stringify([...countCampaignAssignments(campaigns, athletes, staff)]), JSON.stringify([...legacyCounts(campaigns, athletes, staff)]))
  const samples = [[], []]
  for (let round = 0; round < 5; round++) for (const index of round % 2 ? [1, 0] : [0, 1]) {
    const fn = [legacyCounts, countCampaignAssignments][index]
    const start = performance.now(), cpu = process.cpuUsage(); let iterations = 0
    do { fn(campaigns, athletes, staff); iterations++ } while (iterations < 2 || performance.now() - start < 80)
    const used = process.cpuUsage(cpu)
    samples[index].push({ cpuMs: (used.user + used.system) / 1000 / iterations, iterations })
  }
  results.campaignCounts.push({ assignmentsPerFamily: count, campaigns: campaigns.length, equivalent: true, baselineAlgorithm: 'previous useMemo body from national-team-campaigns.tsx; excludes React rendering', baselineCpuMs: median(samples[0].map(s => s.cpuMs)), candidateCpuMs: median(samples[1].map(s => s.cpuMs)), samples })
}
}
mkdirSync(path.dirname(output), { recursive: true })
writeFileSync(output, JSON.stringify(results, null, 2) + '\n')
