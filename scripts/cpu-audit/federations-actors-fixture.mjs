import { sheetsModule, fixtureSheetValues } from './fixtures.mjs'
import { loadServerModule } from './module-harness.mjs'

export async function federationsActorsFixture(root, count = 1000) {
  const raw = await sheetsModule(root), logical = []
  function set(book, name, rows, headers = [...new Set(rows.flatMap(row => Object.keys(row)))]) {
    raw.state.values.set(`${book}:'${name}'!A:Z`, [headers, ...rows.map(row => headers.map(key => row[key] ?? ''))])
  }
  const seq = fn => Array.from({ length: count }, (_, i) => fn(i))
  const ref = {
    FEDERATIONS: Array.from({ length: 40 }, (_, i) => ({ id_federation: `F${i}`, id_entite: `E${i}`, id_sport: 'S1' })),
    ENTITES: Array.from({ length: 40 }, (_, i) => ({ id_entite: `E${i}`, nom_officiel: `Entité ${i}`, sigle: `E${i}`, id_categorie_entite: 'CATEN001' })),
    SPORTS: [{ id_sport: 'S1', nom_sport: 'Sport' }],
    CATEGORIES_ENTITES: [{ id_categorie_entite: 'CATEN001', nom_categorie_entite: 'Fédération nationale' }],
    TYPES_STRUCTURE: [{ id_type_structure: 'T1', nom_type_structure: 'Ligue' }, { id_type_structure: 'T2', nom_type_structure: 'Entente' }, { id_type_structure: 'T3', nom_type_structure: 'Club' }],
    PROVINCES: seq(i => ({ id_province: `P${i}`, nom_province: `Province ${i}` })),
    VILLES: seq(i => ({ id_ville: `V${i}`, nom_ville: `Ville ${i}` })),
    CATEGORIES_CLUB: seq(i => ({ id_categorie_club: `CAT${i}`, nom_categorie_club: `Catégorie ${i}` })),
    SEXES: [{ id_sexe: 'M', nom_sexe: 'Masculin' }, { id_sexe: 'F', nom_sexe: 'Féminin' }],
  }
  for (const [name, rows] of Object.entries(ref)) set('REF', name, rows)
  const structure = {
    HIERARCHIE: seq(i => ({ id_hierarchie: `H${i}`, id_federation: `F${i % 40}`, id_type_structure: `T${i % 3 + 1}`, niveau_hierarchique: String(i % 3 + 1) })),
    LIGUES: seq(i => ({ id_ligue_coc: `L${i}`, id_federation: `F${i % 40}`, nom_ligue: `Ligue ${i}`, sigle_ligue: `L${i}`, statut: i % 2 ? 'ACTIF' : '' })),
    ENTENTES: seq(i => ({ id_entente_coc: `EN${i}`, id_federation: `F${i % 40}`, nom_entente: `Entente ${i}`, id_structure_parent_coc: `L${i}`, sigle_entente: `EN${i}` })),
    CERCLES: seq(i => ({ id_cercle_coc: `CE${i}`, id_federation: `F${i % 40}`, nom_cercle: `Cercle ${i}` })),
    CLUBS: seq(i => ({ id_club_coc: `CL${i}`, id_federation: `F${i % 40}`, nom_club: `Club ${i}`, id_structure_parent_coc: `EN${i}` })),
    EQUIPES: seq(i => ({ id_equipe_coc: `EQ${i}`, id_federation: `F${i % 40}`, nom_equipe: `Équipe ${i}`, id_club_coc: `CL${i}` })),
  }
  for (const [name, rows] of Object.entries(structure)) set('TERR', name, rows)
  const others = seq(i => ({ id_autre_acteur_coc: ` A${i} `, nom_complet: ` Personne ${count - i} `, id_entite: `E${i % 40}`, type_autre_acteur: i % 2 ? ' Direction ' : 'Autre', statut: i % 3 ? 'ACTIF' : '' }))
  set('ACTORS', 'AUTRES', others)
  const actorDefinitions = [['ATHLETES', 'id_athlete_coc'], ['COACHS', 'id_coach_coc'], ['OFFICIELS', 'id_officiel_coc'], ['MEDECINS', 'id_medecin_coc'], ['ARBITRES', 'id_arbitre_coc']]
  for (const [name, id] of actorDefinitions) set('ACTORS', name, seq(i => ({ [id]: i % 17 ? String(i) : '', id_sexe: ['M', 'F', 'homme', 'féminin', 'AUTRE', ''][i % 6], statut: ['Actif', 'INACTIF', 'suspendu', ''][i % 4], id_federation: `F${i % 40}`, id_entite: `E${i % 40}`, nom_complet: `Acteur ${i}` })))
  const affiliations = seq(i => ({ id_affiliation_officiel: `AOF${i}`, id_officiel: ` O${i % 40} `, id_fonction_officiel: 'FN1', id_entite: `E${i % 40}`, date_debut: `2020-01-${String(i % 28 + 1).padStart(2, '0')}`, date_fin: i % 3 ? '' : '2024-01-01', motif_fin: '', observation: `Observation ${i}` }))
  set('AFF', 'OFFICIELS_AFFILIATIONS', affiliations)
  const contacts = seq(i => ({ id_contact_entite: `PCE${i}`, id_entite: `E${i % 40}`, id_type_acteur: ['TYPACT002', 'TYPACT003', 'TYPACT004', 'TYPACT005', 'TYPACT006'][i % 5], id_acteur_coc: i % 5 === 4 ? ` A${i} ` : String(i), statut: 'ACTIF', est_contact_principal: 'FALSE', observation: '', fonction_contact: 'Contact' }))
  set('TERR', 'PERSONNES_CONTACT_ENTITES', contacts)
  const sheetMock = Object.fromEntries(Object.entries(raw.namespace).map(([key, value]) => [key, typeof value === 'function' && ['getSheetRows', 'getSheetsRows', 'getSheetsTables', 'getSheetHeaders'].includes(key) ? async params => { logical.push({ method: key, ...params }); return value(params) } : value]))
  const mocks = {
    '@/lib/google/sheets': sheetMock,
    '@/lib/google/drive': { deleteDriveFile: async () => { throw Error('offline: writes forbidden') }, uploadFileToDrive: async () => { throw Error('offline: writes forbidden') } },
    '@/lib/federations/config': { getReferentialSpreadsheetId: () => 'REF', getTerritorialSpreadsheetId: () => 'TERR', getFederationLogosFolderId: () => 'FORBIDDEN' },
    '@/lib/acteurs/config': { getActeursSpreadsheetId: () => 'ACTORS', getActeursAffiliationsSpreadsheetId: () => 'AFF' },
    './config': { getReferentialSpreadsheetId: () => 'REF', getTerritorialSpreadsheetId: () => 'TERR', getFederationLogosFolderId: () => 'FORBIDDEN', getActeursSpreadsheetId: () => 'ACTORS', getActeursAffiliationsSpreadsheetId: () => 'AFF' },
  }
  const load = entry => loadServerModule(root, entry, mocks)
  const [federations, creation, territory, othersModule, official, dashboard, contactModule] = await Promise.all([
    load('lib/federations/data.ts'), load('lib/federations/creation.ts'), load('lib/federations/structure.ts'), load('lib/acteurs/autres-data.ts'), load('lib/acteurs/official-affiliations.ts'), load('lib/acteurs/dashboard.ts'), load('lib/federations/entity-contacts.ts'),
  ])
  const invoke = async scenario => {
    switch (scenario) {
      case 'federation-list': {
        if (federations.loadFederationListData) return federations.loadFederationListData()
        const [rows, references] = await Promise.all([federations.loadFederations(), creation.getFederationCreationReferences()])
        return { federations: rows, references }
      }
      case 'federation-structure': return territory.loadFederationStructure('F0')
      case 'other-actor-detail': return othersModule.loadOtherActor('A0')
      case 'other-actor-missing': return othersModule.loadOtherActor('MISSING')
      case 'official-affiliations': return official.getOfficialAffiliations('O0')
      case 'actors-summary': return dashboard.loadActorsDashboardStats()
      case 'federation-contacts': return contactModule.getEntityContactData('E0')
      case 'federation-contacts-display': return contactModule.getEntityContactData('E0', { includeOptions: false })
      default: throw Error('Unknown scenario')
    }
  }
  const reset = (cold = false) => { if (cold) raw.namespace.clearSheetCache(); raw.state.calls.length = 0; raw.state.batchCalls.length = 0; logical.length = 0 }
  const metrics = () => {
    const requests = [...raw.state.calls, ...raw.state.batchCalls]
    const ranges = requests.flatMap(request => (request.ranges || [request.range]).map(range => ({ book: request.spreadsheetId, range })))
    const sourceCells = ranges.reduce((sum, { book, range }) => sum + fixtureSheetValues(raw.state, book, range).reduce((cells, row) => cells + row.length, 0), 0)
    const sourceJsonBytes = ranges.reduce((sum, { book, range }) => sum + Buffer.byteLength(JSON.stringify(fixtureSheetValues(raw.state, book, range))), 0)
    return { googleReadRequests: requests.length, googleRanges: ranges.length, sourceCells, sourceJsonBytes, logicalReads: logical.length, requestedSheets: logical.flatMap(call => call.sheetNames || [call.sheetName]), writes: raw.state.writes.length }
  }
  return { invoke, reset, metrics, raw, logical, set, ref, structure, others, affiliations, contactModule, contacts }
}
