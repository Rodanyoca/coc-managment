import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { federationsActorsFixture } from './federations-actors-fixture.mjs'

const [baselineRoot, candidateRoot = process.cwd(), output] = process.argv.slice(2)
if (!baselineRoot || !output) throw Error('Usage: node --experimental-vm-modules SCRIPT BASELINE_ROOT CANDIDATE_ROOT OUTPUT.json')
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
const results = { environment: { node: process.version, platform: process.platform, date: new Date().toISOString(), network: 'offline mocked Google; actual Sheets parser/cache and domain modules; no real credentials', metric: 'process.cpuUsage user+system; not Vercel Active CPU or production latency', rounds: 5, warmups: 2, sampleMinElapsedMs: 80, order: 'AB/BA alternating' }, scenarios: [], concurrency: [] }
const sources = ['lib/federations/structure.ts', 'lib/federations/data.ts', 'lib/federations/creation.ts', 'lib/federations/creation-model.ts', 'lib/federations/entity-contacts.ts', 'lib/acteurs/autres-data.ts', 'lib/acteurs/official-affiliations.ts', 'lib/acteurs/dashboard.ts']
results.sourceHashes = Object.fromEntries(sources.map(file => [file, Object.fromEntries([['baseline', baselineRoot], ['candidate', candidateRoot]].map(([label, root]) => [label, createHash('sha256').update(readFileSync(path.resolve(root, file))).digest('hex')]))]))
async function sample(fixture, scenario) {
  const start = performance.now(), cpu = process.cpuUsage(); let iterations = 0
  do { fixture.reset(); await fixture.invoke(scenario); iterations++ } while (iterations < 2 || performance.now() - start < 80)
  const used = process.cpuUsage(cpu)
  return { cpuMs: (used.user + used.system) / 1000 / iterations, elapsedMs: (performance.now() - start) / iterations, iterations }
}
for (const count of [100, 1000, 10000]) {
  const fixtures = [await federationsActorsFixture(baselineRoot, count), await federationsActorsFixture(candidateRoot, count)]
  for (const scenario of ['federation-list', 'federation-structure', 'other-actor-detail', 'other-actor-missing', 'official-affiliations', 'actors-summary', 'federation-contacts']) {
    const responses = [], io = []
    for (const fixture of fixtures) {
      fixture.reset(true); const value = await fixture.invoke(scenario); responses.push(JSON.stringify(value)); const cold = fixture.metrics()
      fixture.reset(); await fixture.invoke(scenario); io.push({ cold, warm: fixture.metrics() })
    }
    assert.equal(responses[1], responses[0], `Output changed: ${scenario}/${count}`)
    for (const fixture of fixtures) for (let n = 0; n < 2; n++) await fixture.invoke(scenario)
    const samples = [[], []]
    for (let round = 0; round < 5; round++) for (const index of round % 2 ? [1, 0] : [0, 1]) samples[index].push(await sample(fixtures[index], scenario))
    const row = { scenario, rowsPerSource: count, equivalent: true, responseBytes: Buffer.byteLength(responses[0]), baseline: { medianCpuMs: median(samples[0].map(s => s.cpuMs)), ...io[0] }, candidate: { medianCpuMs: median(samples[1].map(s => s.cpuMs)), ...io[1] }, samples }
    row.cpuReductionPercent = (1 - row.candidate.medianCpuMs / row.baseline.medianCpuMs) * 100
    results.scenarios.push(row)
    console.log(JSON.stringify({ scenario, count, baselineCpuMs: row.baseline.medianCpuMs, candidateCpuMs: row.candidate.medianCpuMs, reduction: Math.round(row.cpuReductionPercent), coldReads: [io[0].cold.googleReadRequests, io[1].cold.googleReadRequests] }))
  }
}
results.contactDisplay = []
for (const count of [100, 1000, 10000]) {
  const row = { rowsPerSource: count }, outputs = []
  for (const [label, root] of [['baseline', baselineRoot], ['candidate', candidateRoot]]) {
    const fixture = await federationsActorsFixture(root, count); fixture.reset(true)
    const value = await fixture.invoke('federation-contacts-display'); outputs.push(value)
    row[label] = { responseBytes: Buffer.byteLength(JSON.stringify(value)), ...fixture.metrics() }
  }
  assert.equal(JSON.stringify(outputs[1].contacts), JSON.stringify(outputs[0].contacts))
  assert.equal(JSON.stringify(outputs[1].types), JSON.stringify(outputs[0].types))
  results.contactDisplay.push(row)
}
for (const concurrent of [1, 8, 16]) {
  for (const scenario of ['federation-structure', 'other-actor-detail', 'official-affiliations', 'federation-contacts-display']) {
    const row = { scenario, concurrent, rowsPerSource: 1000 }
    for (const [label, root] of [['baseline', baselineRoot], ['candidate', candidateRoot]]) {
      const fixture = await federationsActorsFixture(root, 1000); fixture.reset(true)
      const start = performance.now(), cpu = process.cpuUsage()
      const values = await Promise.all(Array.from({ length: concurrent }, () => fixture.invoke(scenario)))
      const used = process.cpuUsage(cpu)
      assert(values.every(value => JSON.stringify(value) === JSON.stringify(values[0])))
      assert.equal(fixture.raw.state.writes.length, 0)
      row[label] = { cpuMs: (used.user + used.system) / 1000, elapsedMs: performance.now() - start, ...fixture.metrics() }
    }
    results.concurrency.push(row)
  }
}
writeFileSync(output, JSON.stringify(results, null, 2) + '\n')
