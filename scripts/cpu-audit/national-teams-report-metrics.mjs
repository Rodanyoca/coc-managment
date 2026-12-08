import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

const directory = 'docs/performance/equipes-nationales-2026-12-07'
const result = JSON.parse(readFileSync(`${directory}/benchmark.json`, 'utf8'))
const reportPath = 'docs/performance/rapport-equipes-nationales-2026-12-07.md'
if (process.argv[2]) {
  const rerun = JSON.parse(readFileSync(process.argv[2], 'utf8'))
  assert.equal(rerun.scenarios.length, 3)
  assert.equal(rerun.concurrency.length, 3)
  assert.ok(rerun.scenarios.every(row => row.scenario === 'dashboard' && row.equivalent))
  assert.deepEqual(rerun.sourceHashes['lib/equipes-nationales/data.ts'], result.sourceHashes['lib/equipes-nationales/data.ts'])
  result.scenarios = result.scenarios.map(row => row.scenario === 'dashboard' ? rerun.scenarios.find(item => item.rowsPerSource === row.rowsPerSource) : row)
  result.concurrency = result.concurrency.map(row => row.scenario === 'dashboard' ? rerun.concurrency.find(item => item.concurrent === row.concurrent) : row)
  result.sourceHashes['lib/equipes-nationales/dashboard.ts'] = rerun.sourceHashes['lib/equipes-nationales/dashboard.ts']
  result.environment.dashboardRerun = { createdAt: rerun.environment.createdAt, source: process.argv[2], reason: 'dashboard aggregation rewrite removed after unfavorable CPU measurements; unchanged data.ts; all other scenarios retained from the full run' }
  for (const [file, hashes] of Object.entries(result.sourceHashes)) assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'), hashes.candidate)
  writeFileSync(`${directory}/benchmark.json`, JSON.stringify(result, null, 2) + '\n')
}
for (const [file, hashes] of Object.entries(result.sourceHashes)) {
  assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'), hashes.candidate, `Benchmark is stale: ${file}`)
}
assert.equal(result.scenarios.length, 33)
assert.ok(result.scenarios.every(row => row.equivalent))
assert.equal(result.concurrency.length, 12)
const n = value => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value)
const labels = { list: 'Liste et formulaire', team: 'Délégation seule', 'missing-team': 'Délégation introuvable', campaigns: 'Campagnes', roster: 'Sélections de délégation', members: 'Membres d’une équipe', 'actor-members': 'Historique d’un acteur', mobilizations: 'Mobilisations', summary: 'Compteurs de liste', dashboard: 'Synthèse dashboard', detail: 'Données de la fiche' }
const lines = [
  '### CPU à 10 000 lignes par grande source', '',
  '| Traitement | Avant, ms CPU | Après, ms CPU | Baisse observée |',
  '| --- | ---: | ---: | ---: |',
  ...result.scenarios.filter(row => row.rowsPerSource === 10000).map(row => `| ${labels[row.scenario]} | ${n(row.baseline.medianCpuMs)} | ${n(row.candidate.medianCpuMs)} | ${n(row.cpuReductionPercent)} % |`), '',
  'Une baisse négative indique une hausse mesurée. Les 33 comparaisons conservent leurs résultats métier : JSON complet pour 30 cas ; données affichées et noms demandés pour les 3 variantes de fiche. Les détails à 100 et 1 000 lignes, y compris les mesures défavorables, figurent dans le JSON.', '',
  '### Requêtes Google à froid et à chaud', '',
  '| Service / orchestration | Avant, requêtes / plages à froid | Après, requêtes / plages à froid | Avant → après, requêtes à chaud |',
  '| --- | ---: | ---: | ---: |',
  ...result.scenarios.filter(row => row.rowsPerSource === 10000).map(row => `| ${labels[row.scenario]} | ${row.baseline.cold.googleReadRequests} / ${row.baseline.cold.googleRanges} | ${row.candidate.cold.googleReadRequests} / ${row.candidate.cold.googleRanges} | ${row.baseline.warm.googleReadRequests} → ${row.candidate.warm.googleReadRequests} |`), '',
  'Les en-têtes et les références sont inclus dans ces compteurs de service ; autorisation, audit, Drive et transport HTTP entrant sont exclus. Une plage n’est pas une requête. Les lectures fraîches ne sont ni servies par le cache ordinaire ni placées dans ce cache.', '',
]
const detail = result.scenarios.find(row => row.scenario === 'detail' && row.rowsPerSource === 10000)
lines.push(`À ce volume synthétique, les données JSON préparées pour la fiche passent de **${n(detail.baseline.responseBytes)} à ${n(detail.candidate.responseBytes)} octets** (${n((1 - detail.candidate.responseBytes / detail.baseline.responseBytes) * 100)} % de moins). Cette réduction correspond aux noms de personnes étrangères au staff affiché, précédemment transportés dans le dictionnaire. Ce nombre n’est pas la taille HTML/RSC réelle.`, '',
  '### Concurrence : 16 demandes, 1 000 lignes par source', '',
  '| Parcours | CPU total avant → après, ms | Requêtes Google avant → après |',
  '| --- | ---: | ---: |',
  ...result.concurrency.filter(row => row.concurrent === 16).map(row => `| ${labels[row.scenario]} | ${n(row.baseline.cpuMs)} → ${n(row.candidate.cpuMs)} | ${row.baseline.googleReadRequests} → ${row.candidate.googleReadRequests} |`), '',
  'Ces observations de concurrence sont des passages à froid uniques, pas des p95 ni des médianes de charge. La charge, le GC et le regroupement des promesses influencent ces valeurs. La limite de six lectures Sheets simultanées existante reste inchangée.', '',
  '### Calcul des compteurs dans le composant de campagnes', '',
  '| Affectations par famille / campagnes | Ancien calcul, ms CPU | Calcul indexé, ms CPU |',
  '| --- | ---: | ---: |',
  ...result.campaignCounts.map(row => `| ${n(row.assignmentsPerFamily)} / ${n(row.campaigns)} | ${n(row.baselineCpuMs)} | ${n(row.candidateCpuMs)} |`), '',
  'Résultats strictement identiques. Les coûts React, DOM et hydratation sont exclus ; les chiffres décrivent uniquement la fonction de calcul.', '',
  '### Itération de contrôle', '',
  'Les variantes ont présenté une régression sur la synthèse du dashboard. Une normalisation du type d’acteur ajoutée au filtrage sans filtre de famille a été supprimée et protégée par un test. La réécriture de l’agrégation par sport a ensuite été retirée, son gain n’étant pas établi sous concurrence. Le module de synthèse est identique à la référence ; il bénéficie seulement des changements de son chargeur de membres. Les trois volumes et les trois niveaux de concurrence de la synthèse ont été remesurés, puis intégrés aux résultats finaux avec leurs empreintes ; `data.ts` est identique entre cette reprise et le passage complet. Les autres scénarios ne dépendent pas du module de synthèse. Les mesures des variantes sont conservées dans [benchmark-intermediaire.json](equipes-nationales-2026-12-07/benchmark-intermediaire.json) et [benchmark-avant-retrait-dashboard.json](equipes-nationales-2026-12-07/benchmark-avant-retrait-dashboard.json).',
)
const report = readFileSync(reportPath, 'utf8')
assert.ok(report.includes('<!-- MEASUREMENTS:START -->'))
writeFileSync(reportPath, report.replace(/<!-- MEASUREMENTS:START -->[\s\S]*?<!-- MEASUREMENTS:END -->/, `<!-- MEASUREMENTS:START -->\n${lines.join('\n')}\n<!-- MEASUREMENTS:END -->`))
console.log(JSON.stringify({ comparedScenarios: result.scenarios.length, concurrencyCases: result.concurrency.length, report: reportPath }))
