import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const output = process.argv[2]
if (!output) throw Error('Usage: node SCRIPT OUTPUT.json')
const routes = []
function visit(directory, block) {
  for (const item of readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, item.name)
    if (item.isDirectory()) visit(file, block)
    else if (item.name === 'route.ts') {
      const source = readFileSync(file, 'utf8')
      routes.push({ block, path: '/' + path.relative('app', path.dirname(file)).replaceAll('\\', '/'), methods: [...source.matchAll(/export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g)].map(match => match[1]) })
    }
  }
}
visit('app/api/federations', 'Fédérations')
for (const family of ['athletes', 'coachs', 'arbitres', 'officiels', 'medecins', 'autres']) visit('app/api/' + family, 'Acteurs')
const report = { createdAt: new Date().toISOString(), source: 'static route files, not traffic or live requests', routes, counts: { routeFiles: routes.length, exportedMethods: routes.reduce((sum, item) => sum + item.methods.length, 0) }, sharedReadEndpoints: ['/api/federations/contacts?entityId=...&mode=display', '/api/activites/acteurs/[id]', '/api/equipes-nationales/acteurs/[id]', '/api/upload-media'], invariants: ['No auth/proxy/cache-invalidation changes', 'Google writes mocked only in tests', 'Client filters/pagination are local, not server-side pagination', 'No polling or infrastructure added'] }
writeFileSync(output, JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report.counts))
