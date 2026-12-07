import assert from 'node:assert/strict'
import test from 'node:test'
import { federationsActorsFixture } from '../../scripts/cpu-audit/federations-actors-fixture.mjs'
import { loadServerModule } from '../../scripts/cpu-audit/module-harness.mjs'
const root = process.cwd()

test('federation structure reads only its seven required ranges and retains hierarchy and aliases', async () => {
  const f = await federationsActorsFixture(root, 200)
  const structure = await f.invoke('federation-structure')
  assert.equal(f.metrics().googleReadRequests, 2)
  assert.equal(f.metrics().googleRanges, 7)
  assert.deepEqual(f.metrics().requestedSheets.sort(), ['TYPES_STRUCTURE', 'HIERARCHIE', 'LIGUES', 'ENTENTES', 'CERCLES', 'CLUBS', 'EQUIPES'].sort())
  assert.equal(structure.sections.find(row => row.key === 'ligues').items.length, 5)
  assert.equal(structure.sections.find(row => row.key === 'ententes').items[0].secondary, 'L0')
  f.reset(); assert.equal(JSON.stringify(await f.invoke('federation-structure')), JSON.stringify(structure))
  assert.equal(f.metrics().googleReadRequests, 0)
})
test('narrow federation structure equals the full legacy projection even with historical cross-links and padded identifiers', async () => {
  const f = await federationsActorsFixture(root, 100)
  f.structure.ENTENTES[0].id_structure_parent_coc = ' L1 '
  f.structure.CLUBS[0].id_structure_parent_coc = ' EN1 '
  f.structure.LIGUES[0].id_federation = ' F0 '
  for (const [name, rows] of Object.entries(f.structure)) f.set('TERR', name, rows)
  const data = await loadServerModule(root, 'lib/federations/data.ts', { '@/lib/google/sheets': f.raw.namespace, './config': { getReferentialSpreadsheetId: () => 'REF', getTerritorialSpreadsheetId: () => 'TERR' } })
  const model = await loadServerModule(root, 'lib/federations/structure-model.ts', {})
  assert.equal(JSON.stringify(await f.invoke('federation-structure')), JSON.stringify(model.buildFederationStructure(await data.loadFederationData(), 'F0')))
})
test('unrelated reference failure no longer breaks federation structure; required source failures still propagate', async () => {
  const f = await federationsActorsFixture(root, 100)
  f.raw.state.batchGet = async ({ ranges }) => { throw Error(ranges.some(range => /PROVINCES/.test(range)) ? 'unused province failure' : 'required source failure') }
  await assert.rejects(f.invoke('federation-structure'), /required source failure/)
  f.raw.state.batchGet = async input => {
    assert(input.ranges.every(range => !/PROVINCES|VILLES|ENTITES|CATEGORIES_CLUB/.test(range)))
    return { data: { valueRanges: input.ranges.map(range => ({ values: f.raw.state.values.get(`${input.spreadsheetId}:${range}`) || [] })) } }
  }
  await f.invoke('federation-structure')
})
test('other actor detail and missing record preserve all editing options without building the full actor list', async () => {
  const f = await federationsActorsFixture(root, 200)
  const detail = await f.invoke('other-actor-detail')
  assert.equal(detail.actor.id_autre_acteur_coc, 'A0')
  assert.equal(detail.actor.nom_complet, 'Personne 200')
  assert.equal(JSON.stringify(detail.references.functions), JSON.stringify(['Autre', 'Direction']))
  assert.equal(JSON.stringify(detail.references.statuses), JSON.stringify(['ACTIF', 'INACTIF']))
  const missing = await f.invoke('other-actor-missing')
  assert.equal(missing.actor, undefined)
  assert.equal(JSON.stringify(missing.references), JSON.stringify(detail.references))
  assert.equal(f.raw.state.writes.length, 0)
})
test('official affiliations use one fresh batch, with schema validation and no stale fallback', async () => {
  const f = await federationsActorsFixture(root, 200)
  const rows = await f.invoke('official-affiliations')
  assert.equal(rows.length, 5)
  assert(rows.every(row => row.id_officiel_coc === 'O0'))
  assert.equal(f.metrics().googleReadRequests, 1)
  assert.equal(f.raw.state.calls.length, 0)
  f.affiliations[0].observation = 'Changed directly in source'
  f.set('AFF', 'OFFICIELS_AFFILIATIONS', f.affiliations)
  f.reset()
  assert((await f.invoke('official-affiliations')).some(row => row.observations === 'Changed directly in source'))
  assert.equal(f.metrics().googleReadRequests, 1)
  f.set('AFF', 'OFFICIELS_AFFILIATIONS', f.affiliations, ['id_affiliation_officiel'])
  await assert.rejects(f.invoke('official-affiliations'), /En-têtes manquants/)
  f.raw.state.batchGet = async () => { throw Error('fresh source unavailable') }
  await assert.rejects(f.invoke('official-affiliations'), /fresh source unavailable/)
})
test('actor aggregate preserves unknown sexes/statuses, ignores blank IDs, and uses raw cache only', async () => {
  const f = await federationsActorsFixture(root, 200)
  const stats = await f.invoke('actors-summary')
  assert.equal(stats.types.length, 5)
  assert.equal(stats.totalActors, 188 * 5)
  assert(stats.types.every(row => row.hommes + row.femmes < row.total && row.actifs + row.inactifs < row.total))
  f.reset(); await f.invoke('actors-summary'); assert.equal(f.metrics().googleReadRequests, 0)
  assert.equal(f.raw.state.writes.length, 0)
})
test('successful mutation invalidates federation raw caches; no aggregate is memoized across writes', async () => {
  const f = await federationsActorsFixture(root, 100)
  await f.invoke('federation-structure')
  f.structure.LIGUES[0].nom_ligue = 'Modified league'
  f.set('TERR', 'LIGUES', f.structure.LIGUES)
  await f.raw.namespace.appendSheetRow({ spreadsheetId: 'TERR', sheetName: 'LIGUES', row: { id_ligue_coc: 'SYNTHETIC-ONLY' } })
  f.reset()
  const structure = await f.invoke('federation-structure')
  assert(structure.sections.find(row => row.key === 'ligues').items.some(item => item.name === 'Modified league'))
  assert(f.metrics().googleReadRequests > 0)
})
test('concurrent federation readers reuse in-flight raw reads, but fresh official readers remain independent', async () => {
  const f = await federationsActorsFixture(root, 100)
  const values = await Promise.all(Array.from({ length: 8 }, () => f.invoke('federation-structure')))
  assert(values.every(value => JSON.stringify(value) === JSON.stringify(values[0])))
  assert.equal(f.metrics().googleReadRequests, 2)
  f.reset()
  await Promise.all(Array.from({ length: 8 }, () => f.invoke('official-affiliations')))
  assert.equal(f.metrics().googleReadRequests, 8)
})

test('display-only federation contacts preserve every displayed field and read only referenced actor families', async () => {
  const f = await federationsActorsFixture(root, 200)
  const full = await f.contactModule.getEntityContactData('E0')
  f.reset(true)
  const display = await f.contactModule.getEntityContactData('E0', { includeOptions: false })
  assert.equal(JSON.stringify(display.contacts), JSON.stringify(full.contacts))
  assert.equal(JSON.stringify(display.types), JSON.stringify(full.types))
  assert.equal(display.options.length, 0)
  assert.equal(f.metrics().googleReadRequests, 3)
  assert.deepEqual(f.metrics().requestedSheets.sort(), ['PERSONNES_CONTACT_ENTITES', 'ENTITES', 'COACHS'].sort())
  assert(Buffer.byteLength(JSON.stringify(display)) < Buffer.byteLength(JSON.stringify(full)))
})
test('empty display-only contact list reads no actor or affiliation workbook', async () => {
  const f = await federationsActorsFixture(root, 200)
  f.set('TERR', 'PERSONNES_CONTACT_ENTITES', [], ['id_contact_entite', 'id_entite', 'id_type_acteur', 'id_acteur_coc'])
  const value = await f.contactModule.getEntityContactData('E0', { includeOptions: false })
  assert.equal(value.contacts.length, 0)
  assert.deepEqual(f.metrics().requestedSheets.sort(), ['PERSONNES_CONTACT_ENTITES', 'ENTITES'].sort())
  await assert.rejects(f.contactModule.getEntityContactData('MISSING', { includeOptions: false }), /Entité introuvable/)
})
test('contact indexes preserve first matching actor and historical labels', async () => {
  const f = await federationsActorsFixture(root, 100)
  f.set('ACTORS', 'COACHS', [{ id_coach_coc: '0', nom_complet: 'First', id_federation: 'F0' }, { id_coach_coc: '0', nom_complet: 'Second', id_federation: 'F0' }])
  const value = await f.contactModule.getEntityContactData('E0')
  assert.equal(value.contacts.find(row => row.id_acteur_coc === '0').nom_complet, 'First')
})

test('contacts API keeps server rights checks before reads and writes, and explicitly selects display mode', async () => {
  let allowed = false, calls = []
  const api = await loadServerModule(root, 'app/api/federations/contacts/route.ts', {
    'next/cache': { revalidatePath() {} },
    'next/server': { NextResponse: { json: (value, init) => new Response(JSON.stringify(value), init) } },
    '@/lib/auth': { canAccess: async (block, action) => allowed && block === 'AUT-SPT' && action === 'READ' },
    '@/lib/federations/entity-contacts': {
      getEntityContactData: async (id, options) => { calls.push({ id, options }); return { contacts: [], options: [], types: [] } },
      createEntityContact: async () => { throw Error('forbidden write') }, updateEntityContact: async () => { throw Error('forbidden write') },
    },
  })
  const request = () => new Request('https://fixture.invalid/api/federations/contacts?entityId=E0&mode=display')
  assert.equal((await api.GET(request())).status, 403); assert.equal(calls.length, 0)
  allowed = true
  assert.equal((await api.GET(request())).status, 200)
  assert.equal(calls[0].id, 'E0'); assert.equal(calls[0].options.includeOptions, false)
  assert.equal((await api.POST(new Request('https://fixture.invalid/', { method: 'POST', body: '{}' }))).status, 403)
  assert.equal((await api.PUT(new Request('https://fixture.invalid/', { method: 'PUT', body: '{}' }))).status, 403)
  await api.GET(new Request('https://fixture.invalid/api/federations/contacts?entityId=E0'))
  assert.equal(calls[1].options.includeOptions, true)
})
