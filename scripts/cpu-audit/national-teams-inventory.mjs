import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'

const output = process.argv[2]
if (!output) throw Error('Usage: node SCRIPT OUTPUT.json')
const routes = [], clients = []
function visit(directory, callback) {
  for (const item of readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, item.name)
    if (item.isDirectory()) visit(file, callback)
    else callback(file)
  }
}
visit('app/api/equipes-nationales', file => {
  if (path.basename(file) !== 'route.ts') return
  const source = readFileSync(file, 'utf8')
  routes.push({ path: '/' + path.relative('app', path.dirname(file)).replaceAll('\\', '/'), methods: [...source.matchAll(/export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g)].map(match => match[1]) })
})
for (const file of ['app/dashboard/equipes-nationales/teams-client.tsx', 'app/dashboard/equipes-nationales/[id]/team-detail-client.tsx', ...['national-team-form', 'national-team-campaigns', 'team-selections', 'campaign-selections'].map(name => `components/dashboard/${name}.tsx`)]) {
  const source = readFileSync(file, 'utf8')
  clients.push({ file, apiCalls: [...source.matchAll(/apiFetch\(([^\n]+)/g)].map(match => match[1].trim()), refreshSites: [...source.matchAll(/router\.refresh\(/g)].length, automaticPolling: /setInterval\(/.test(source) })
}
const report = { createdAt: new Date().toISOString(), source: 'static inventory; not network traffic', routes, clients, counts: { routeFiles: routes.length, methods: routes.reduce((n, row) => n + row.methods.length, 0) }, deferredSections: ['GET /api/equipes-nationales/[id]/engagements', 'GET /api/equipes-nationales/[id]/documents'], sharedBoundaries: ['Google Sheets raw cache and invalidation', 'Authorization AUT-SPT / AUT-ADM', 'Sport mutation audit / duplicate check', 'Competitions engagements API', 'Actors options and labels', 'Private documents / Google Drive'], exclusionsFromCpuTiming: ['Next.js rendering and hydration', 'browser DOM', 'authorization and audit I/O', 'Google SDK HTTP parsing and actual latency', 'Drive calls and uploads'], freshness: 'fresh=true preserved; no persistent derived cache added' }
mkdirSync(path.dirname(output), { recursive: true })
writeFileSync(output, JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report.counts))
