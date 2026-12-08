import assert from 'node:assert/strict'
import test from 'node:test'
import { nationalTeamsFixture } from '../../scripts/cpu-audit/national-teams-fixture.mjs'
import { loadServerModule } from '../../scripts/cpu-audit/module-harness.mjs'

const root = process.env.CPU_TEST_ROOT || process.cwd()
const plain = value => JSON.parse(JSON.stringify(value))

test('a team detail projects only the selected team and preserves full header validation', async () => {
  const f = await nationalTeamsFixture(root, 160, { probes: true })
  assert.equal((await f.data.getNationalTeam(' T3 ', { fresh: true })).id_equipe_nationale, 'T3')
  assert.equal(f.projected.EQUIPES_NATIONALES, 1)
  f.reset()
  assert.equal(await f.data.getNationalTeam('MISSING', { fresh: true }), undefined)
  assert.equal(f.projected.EQUIPES_NATIONALES || 0, 0)
  f.set('TEAMS', 'EQUIPES_NATIONALES', [], ['id_equipe_nationale'])
  f.reset(true)
  await assert.rejects(f.data.getNationalTeam('T3'), /Mapping EQUIPES_NATIONALES incomplet/)
})

test('campaign and roster project only the selected delegation; order and labels stay intact', async () => {
  const f = await nationalTeamsFixture(root, 160, { probes: true })
  const campaigns = await f.data.getNationalTeamCampaigns(' T3 ', { fresh: true })
  assert.deepEqual(plain(campaigns.map(row => row.id_campagne)), ['CAM3', 'CAM43', 'CAM83', 'CAM123'])
  assert.equal(f.projected.CAMPAGNES_EQUIPES_NATIONALES, 4)
  const roster = await f.data.getTeamSelections(' T3 ', { fresh: true })
  assert.equal(roster.length, 4)
  assert.equal(roster[0].actor_label, 'Personne 3')
  assert.equal(f.projected.SELECTIONS_EQUIPES_NATIONALES, 4)
})

test('fresh summary and members batch their four ranges without populating a stale cache', async () => {
  for (const scenario of ['summary', 'members']) {
    const f = await nationalTeamsFixture(root, 160)
    await f.invoke(scenario)
    assert.equal(f.metrics().googleReadRequests, 1, scenario)
    assert.equal(f.metrics().googleRanges, 4, scenario)
    f.tables.AFFECTATIONS_STAFF[3].id_acteur_coc = 'CHANGED'
    f.sync(); f.reset()
    const rows = await f.data.getNationalTeamMembers('T3', undefined, undefined, { fresh: true })
    assert.ok(rows.some(row => row.source === 'STAFF' && row.id_acteur_coc === 'CHANGED'))
    assert.equal(f.metrics().googleReadRequests, 1)
  }
})

test('member filtering precedes projection and keeps legacy and staff campaign fallbacks', async () => {
  const f = await nationalTeamsFixture(root, 160, { probes: true })
  const members = await f.data.getNationalTeamMembers(' T3 ', undefined, undefined, { fresh: true })
  assert.ok(members.some(row => row.id_membre_equipe_nationale === 'ATH:SEL3'))
  assert.ok(members.some(row => row.id_membre_equipe_nationale === 'STAFF:STA3'))
  assert.equal(f.projected.AFFECTATIONS_STAFF, 4)
  f.reset()
  const selected = await f.data.getNationalTeamMembers(undefined, ' A3 ', 'COACH', { fresh: true })
  assert.equal(selected.length, 2)
  assert.ok(selected.every(row => row.id_acteur_coc === 'A3' && row.id_type_acteur === 'COACH'))
  assert.equal(f.projected.AFFECTATIONS_STAFF, 1)
})

test('staff-only projection equals the historical staff view and never reads athlete mobilizations', async () => {
  const f = await nationalTeamsFixture(root, 160)
  const all = await f.data.getNationalTeamMembers('T3', undefined, undefined, { fresh: true })
  f.reset()
  const staff = await f.data.getNationalTeamMembers('T3', undefined, undefined, { fresh: true, staffOnly: true })
  assert.deepEqual(plain(staff), plain(all.filter(row => row.source === 'STAFF')))
  assert.ok(!f.logical.some(call => (call.sheetNames || [call.sheetName]).includes('SELECTIONS_ATHLETES')))
})

test('fresh batched read preserves per-sheet fallback when one optional member source is unavailable', async () => {
  const f = await nationalTeamsFixture(root, 80)
  const originalGet = input => ({ data: { values: f.raw.state.values.get(`${input.spreadsheetId}:${input.range}`) } })
  f.raw.state.batchGet = async () => { throw Error('Synthetic batch unavailable') }
  f.raw.state.get = async input => {
    if (input.range.includes('SELECTIONS_ATHLETES')) throw Error('Synthetic missing sheet')
    return originalGet(input)
  }
  const members = await f.data.getNationalTeamMembers('T3', undefined, undefined, { fresh: true })
  assert.ok(members.some(row => row.source === 'STAFF'))
  assert.ok(members.some(row => row.source === 'SELECTION_EQUIPE'))
  assert.ok(!members.some(row => row.source === 'MOBILISATION'))
})

test('detail shares roster and campaign promises while preserving mobilization enrichment', async () => {
  const f = await nationalTeamsFixture(root, 160)
  const expected = await f.data.getCampaignSelections('T3', { fresh: true })
  f.reset()
  const campaigns = f.data.getNationalTeamCampaigns('T3', { fresh: true })
  const teamSelections = f.data.getTeamSelections('T3', { fresh: true })
  assert.equal(typeof f.data.getNationalTeamDetailSelections, 'function')
  const rows = await f.data.getNationalTeamDetailSelections('T3', { campaigns, teamSelections })
  assert.deepEqual(plain(rows), plain(expected))
  for (const name of ['CAMPAGNES_EQUIPES_NATIONALES', 'SELECTIONS_EQUIPES_NATIONALES']) {
    assert.equal(f.logical.filter(call => call.method === 'getSheetRows' && call.sheetName === name).length, 1, name)
  }
})

test('mutations keep writes and next reads fresh after invalidation', async () => {
  const f = await nationalTeamsFixture(root, 80)
  await f.data.getNationalTeamCampaigns('T3')
  await f.data.updateNationalTeamCampaign('T3', 'CAM3', {
    nom_campagne: 'Campagne modifiée', date_debut: '2026-02-01', date_fin: '2026-02-05',
    lieu: 'Kinshasa', id_statut_campagne: 'PLANIFIEE',
  })
  assert.equal(f.raw.state.writes.length, 1)
  f.tables.CAMPAGNES_EQUIPES_NATIONALES[3].nom_campagne = 'Campagne modifiée'
  f.sync(); f.reset()
  assert.equal((await f.data.getNationalTeamCampaigns('T3'))[0].nom_campagne, 'Campagne modifiée')
  assert.ok(f.metrics().googleReadRequests > 0)
})

test('scoped actor labels keep requested aliases and last duplicate without exporting unrelated people', async () => {
  const f = await nationalTeamsFixture(root, 80)
  f.set('ACTORS', 'COACHS', [
    { id_coach_coc: ' A3 ', nom_complet: 'Premier nom' },
    { id_coach_coc: 'A4', nom_complet: 'Autre personne' },
    { id_coach_coc: 'A3', nom_complet: ' Dernier nom ' },
  ])
  const labels = await f.data.getMemberActorLabels([{ id_type_acteur: 'COACH', id_acteur_coc: 'A3' }], { requestedOnly: true })
  assert.deepEqual(plain(labels), { 'COACH:A3': 'Dernier nom', 'TYPACT002:A3': 'Dernier nom' })
  assert.equal(f.logical.filter(call => call.sheetName === 'COACHS').length, 1)
  assert.ok(!f.logical.some(call => call.sheetName === 'ATHLETES'))
})

test('detail starts mobilization I/O before shared campaigns and roster have resolved', async () => {
  const f = await nationalTeamsFixture(root, 80)
  let releaseCampaigns, releaseRoster
  const campaigns = new Promise(resolve => { releaseCampaigns = resolve })
  const teamSelections = new Promise(resolve => { releaseRoster = resolve })
  const pending = f.data.getNationalTeamDetailSelections('T3', { campaigns, teamSelections })
  assert.ok(f.logical.some(call => call.sheetName === 'SELECTIONS_ATHLETES'))
  releaseCampaigns([]); releaseRoster([])
  assert.deepEqual(plain(await pending), [])
})

test('dashboard keeps distinct people, multisport unions, unknown sport, duplicate teams and orphan totals', async () => {
  const teams = [
    { id_equipe_nationale: 'T1', federation_ids: ['F1', 'F2'], statut: 'ACTIF' },
    { id_equipe_nationale: 'T1', federation_ids: ['F1'], statut: 'INACTIF' },
    { id_equipe_nationale: 'T2', federation_ids: [], statut: '' },
  ]
  const members = [
    { id_equipe_nationale: 'T1', id_type_acteur: 'COACH', id_acteur_coc: 'A', statut: 'ACTIF', date_fin: '' },
    { id_equipe_nationale: 'T1', id_type_acteur: 'COACH', id_acteur_coc: 'A', statut: 'ACTIF', date_fin: '' },
    { id_equipe_nationale: 'T2', id_type_acteur: 'ATHLETE', id_acteur_coc: 'B', statut: 'SELECTIONNE', date_fin: '' },
    { id_equipe_nationale: 'ORPHAN', id_type_acteur: 'COACH', id_acteur_coc: 'C', statut: 'ACTIF', date_fin: '' },
    { id_equipe_nationale: 'T1', id_type_acteur: 'COACH', id_acteur_coc: 'D', statut: 'ACTIF', date_fin: '2000-01-01' },
  ]
  const data = await loadServerModule(root, 'lib/equipes-nationales/dashboard.ts', {
    './data': { getNationalTeams: async () => teams, getNationalTeamMembers: async () => members, getNationalTeamReferences: async () => ({ federations: [{ id: 'F1', parentId: 'S1' }, { id: 'F2', parentId: 'S2' }], sports: [{ id: 'S1', label: 'Sport 1' }, { id: 'S2', label: 'Sport 2' }] }) },
  })
  const stats = await data.loadNationalTeamsDashboardStats()
  assert.equal(stats.totalTeams, 3)
  assert.equal(stats.activeTeams, 1)
  assert.equal(stats.inactiveTeams, 2)
  assert.equal(stats.totalMembers, 3)
  assert.deepEqual(plain(stats.sports.map(({ key, total, members }) => ({ key, total, members }))), [
    { key: 'NON_RENSEIGNE', total: 1, members: 1 }, { key: 'S1', total: 2, members: 1 }, { key: 'S2', total: 1, members: 1 },
  ])
})

test('unfiltered member loading does not normalize actor families in both filter and projection', async () => {
  const f = await nationalTeamsFixture(root, 80, { probes: true })
  await f.data.getNationalTeamMembers()
  assert.equal(f.projected['AFFECTATIONS_STAFF:actorTypeReads'], 80)
  assert.equal(f.projected['SELECTIONS_EQUIPES_NATIONALES:actorTypeReads'], 120)
})
