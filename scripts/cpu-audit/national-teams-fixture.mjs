import { sheetsModule, fixtureSheetValues } from './fixtures.mjs'
import { loadServerModule } from './module-harness.mjs'

export async function nationalTeamsFixture(root, count = 1000, { probes = false } = {}) {
  const raw = await sheetsModule(root), logical = [], projected = {}
  const types = await loadServerModule(root, 'lib/equipes-nationales/types.ts', {})
  const seq = fn => Array.from({ length: count }, (_, i) => fn(i))
  const tables = {
    EQUIPES_NATIONALES: seq(i => ({ id_equipe_nationale: `T${i}`, nom_equipe_nationale: `Délégation ${i}`, id_saison: 'S2026', id_competition: `C${i % 40}`, statut: i % 3 ? 'ACTIF' : 'INACTIF', observation: '' })),
    FEDERATIONS_EQUIPES_NATIONALES: seq(i => ({ id_rattachement_equipe: `FEN${i}`, id_equipe_nationale: `T${i}`, id_federation: `F${i % 40}`, observation: '' })),
    SELECTIONS_EQUIPES_NATIONALES: seq(i => ({ id_selection_equipe: `SEQ${i}`, id_equipe_nationale: `T${i % 40}`, id_type_acteur: i % 2 ? 'TYPACT002' : 'TYPACT001', id_acteur: `A${i}`, date_selection: '2026-01-01', id_statut_selection: i % 5 ? 'SELECTIONNE' : 'RETIRE', observation: '', id_federation: i % 7 ? `F${i % 40}` : '' })),
    CAMPAGNES_EQUIPES_NATIONALES: seq(i => ({ id_campagne: `CAM${i}`, id_equipe_nationale: `T${i % 40}`, nom_campagne: `Campagne ${i}`, date_debut: '2026-01-01', date_fin: '2099-01-01', objectif: '', id_statut_campagne: 'PLANIFIEE', observation: '', lieu: 'Lieu', id_saison: 'S2026', id_discipline: '', id_categorie_age: '', id_sexe: '' })),
    SELECTIONS_ATHLETES: seq(i => ({ id_selection: `SEL${i}`, id_campagne: `CAM${i}`, id_athlete: `A${i}`, id_poste: '', id_categorie_poids: '', id_grade_sportif: '', date_selection: '2026-01-01', id_statut_selection: 'SELECTIONNE', observation: '', id_selection_equipe: i % 3 ? `SEQ${i}` : '' })),
    AFFECTATIONS_STAFF: seq(i => ({ id_affectation_staff: `STA${i}`, id_campagne: `CAM${i}`, id_acteur_coc: `A${i}`, id_type_acteur: 'TYPACT002', id_role_staff: 'COACH_PRINCIPAL', date_debut: '2026-01-01', date_fin: i % 3 ? '' : '2000-01-01', observation: '', id_equipe_nationale: i % 2 ? `T${i % 40}` : '', id_selection_equipe: `SEQ${i}` })),
    EVOLUTIONS_EQUIPES_NATIONALES: seq(i => ({ id_evolution: `EVO${i}`, id_equipe_nationale: `T${i % 40}`, nom_equipe_historique: `Ancienne équipe ${i}` })),
  }
  const headers = {
    EQUIPES_NATIONALES: types.NATIONAL_TEAM_HEADERS, FEDERATIONS_EQUIPES_NATIONALES: types.TEAM_FEDERATION_HEADERS,
    SELECTIONS_EQUIPES_NATIONALES: types.TEAM_SELECTION_HEADERS, CAMPAGNES_EQUIPES_NATIONALES: types.CAMPAIGN_HEADERS,
    SELECTIONS_ATHLETES: types.ATHLETE_MOBILIZATION_HEADERS, AFFECTATIONS_STAFF: types.STAFF_ASSIGNMENT_HEADERS,
    EVOLUTIONS_EQUIPES_NATIONALES: types.TEAM_EVOLUTION_HEADERS,
  }
  function set(book, name, rows, keys = [...new Set(rows.flatMap(row => Object.keys(row)))]) {
    raw.state.values.set(`${book}:'${name}'!A:Z`, [keys, ...rows.map(row => keys.map(key => row[key] ?? ''))])
  }
  function sync() { for (const [name, rows] of Object.entries(tables)) set('TEAMS', name, rows, headers[name]) }
  sync()
  const forty = fn => Array.from({ length: 40 }, (_, i) => fn(i))
  const refs = {
    FEDERATIONS: forty(i => ({ id_federation: `F${i}`, id_entite: `ENT${i}`, id_sport: `SP${i % 10}` })),
    ENTITES: forty(i => ({ id_entite: `ENT${i}`, sigle: `FED${i}`, nom_officiel: `Fédération ${i}` })),
    SPORTS: forty(i => ({ id_sport: `SP${i}`, nom_sport: `Sport ${i}` })),
    DISCIPLINES: [{ id_discipline: 'D1', nom_discipline: 'Discipline', id_sport: 'SP0' }],
    EPREUVES: [{ id_epreuve: 'EP1', nom_epreuve: 'Épreuve', id_discipline: 'D1' }],
    CATEGORIES_AGE: [{ id_categorie_age: 'AGE1', nom_categorie_age: 'Seniors', id_sport: 'SP0' }],
    SAISONS: [{ id_saison: 'S2026', nom_saison: '2026', date_debut: '2026-01-01', date_fin: '2026-12-31', statut: 'ACTIF' }],
    SEXES: [{ id_sexe: 'M', nom_sexe: 'Masculin' }],
    TYPES_ACTEURS: [{ id_type_acteur: 'TYPACT001', nom_type_acteur: 'ATHLETE', statut: 'ACTIF' }, { id_type_acteur: 'TYPACT002', nom_type_acteur: 'COACH', statut: 'ACTIF' }],
    STATUTS_SELECTION: [{ id_statut_selection: 'SELECTIONNE', nom_statut_selection: 'Sélectionné' }],
    STATUTS_CAMPAGNE: [{ id_statut_campagne: 'PLANIFIEE', nom_statut_campagne: 'Planifiée' }],
    ROLES_STAFF_EQUIPE_NATIONALE: [{ id_role_staff: 'COACH_PRINCIPAL', nom_role_staff: 'Coach principal', id_type_acteur: 'TYPACT002' }],
  }
  for (const [name, rows] of Object.entries(refs)) set('REF', name, rows)
  set('COMP', 'COMPETITIONS', forty(i => ({ id_competition: `C${i}`, nom_competition: `Compétition ${i}`, edition: '2026', date_debut: '2026-01-01', date_fin: '2026-12-31' })))
  for (const [name, key] of [['ATHLETES', 'id_athlete_coc'], ['COACHS', 'id_coach_coc'], ['ARBITRES', 'id_arbitre_coc'], ['MEDECINS', 'id_medecin_coc'], ['OFFICIELS', 'id_officiel_coc'], ['AUTRES', 'id_autre_acteur_coc']]) {
    set('ACTORS', name, seq(i => ({ [key]: `A${i}`, nom_complet: `Personne ${i}`, id_federation: `F${i % 40}` })))
  }
  const projectionKeys = { EQUIPES_NATIONALES: 'nom_equipe_nationale', CAMPAGNES_EQUIPES_NATIONALES: 'nom_campagne', SELECTIONS_EQUIPES_NATIONALES: 'date_selection', AFFECTATIONS_STAFF: 'id_role_staff', SELECTIONS_ATHLETES: 'id_poste' }
  const wrapRows = (name, rows) => !probes ? rows : rows.map(row => new Proxy(row, { get(target, key) {
    if (key === projectionKeys[name]) projected[name] = (projected[name] ?? 0) + 1
    if (key === 'id_type_acteur') projected[`${name}:actorTypeReads`] = (projected[`${name}:actorTypeReads`] ?? 0) + 1
    return target[key]
  } }))
  const sheets = Object.fromEntries(Object.entries(raw.namespace).map(([name, value]) => [name,
    ['getSheetRows', 'getSheetsRows', 'getSheetsTables', 'getSheetHeaders'].includes(name) ? async options => {
      logical.push({ method: name, ...options })
      const result = await value(options)
      if (name === 'getSheetRows') return wrapRows(options.sheetName, result)
      if (name === 'getSheetsRows') return Object.fromEntries(Object.entries(result).map(([key, rows]) => [key, wrapRows(key, rows)]))
      return result
    } : value,
  ]))
  const config = { getNationalTeamsSpreadsheetId: () => 'TEAMS', getReferentialSpreadsheetId: () => 'REF', getCompetitionsSpreadsheetId: () => 'COMP', getActeursSpreadsheetId: () => 'ACTORS', getActivitesSpreadsheetId: () => 'ACTIVITIES' }
  const mocks = { '@/lib/google/sheets': sheets, './config': config, '@/lib/federations/config': config, '@/lib/competitions/config': config, '@/lib/acteurs/config': config }
  const data = await loadServerModule(root, 'lib/equipes-nationales/data.ts', mocks)
  const dashboard = await loadServerModule(root, 'lib/equipes-nationales/dashboard.ts', { ...mocks, './data': data })
  const detail = async () => {
    const team = await data.getNationalTeam('T3', { fresh: true })
    const teamSelectionsPromise = data.getTeamSelections('T3', { fresh: true })
    const campaignsPromise = data.getNationalTeamCampaigns('T3', { fresh: true })
    const [references, teamSelections, campaigns, campaignReferences, selections, members] = await Promise.all([
      data.getNationalTeamReferences(), teamSelectionsPromise, campaignsPromise, data.getCampaignReferences(),
      data.getNationalTeamDetailSelections
        ? data.getNationalTeamDetailSelections('T3', { campaigns: campaignsPromise, teamSelections: teamSelectionsPromise })
        : data.getCampaignSelections('T3', { fresh: true }),
      data.getNationalTeamMembers('T3', undefined, undefined, { fresh: true, staffOnly: Boolean(data.getNationalTeamDetailSelections) }),
    ])
    const staff = members.filter(row => row.source === 'STAFF' || (!row.source && row.id_type_acteur !== 'ATHLETE'))
    const actorLabels = staff.length ? await data.getMemberActorLabels(staff, { requestedOnly: true }) : {}
    return { team, references, teamSelections, campaigns, campaignReferences, selections, members: staff, actorLabels }
  }
  const invoke = async scenario => {
    switch (scenario) {
      case 'list': { const [teams, summary, references] = await Promise.all([data.getNationalTeams({ fresh: true }), data.getTeamSummaryCounts({ fresh: true }), data.getNationalTeamReferences({ fresh: true })]); return { teams, summary, references } }
      case 'team': return data.getNationalTeam('T3', { fresh: true })
      case 'missing-team': return data.getNationalTeam('MISSING', { fresh: true })
      case 'campaigns': return data.getNationalTeamCampaigns('T3', { fresh: true })
      case 'roster': return data.getTeamSelections('T3', { fresh: true })
      case 'members': return data.getNationalTeamMembers('T3', undefined, undefined, { fresh: true })
      case 'actor-members': return data.getNationalTeamMembers(undefined, 'A3', 'COACH', { fresh: true })
      case 'mobilizations': return data.getCampaignSelections('T3', { fresh: true })
      case 'summary': return data.getTeamSummaryCounts({ fresh: true })
      case 'dashboard': return dashboard.loadNationalTeamsDashboardStats()
      case 'detail': return detail()
      default: throw Error(`Unknown scenario: ${scenario}`)
    }
  }
  function reset(cold = false) {
    if (cold) raw.namespace.clearSheetCache()
    raw.state.calls.length = 0; raw.state.batchCalls.length = 0; logical.length = 0
    for (const key of Object.keys(projected)) delete projected[key]
  }
  function metrics() {
    const requests = [...raw.state.calls, ...raw.state.batchCalls]
    const ranges = requests.flatMap(request => (request.ranges || [request.range]).map(range => ({ book: request.spreadsheetId, range })))
    return { googleReadRequests: requests.length, googleRanges: ranges.length, sourceJsonBytes: ranges.reduce((sum, { book, range }) => sum + Buffer.byteLength(JSON.stringify(fixtureSheetValues(raw.state, book, range))), 0), logicalReads: logical.length, writes: raw.state.writes.length }
  }
  // Only labels referenced by the rendered staff view form its display contract.
  // Payload bytes are recorded separately before removing historically unused labels.
  const displayValue = (scenario, value) => {
    if (scenario !== 'detail') return value
    const actorLabels = {}
    for (const member of value.members) {
      const family = types.normalizeActorFamily(member.id_type_acteur)
      for (const type of [family, types.FAMILY_TO_COC_ACTOR_TYPE[family]]) {
        const key = `${type}:${member.id_acteur_coc}`
        if (Object.hasOwn(value.actorLabels, key)) actorLabels[key] = value.actorLabels[key]
      }
    }
    return { ...value, actorLabels }
  }
  return { raw, data, dashboard, tables, headers, refs, set, sync, invoke, reset, metrics, logical, projected, displayValue }
}
