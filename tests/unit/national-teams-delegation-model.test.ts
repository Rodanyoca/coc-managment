import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"
import { loadServerModule } from "../../scripts/cpu-audit/module-harness.mjs"
import {
  ATHLETE_MOBILIZATION_HEADERS,
  CAMPAIGN_HEADERS,
  NATIONAL_TEAM_HEADERS,
  STAFF_ASSIGNMENT_HEADERS,
  TEAM_FEDERATION_HEADERS,
  TEAM_SELECTION_HEADERS,
} from "../../lib/equipes-nationales/types.ts"
import {
  proposeDelegationName,
  validateCampaignInput,
  validateMobilizationInput,
  validateStaffAssignmentInput,
  validateTeamInput,
  validateTeamSelectionInput,
} from "../../lib/equipes-nationales/validation.ts"
import { competitionQuality } from "../../lib/competitions/quality.ts"
import type { Competition } from "../../lib/competitions/types.ts"

const readRepoFile = (relativePath: string) => readFile(new URL(`../../${relativePath}`, import.meta.url), "utf8")

type MockOptions = {
  initialEqn?: Record<string, Record<string, string>[]>
  initialComp?: Record<string, Record<string, string>[]>
  failAppendOnSheet?: string
  failReadOnSpreadsheet?: string
  canWrite?: boolean
}

function createSimulatedWorkspace(options: MockOptions = {}) {
  const eqnTables: Record<string, Record<string, string>[]> = {
    EQUIPES_NATIONALES: [...(options.initialEqn?.EQUIPES_NATIONALES || [])],
    FEDERATIONS_EQUIPES_NATIONALES: [...(options.initialEqn?.FEDERATIONS_EQUIPES_NATIONALES || [])],
    SELECTIONS_EQUIPES_NATIONALES: [...(options.initialEqn?.SELECTIONS_EQUIPES_NATIONALES || [])],
    CAMPAGNES_EQUIPES_NATIONALES: [...(options.initialEqn?.CAMPAGNES_EQUIPES_NATIONALES || [])],
    SELECTIONS_ATHLETES: [...(options.initialEqn?.SELECTIONS_ATHLETES || [])],
    AFFECTATIONS_STAFF: [...(options.initialEqn?.AFFECTATIONS_STAFF || [])],
    EVOLUTIONS_EQUIPES_NATIONALES: [...(options.initialEqn?.EVOLUTIONS_EQUIPES_NATIONALES || [])],
  }

  const compTables: Record<string, Record<string, string>[]> = {
    COMPETITIONS: [
      ...(options.initialComp?.COMPETITIONS || [
        {
          id_competition: "COMP0001",
          nom_competition: "Jeux Africains Accra",
          id_type_competition: "TYPE_JA",
          id_niveau_competition: "CONTINENTAL",
          edition: "2026",
          est_multisport: "OUI",
          date_debut: "2026-08-10",
          date_fin: "2026-08-25",
          pays: "Ghana",
          ville: "Accra",
          lieu: "University of Ghana Stadium",
          id_statut_competition: "PLANIFIEE",
          observation: "",
        },
        {
          id_competition: "COMP0002",
          nom_competition: "Jeux de la Francophonie",
          id_type_competition: "TYPE_JF",
          id_niveau_competition: "INTERNATIONAL",
          edition: "2026",
          est_multisport: "OUI",
          date_debut: "2026-10-01",
          date_fin: "2026-10-12",
          pays: "RDC",
          ville: "Kinshasa",
          lieu: "Stade des Martyrs",
          id_statut_competition: "PLANIFIEE",
          observation: "",
        },
      ]),
    ],
    PROGRAMMES_COMPETITION: [
      ...(options.initialComp?.PROGRAMMES_COMPETITION || [
        {
          id_programme_competition: "PRG0001",
          id_competition: "COMP0001",
          id_epreuve: "EPR001",
          id_categorie_age: "CAT001",
          id_sexe: "01",
          date_debut: "2026-08-12",
          date_fin: "2026-08-20",
          observation: "",
        },
        {
          id_programme_competition: "PRG0002",
          id_competition: "COMP0002",
          id_epreuve: "EPR001",
          id_categorie_age: "CAT001",
          id_sexe: "01",
          date_debut: "2026-10-02",
          date_fin: "2026-10-10",
          observation: "",
        },
      ]),
    ],
    ENGAGEMENTS_CAMPAGNES_PROGRAMMES: [...(options.initialComp?.ENGAGEMENTS_CAMPAGNES_PROGRAMMES || [])],
    PARTICIPATIONS_ACTEURS_COMPETITION: [...(options.initialComp?.PARTICIPATIONS_ACTEURS_COMPETITION || [])],
    RESULTATS: [...(options.initialComp?.RESULTATS || [])],
    MEDAILLES: [...(options.initialComp?.MEDAILLES || [])],
  }

  const refTables: Record<string, Record<string, string>[]> = {
    SPORTS: [
      { id_sport: "SP001", nom_sport: "Basketball" },
      { id_sport: "SP002", nom_sport: "Judo" },
      { id_sport: "SP003", nom_sport: "Athlétisme" },
    ],
    DISCIPLINES: [
      { id_discipline: "DIS001", nom_discipline: "Basket 5x5", id_sport: "SP001" },
      { id_discipline: "DIS002", nom_discipline: "Judo combat", id_sport: "SP002" },
    ],
    EPREUVES: [{ id_epreuve: "EPR001", nom_epreuve: "Tournoi 5x5", id_discipline: "DIS001", id_sport: "SP001" }],
    CATEGORIES_AGE: [{ id_categorie_age: "CAT001", nom_categorie_age: "Senior", id_sport: "SP001" }],
    SAISONS: [
      {
        id_saison: "SAI2026",
        nom_saison: "Saison 2026",
        date_debut: "2026-01-01",
        date_fin: "2026-12-31",
        statut: "ACTIF",
        observation: "",
      },
    ],
    SEXES: [
      { id_sexe: "01", nom_sexe: "MASCULIN" },
      { id_sexe: "02", nom_sexe: "FEMININ" },
    ],
    TYPES_ACTEURS: [
      { id_type_acteur: "TYPACT001", nom_type_acteur: "ATHLETE", statut: "ACTIF" },
      { id_type_acteur: "TYPACT002", nom_type_acteur: "ENTRAINEUR", statut: "ACTIF" },
      { id_type_acteur: "TYPACT003", nom_type_acteur: "MEDECIN", statut: "ACTIF" },
      { id_type_acteur: "TYPACT004", nom_type_acteur: "ARBITRE", statut: "ACTIF" },
      { id_type_acteur: "TYPACT005", nom_type_acteur: "OFFICIELS", statut: "ACTIF" },
      { id_type_acteur: "TYPACT006", nom_type_acteur: "AUTRES", statut: "OPTIONNEL" },
    ],
    STATUTS_SELECTION: [
      { id_statut_selection: "PRESELECTIONNE", nom_statut_selection: "Présélectionné" },
      { id_statut_selection: "SELECTIONNE", nom_statut_selection: "Sélectionné" },
      { id_statut_selection: "REMPLACANT", nom_statut_selection: "Remplaçant" },
      { id_statut_selection: "NON_RETENU", nom_statut_selection: "Non retenu" },
      { id_statut_selection: "RETIRE", nom_statut_selection: "Retiré" },
    ],
    STATUTS_CAMPAGNE: [
      { id_statut_campagne: "PLANIFIEE", nom_statut_campagne: "Planifiée" },
      { id_statut_campagne: "ACTIVE", nom_statut_campagne: "Active" },
      { id_statut_campagne: "CLOTUREE", nom_statut_campagne: "Clôturée" },
      { id_statut_campagne: "ANNULEE", nom_statut_campagne: "Annulée" },
    ],
    STATUTS_ENGAGEMENT_PROGRAMME: [
      { id_statut_engagement: "PREVU", nom_statut_engagement: "Prévu" },
      { id_statut_engagement: "CONFIRME", nom_statut_engagement: "Confirmé" },
      { id_statut_engagement: "ANNULE", nom_statut_engagement: "Annulé" },
    ],
    ROLES_STAFF_EQUIPE_NATIONALE: [
      { id_role_staff: "ROLE_ENTRAINEUR_PRINCIPAL", nom_role_staff: "Entraîneur principal", id_type_acteur: "TYPACT002" },
      { id_role_staff: "ROLE_MEDECIN", nom_role_staff: "Médecin", id_type_acteur: "TYPACT003" },
      { id_role_staff: "ROLE_OFFICIEL", nom_role_staff: "Officiel", id_type_acteur: "TYPACT005" },
    ],
  }

  const actorTables: Record<string, Record<string, string>[]> = {
    ATHLETES: [
      { id_athlete_coc: "ATH001", nom_complet: "Kanku Mbuyi", id_federation: "FED001" },
      { id_athlete_coc: "ATH002", nom_complet: "Ilunga Kabongo", id_federation: "FED002" },
      { id_athlete_coc: "ATH003", nom_complet: "Tshibanda Mutombo", id_federation: "FED003" },
      { id_athlete_coc: "ATH004", nom_complet: "Ngalula Non-Affiliée", id_federation: "" },
    ],
    COACHS: [
      { id_coach_coc: "COA001", nom_complet: "Coach Kalala", id_federation: "FED001" },
      { id_coach_coc: "COA002", nom_complet: "Coach Mulumba", id_federation: "FED002" },
    ],
    MEDECINS: [{ id_medecin_coc: "MED001", nom_complet: "Dr Mukendi", id_entite: "ENT_COC" }],
    ARBITRES: [{ id_arbitre_coc: "ARB001", nom_complet: "Arbitre Lumbu", id_federation: "FED001" }],
    OFFICIELS: [{ id_officiel_coc: "OFF001", nom_complet: "Officiel Kasongo", id_entite: "ENT_COC" }],
    AUTRES: [{ id_autre_acteur_coc: "AUT001", nom_complet: "Chef de mission Banza", id_entite: "ENT_COC" }],
  }

  const headersBySheet: Record<string, readonly string[]> = {
    EQUIPES_NATIONALES: NATIONAL_TEAM_HEADERS,
    FEDERATIONS_EQUIPES_NATIONALES: TEAM_FEDERATION_HEADERS,
    SELECTIONS_EQUIPES_NATIONALES: TEAM_SELECTION_HEADERS,
    CAMPAGNES_EQUIPES_NATIONALES: CAMPAIGN_HEADERS,
    SELECTIONS_ATHLETES: ATHLETE_MOBILIZATION_HEADERS,
    AFFECTATIONS_STAFF: STAFF_ASSIGNMENT_HEADERS,
    COMPETITIONS: [
      "id_competition",
      "nom_competition",
      "id_type_competition",
      "id_niveau_competition",
      "edition",
      "est_multisport",
      "date_debut",
      "date_fin",
      "pays",
      "ville",
      "lieu",
      "id_statut_competition",
      "observation",
    ],
    PROGRAMMES_COMPETITION: [
      "id_programme_competition",
      "id_competition",
      "id_epreuve",
      "id_categorie_age",
      "id_sexe",
      "date_debut",
      "date_fin",
      "observation",
    ],
    ENGAGEMENTS_CAMPAGNES_PROGRAMMES: [
      "id_engagement_campagne",
      "id_programme_competition",
      "id_campagne",
      "id_statut_engagement",
      "date_engagement",
      "observation",
      "id_federation_source",
      "reference_source",
    ],
  }

  let failAppendSheet = options.failAppendOnSheet || ""
  let failReadBook = options.failReadOnSpreadsheet || ""
  const writes: { op: string; sheetName: string; count: number }[] = []

  const getStore = (spreadsheetId: string) => {
    if (failReadBook && spreadsheetId === failReadBook) {
      throw new Error(`Lecture simulée en échec sur ${spreadsheetId}`)
    }
    if (spreadsheetId === "SPREADSHEET_EQN") return eqnTables
    if (spreadsheetId === "SPREADSHEET_COMP") return compTables
    if (spreadsheetId === "SPREADSHEET_REF") return refTables
    if (spreadsheetId === "SPREADSHEET_ACT") return actorTables
    return {}
  }

  const sheetsMock = {
    getSheetHeaders: async ({ sheetName }: { sheetName: string }) => [...(headersBySheet[sheetName] || [])],
    getSheetRows: async ({ sheetName, spreadsheetId }: { sheetName: string; spreadsheetId: string }) => [
      ...(getStore(spreadsheetId)[sheetName] || []),
    ],
    getSheetsRows: async ({ sheetNames, spreadsheetId }: { sheetNames: string[]; spreadsheetId: string }) => {
      const store = getStore(spreadsheetId)
      return Object.fromEntries(sheetNames.map((name) => [name, [...(store[name] || [])]]))
    },
    appendSheetRow: async ({
      sheetName,
      spreadsheetId,
      row,
    }: {
      sheetName: string
      spreadsheetId: string
      row: Record<string, string>
    }) => {
      if (failAppendSheet && sheetName === failAppendSheet) {
        throw new Error(`Écriture simulée en échec sur ${sheetName}`)
      }
      const store = getStore(spreadsheetId)
      store[sheetName] = [...(store[sheetName] || []), { ...row }]
      writes.push({ op: "append", sheetName, count: 1 })
    },
    appendSheetRows: async ({
      sheetName,
      spreadsheetId,
      rows,
    }: {
      sheetName: string
      spreadsheetId: string
      rows: Record<string, string>[]
    }) => {
      if (failAppendSheet && sheetName === failAppendSheet) {
        throw new Error(`Écriture simulée en échec sur ${sheetName}`)
      }
      const store = getStore(spreadsheetId)
      store[sheetName] = [...(store[sheetName] || []), ...rows.map((row) => ({ ...row }))]
      writes.push({ op: "appendRows", sheetName, count: rows.length })
    },
    updateSheetCells: async ({
      sheetName,
      spreadsheetId,
      idColumn,
      idValue,
      updates,
    }: {
      sheetName: string
      spreadsheetId: string
      idColumn: string
      idValue: string
      updates: { column: string; value: string }[]
    }) => {
      const store = getStore(spreadsheetId)
      store[sheetName] = (store[sheetName] || []).map((row) =>
        row[idColumn] === idValue ? { ...row, ...Object.fromEntries(updates.map((u) => [u.column, u.value])) } : row,
      )
      writes.push({ op: "update", sheetName, count: 1 })
    },
    deleteSheetRow: async ({
      sheetName,
      spreadsheetId,
      idColumn,
      idValue,
    }: {
      sheetName: string
      spreadsheetId: string
      idColumn: string
      idValue: string
    }) => {
      const store = getStore(spreadsheetId)
      store[sheetName] = (store[sheetName] || []).filter((row) => row[idColumn] !== idValue)
      writes.push({ op: "delete", sheetName, count: 1 })
    },
  }

  const sharedMocks = {
    "./config": { getNationalTeamsSpreadsheetId: () => "SPREADSHEET_EQN" },
    "@/lib/equipes-nationales/config": { getNationalTeamsSpreadsheetId: () => "SPREADSHEET_EQN" },
    "@/lib/competitions/config": { getCompetitionsSpreadsheetId: () => "SPREADSHEET_COMP" },
    "@/lib/federations/config": { getReferentialSpreadsheetId: () => "SPREADSHEET_REF" },
    "@/lib/acteurs/config": { getActeursSpreadsheetId: () => "SPREADSHEET_ACT" },
    "@/lib/acteurs/sheets": {
      ACTOR_SHEETS: {
        ATHLETE: "ATHLETES",
        COACH: "COACHS",
        OFFICIEL: "OFFICIELS",
        MEDECIN: "MEDECINS",
        ARBITRE: "ARBITRES",
        AUTRE: "AUTRES",
      },
    },
    "@/lib/federations/options": {
      getFederationOptions: async () => [
        { id: "FED001", sigle: "FEBACO", nom: "Fédération de Basketball du Congo", idSport: "SP001" },
        { id: "FED002", sigle: "FENACOJU", nom: "Fédération Nationale Congolaise de Judo", idSport: "SP002" },
        { id: "FED003", sigle: "FEACO", nom: "Fédération d’Athlétisme du Congo", idSport: "SP003" },
      ],
    },
    "@/lib/activites/data": {
      getActors: async (type: string) => {
        const key =
          ({
            ATHLETE: "ATHLETES",
            COACH: "COACHS",
            MEDECIN: "MEDECINS",
            ARBITRE: "ARBITRES",
            OFFICIEL: "OFFICIELS",
            AUTRE: "AUTRES",
          } as Record<string, string>)[type] || "ATHLETES"
        const idCol = ({
          ATHLETES: "id_athlete_coc",
          COACHS: "id_coach_coc",
          MEDECINS: "id_medecin_coc",
          ARBITRES: "id_arbitre_coc",
          OFFICIELS: "id_officiel_coc",
          AUTRES: "id_autre_acteur_coc",
        } as Record<string, string>)[key]
        return (actorTables[key] || []).map((row) => ({ id: row[idCol], label: row.nom_complet }))
      },
    },
    "@/lib/google/sheets": sheetsMock,
  }

  async function loadModules() {
    const teamMod = await loadServerModule(process.cwd(), "lib/equipes-nationales/data.ts", sharedMocks)
    const compMod = await loadServerModule(process.cwd(), "lib/competitions/data.ts", {
      ...sharedMocks,
      "./config": { getCompetitionsSpreadsheetId: () => "SPREADSHEET_COMP" },
      "@/lib/equipes-nationales/data": teamMod,
    })
    return { teamMod, compMod }
  }

  return {
    eqnTables,
    compTables,
    writes,
    loadModules,
    setFailAppendSheet: (sheet: string) => {
      failAppendSheet = sheet
    },
    setFailReadBook: (book: string) => {
      failReadBook = book
    },
  }
}

test("scénario principal complet : délégation multi-fédérations, sélections, campagnes, affectations distinctes et engagement sans résultats", async () => {
  const sim = createSimulatedWorkspace()
  const { teamMod, compMod } = await sim.loadModules()

  // 1-5. Créer une délégation pour COMP0001 + SAI2026 regroupant FED001 et FED002
  const delegation = await teamMod.createNationalTeam({
    id_saison: "SAI2026",
    id_competition: "COMP0001",
    nom_equipe_nationale: "TEAM LÉOPARD — JA ACCRA 2026",
    federation_ids: ["FED001", "FED002"],
    statut: "ACTIF",
    observation: "Délégation multisport officielle",
  })

  assert.equal(delegation.id_equipe_nationale, "EQN001")
  assert.deepEqual([...delegation.federation_ids], ["FED001", "FED002"])
  assert.equal(sim.eqnTables.EQUIPES_NATIONALES.length, 1)
  assert.deepEqual(Object.keys(sim.eqnTables.EQUIPES_NATIONALES[0]).sort(), [...NATIONAL_TEAM_HEADERS].sort())
  // Une ligne distincte par fédération, jamais plusieurs IDs dans une même cellule
  assert.equal(sim.eqnTables.FEDERATIONS_EQUIPES_NATIONALES.length, 2)
  assert.deepEqual(
    sim.eqnTables.FEDERATIONS_EQUIPES_NATIONALES.map((r) => r.id_federation),
    ["FED001", "FED002"],
  )
  // La lecture renvoie 1 seule délégation (jamais dupliquée par le nombre de fédérations)
  const listed = await teamMod.getNationalTeams({ fresh: true })
  assert.equal(listed.length, 1)
  assert.equal(listed[0].competition_label, "Jeux Africains Accra")
  assert.equal(listed[0].season_label, "Saison 2026")

  // 6-7. Sélectionner des athlètes des 2 fédérations, un entraîneur et un membre institutionnel COC sans fédération
  const selAth1 = await teamMod.createTeamSelection("EQN001", {
    id_type_acteur: "TYPACT001",
    id_acteur: "ATH001",
    id_federation: "FED001",
    date_selection: "2026-06-01",
    id_statut_selection: "SELECTIONNE",
  })
  const selAth2 = await teamMod.createTeamSelection("EQN001", {
    id_type_acteur: "TYPACT001",
    id_acteur: "ATH002",
    id_federation: "FED002",
    date_selection: "2026-06-02",
    id_statut_selection: "SELECTIONNE",
  })
  const selCoach = await teamMod.createTeamSelection("EQN001", {
    id_type_acteur: "TYPACT002",
    id_acteur: "COA001",
    id_federation: "FED001",
    date_selection: "2026-06-03",
    id_statut_selection: "SELECTIONNE",
  })
  const selMedCoc = await teamMod.createTeamSelection("EQN001", {
    id_type_acteur: "TYPACT003",
    id_acteur: "MED001",
    id_federation: "",
    date_selection: "2026-06-04",
    id_statut_selection: "SELECTIONNE",
    observation: "Médecin institutionnel COC",
  })
  assert.equal(selMedCoc.id_federation, "")
  assert.equal(selMedCoc.is_institutional_coc, true)

  // Aucune affectation automatique dans SELECTIONS_ATHLETES ou AFFECTATIONS_STAFF
  assert.equal(sim.eqnTables.SELECTIONS_ATHLETES.length, 0)
  assert.equal(sim.eqnTables.AFFECTATIONS_STAFF.length, 0)

  // Les compteurs reflètent SELECTIONS_EQUIPES_NATIONALES (4) et non la base acteurs entière
  const summary = await teamMod.getTeamSummaryCounts({ fresh: true })
  assert.equal(summary.byTeam.EQN001.selectedMembers, 4)
  assert.equal(summary.byTeam.EQN001.federations, 2)

  // 8. Créer 2 campagnes (préparation avant compétition + déplacement compétition), saison héritée
  const campPrep = await teamMod.createNationalTeamCampaign("EQN001", {
    nom_campagne: "Stage de préparation Kinshasa",
    date_debut: "2026-07-01",
    date_fin: "2026-07-20",
    lieu: "Kinshasa",
    objectif: "Préparation physique et cohésion",
    id_statut_campagne: "PLANIFIEE",
  })
  const campComp = await teamMod.createNationalTeamCampaign("EQN001", {
    nom_campagne: "Déplacement et compétition — JA Accra 2026",
    date_debut: "2026-08-05",
    date_fin: "2026-08-26",
    lieu: "Accra",
    objectif: "Participation officielle aux épreuves",
    id_statut_campagne: "ACTIVE",
  })
  assert.equal(campPrep.id_saison, "SAI2026")
  assert.equal(campComp.id_saison, "SAI2026")
  // Toujours aucune affectation automatique lors de la création des campagnes
  assert.equal(sim.eqnTables.SELECTIONS_ATHLETES.length, 0)
  assert.equal(sim.eqnTables.AFFECTATIONS_STAFF.length, 0)

  // 9. Affecter des sous-ensembles distincts aux 2 campagnes
  await teamMod.createCampaignSelection("EQN001", {
    id_campagne: campPrep.id_campagne,
    id_selection_equipe: selAth1.id_selection_equipe,
    date_selection: "2026-06-20",
    id_statut_selection: "SELECTIONNE",
  })
  await teamMod.createStaffAssignment("EQN001", {
    id_campagne: campPrep.id_campagne,
    id_selection_equipe: selCoach.id_selection_equipe,
    id_role_staff: "ROLE_ENTRAINEUR_PRINCIPAL",
    date_debut: "2026-07-01",
    date_fin: "2026-07-20",
  })

  await teamMod.createCampaignSelection("EQN001", {
    id_campagne: campComp.id_campagne,
    id_selection_equipe: selAth1.id_selection_equipe,
    date_selection: "2026-07-25",
    id_statut_selection: "SELECTIONNE",
  })
  await teamMod.createCampaignSelection("EQN001", {
    id_campagne: campComp.id_campagne,
    id_selection_equipe: selAth2.id_selection_equipe,
    date_selection: "2026-07-25",
    id_statut_selection: "SELECTIONNE",
  })
  await teamMod.createStaffAssignment("EQN001", {
    id_campagne: campComp.id_campagne,
    id_selection_equipe: selMedCoc.id_selection_equipe,
    id_role_staff: "ROLE_MEDECIN",
    date_debut: "2026-08-05",
    date_fin: "2026-08-26",
  })

  assert.equal(sim.eqnTables.SELECTIONS_ATHLETES.length, 3)
  assert.equal(sim.eqnTables.AFFECTATIONS_STAFF.length, 2)
  assert.equal(sim.eqnTables.AFFECTATIONS_STAFF[0].id_selection_equipe, selCoach.id_selection_equipe)
  assert.equal(sim.eqnTables.AFFECTATIONS_STAFF[1].id_selection_equipe, selMedCoc.id_selection_equipe)

  // 10. Engager la campagne dans un programme compatible de COMP0001
  const engagement = await compMod.createCampaignEngagement("COMP0001", {
    id_programme_competition: "PRG0001",
    id_campagne: campComp.id_campagne,
    id_statut_engagement: "CONFIRME",
    date_engagement: "2026-08-01",
    observation: "Engagement officiel Team Léopard",
  })
  assert.equal(engagement.id_programme_competition, "PRG0001")
  assert.equal(engagement.id_campagne, campComp.id_campagne)
  // Ne jamais affecter arbitrairement la première fédération à id_federation_responsable
  assert.equal(engagement.id_federation_responsable, "")
  // Aucun résultat, médaille ou participation effective créé par ce parcours
  assert.equal(sim.compTables.RESULTATS.length, 0)
  assert.equal(sim.compTables.MEDAILLES.length, 0)
  assert.equal(sim.compTables.PARTICIPATIONS_ACTEURS_COMPETITION.length, 0)
})

test("cas de refus (1 à 8) : doublons, fédération non rattachée, sélection étrangère, autre compétition, blocages d'édition", async () => {
  const sim = createSimulatedWorkspace()
  const { teamMod, compMod } = await sim.loadModules()

  // 1. Doublon de fédération dans une même délégation
  assert.throws(
    () =>
      validateTeamInput({
        id_saison: "SAI2026",
        id_competition: "COMP0001",
        nom_equipe_nationale: "TEAM LÉOPARD — JA ACCRA 2026",
        federation_ids: ["FED001", "FED001"],
        statut: "ACTIF",
      }),
    /deux fois/i,
  )

  const del1 = await teamMod.createNationalTeam({
    id_saison: "SAI2026",
    id_competition: "COMP0001",
    nom_equipe_nationale: "TEAM LÉOPARD — JA ACCRA 2026",
    federation_ids: ["FED001", "FED002"],
    statut: "ACTIF",
  })
  const del2 = await teamMod.createNationalTeam({
    id_saison: "SAI2026",
    id_competition: "COMP0002",
    nom_equipe_nationale: "TEAM LÉOPARD — FRANCOPHONIE 2026",
    federation_ids: ["FED001"],
    statut: "ACTIF",
  })

  // 2. Doublon de sélection d'un même participant dans la MÊME délégation (refusé)
  //    mais même personne dans une AUTRE délégation (autorisé)
  const selDel1Ath1 = await teamMod.createTeamSelection(del1.id_equipe_nationale, {
    id_type_acteur: "TYPACT001",
    id_acteur: "ATH001",
    id_federation: "FED001",
    date_selection: "2026-06-01",
    id_statut_selection: "SELECTIONNE",
  })
  await assert.rejects(
    teamMod.createTeamSelection(del1.id_equipe_nationale, {
      id_type_acteur: "TYPACT001",
      id_acteur: "ATH001",
      id_federation: "FED001",
      date_selection: "2026-06-15",
      id_statut_selection: "PRESELECTIONNE",
    }),
    /déjà sélectionnée dans cette délégation/i,
  )
  const selDel2Ath1 = await teamMod.createTeamSelection(del2.id_equipe_nationale, {
    id_type_acteur: "TYPACT001",
    id_acteur: "ATH001",
    id_federation: "FED001",
    date_selection: "2026-09-01",
    id_statut_selection: "SELECTIONNE",
  })
  assert.equal(selDel2Ath1.id_equipe_nationale, del2.id_equipe_nationale)

  // 3. Sélection avec une fédération NON rattachée à la délégation (FED003)
  await assert.rejects(
    teamMod.createTeamSelection(del1.id_equipe_nationale, {
      id_type_acteur: "TYPACT001",
      id_acteur: "ATH003",
      id_federation: "FED003",
      date_selection: "2026-06-05",
      id_statut_selection: "SELECTIONNE",
    }),
    /n’est pas rattachée à cette délégation/i,
  )

  const selDel1Coach = await teamMod.createTeamSelection(del1.id_equipe_nationale, {
    id_type_acteur: "TYPACT002",
    id_acteur: "COA001",
    id_federation: "FED001",
    date_selection: "2026-06-05",
    id_statut_selection: "SELECTIONNE",
  })
  const selDel2Coach = await teamMod.createTeamSelection(del2.id_equipe_nationale, {
    id_type_acteur: "TYPACT002",
    id_acteur: "COA001",
    id_federation: "FED001",
    date_selection: "2026-09-02",
    id_statut_selection: "SELECTIONNE",
  })

  const camp1 = await teamMod.createNationalTeamCampaign(del1.id_equipe_nationale, {
    nom_campagne: "Campagne Accra",
    date_debut: "2026-08-05",
    date_fin: "2026-08-25",
    lieu: "Accra",
    id_statut_campagne: "ACTIVE",
  })

  // 4. Affectation à une campagne d'une sélection issue d'une AUTRE délégation (athlète et staff)
  await assert.rejects(
    teamMod.createCampaignSelection(del1.id_equipe_nationale, {
      id_campagne: camp1.id_campagne,
      id_selection_equipe: selDel2Ath1.id_selection_equipe,
      date_selection: "2026-08-01",
      id_statut_selection: "SELECTIONNE",
    }),
    /autre délégation/i,
  )
  await assert.rejects(
    teamMod.createStaffAssignment(del1.id_equipe_nationale, {
      id_campagne: camp1.id_campagne,
      id_selection_equipe: selDel2Coach.id_selection_equipe,
      id_role_staff: "ROLE_ENTRAINEUR_PRINCIPAL",
      date_debut: "2026-08-05",
    }),
    /autre délégation/i,
  )

  // 5. Doublon d'affectation pour la même campagne et la même sélection (athlète et staff)
  await teamMod.createCampaignSelection(del1.id_equipe_nationale, {
    id_campagne: camp1.id_campagne,
    id_selection_equipe: selDel1Ath1.id_selection_equipe,
    date_selection: "2026-08-01",
    id_statut_selection: "SELECTIONNE",
  })
  await assert.rejects(
    teamMod.createCampaignSelection(del1.id_equipe_nationale, {
      id_campagne: camp1.id_campagne,
      id_selection_equipe: selDel1Ath1.id_selection_equipe,
      date_selection: "2026-08-02",
      id_statut_selection: "SELECTIONNE",
    }),
    /déjà affecté/i,
  )
  await teamMod.createStaffAssignment(del1.id_equipe_nationale, {
    id_campagne: camp1.id_campagne,
    id_selection_equipe: selDel1Coach.id_selection_equipe,
    id_role_staff: "ROLE_ENTRAINEUR_PRINCIPAL",
    date_debut: "2026-08-05",
  })
  await assert.rejects(
    teamMod.createStaffAssignment(del1.id_equipe_nationale, {
      id_campagne: camp1.id_campagne,
      id_selection_equipe: selDel1Coach.id_selection_equipe,
      id_role_staff: "ROLE_ENTRAINEUR_PRINCIPAL",
      date_debut: "2026-08-06",
    }),
    /déjà affecté/i,
  )

  // 6. Engagement dans un programme d'une AUTRE compétition (COMP0002 / PRG0002)
  await assert.rejects(
    compMod.createCampaignEngagement("COMP0002", {
      id_programme_competition: "PRG0002",
      id_campagne: camp1.id_campagne,
      id_statut_engagement: "CONFIRME",
      date_engagement: "2026-08-10",
    }),
    /autre compétition/i,
  )

  // 7. Changement de compétition de référence quand des engagements existent déjà
  await compMod.createCampaignEngagement("COMP0001", {
    id_programme_competition: "PRG0001",
    id_campagne: camp1.id_campagne,
    id_statut_engagement: "CONFIRME",
    date_engagement: "2026-08-01",
  })
  await assert.rejects(
    teamMod.updateNationalTeam(del1.id_equipe_nationale, {
      id_saison: "SAI2026",
      id_competition: "COMP0002",
      nom_equipe_nationale: "TEAM LÉOPARD — JA ACCRA 2026",
      federation_ids: ["FED001", "FED002"],
      statut: "ACTIF",
    }),
    /déjà engagées/i,
  )

  // 8. Retrait d'une fédération encore utilisée par une sélection de participant (FED001)
  await assert.rejects(
    teamMod.updateNationalTeam(del1.id_equipe_nationale, {
      id_saison: "SAI2026",
      id_competition: "COMP0001",
      nom_equipe_nationale: "TEAM LÉOPARD — JA ACCRA 2026",
      federation_ids: ["FED002"],
      statut: "ACTIF",
    }),
    /encore associée à/i,
  )
  // Retirer FED002 (non utilisée par une sélection) reste autorisé
  const updatedDel1 = await teamMod.updateNationalTeam(del1.id_equipe_nationale, {
    id_saison: "SAI2026",
    id_competition: "COMP0001",
    nom_equipe_nationale: "TEAM LÉOPARD — JA ACCRA 2026",
    federation_ids: ["FED001"],
    statut: "ACTIF",
  })
  assert.deepEqual([...updatedDel1.federation_ids], ["FED001"])
})

test("cas de refus (9) : contrôle d'autorisation serveur AUT-SPT WRITE et transmission d'erreur structurée", async () => {
  let allowWrite = false
  const mutationMod = await loadServerModule(process.cwd(), "lib/competitions/mutation.ts", {
    "node:crypto": {
      randomUUID: () => "uuid-1",
      createHash: () => ({ update: () => ({ digest: () => "hash-1" }) }),
    },
    "next/server": {
      NextResponse: {
        json: (body: unknown, init?: { status?: number }) => ({ status: init?.status ?? 200, body }),
      },
    },
    "@/lib/auth": {
      getSession: async () => ({ idUser: "USR_VIEWER", nom: "Lecteur" }),
    },
    "@/lib/auth/authorization": {
      authorizeWithSource: async () => (allowWrite ? { allowed: true } : { allowed: false, reason: "FORBIDDEN" }),
    },
    "@/lib/users/data": {
      getAuthorizationsForUser: async () => [],
    },
    "@/lib/users/google-adapter": {
      createGoogleUsersSheetsAdapter: () => ({}),
    },
    "@/lib/users/repository": {
      UsersRepository: class {
        async getAuditLog() {
          return []
        }
      },
    },
    "@/lib/audit/logger": {
      writeAudit: async () => undefined,
    },
  })

  const makeReq = () =>
    new Request("http://localhost/api/equipes-nationales", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ row: { nom_equipe_nationale: "Test" } }),
    })

  // Sans AUT-SPT WRITE -> 403
  const forbidden = await mutationMod.runSportMutation(
    makeReq(),
    { action: "CREATION_EQUIPE_NATIONALE", typeObjet: "EQUIPE_NATIONALE" },
    async () => ({ row: {}, objectId: "EQN001" }),
  )
  assert.equal(forbidden.status, 403)

  // Avec AUT-SPT WRITE + erreur structurée PARTIAL_DELEGATION_CREATION -> 502 + details
  allowWrite = true
  const partialRes = await mutationMod.runSportMutation(
    makeReq(),
    { action: "CREATION_EQUIPE_NATIONALE", typeObjet: "EQUIPE_NATIONALE" },
    async () => {
      const err = Object.assign(new Error("Échec partiel"), {
        status: 502,
        code: "PARTIAL_DELEGATION_CREATION",
        details: { partialTeamId: "EQN001", attachedFederationIds: [], missingFederationIds: ["FED001"] },
      })
      throw err
    },
  )
  assert.equal(partialRes.status, 502)
  assert.equal(partialRes.body.code, "PARTIAL_DELEGATION_CREATION")
  assert.equal(partialRes.body.details.partialTeamId, "EQN001")
})

test("robustesse : classeur vide, 0 sélections, 0 campagnes, références manquantes, lecture partielle en échec", async () => {
  const simEmpty = createSimulatedWorkspace()
  const { teamMod: emptyMod } = await simEmpty.loadModules()

  // Classeur vide
  assert.equal((await emptyMod.getNationalTeams({ fresh: true })).length, 0)
  assert.equal((await emptyMod.getTeamSelections("EQN001", { fresh: true })).length, 0)
  assert.equal((await emptyMod.getNationalTeamCampaigns("EQN001", { fresh: true })).length, 0)
  const emptySummary = await emptyMod.getTeamSummaryCounts({ fresh: true })
  assert.equal(emptySummary.totalSelectedMembers, 0)
  assert.equal(emptySummary.totalCampaigns, 0)
  assert.equal(emptySummary.totalStaff, 0)

  // Références manquantes + jamais interpréter id_saison comme id_federation
  const simMissing = createSimulatedWorkspace({
    initialEqn: {
      EQUIPES_NATIONALES: [
        {
          id_equipe_nationale: "EQN009",
          id_saison: "SAI_INCONNUE",
          nom_equipe_nationale: "Délégation historique",
          statut: "ACTIF",
          observation: "",
          id_competition: "COMP_INCONNUE",
        },
      ],
      FEDERATIONS_EQUIPES_NATIONALES: [
        {
          id_rattachement_equipe: "RFE0001",
          id_equipe_nationale: "EQN009",
          id_federation: "FED_INCONNUE",
          observation: "",
        },
      ],
    },
  })
  const { teamMod: missingMod } = await simMissing.loadModules()
  const teamsWithMissing = await missingMod.getNationalTeams({ fresh: true })
  assert.equal(teamsWithMissing.length, 1)
  assert.equal(teamsWithMissing[0].id_saison, "SAI_INCONNUE")
  assert.equal(teamsWithMissing[0].id_federation, undefined)
  assert.deepEqual([...teamsWithMissing[0].federation_ids], ["FED_INCONNUE"])
  assert.equal(teamsWithMissing[0].competition_label, "")
  assert.equal(teamsWithMissing[0].season_label, "")

  // Échec partiel de lecture sur 07_COMPETITIONS : la lecture des délégations reste fonctionnelle
  simMissing.setFailReadBook("SPREADSHEET_COMP")
  const teamsUnderPartialReadFailure = await missingMod.getNationalTeams({ fresh: true })
  assert.equal(teamsUnderPartialReadFailure.length, 1)
  assert.equal(teamsUnderPartialReadFailure[0].id_equipe_nationale, "EQN009")
})

test("robustesse : échec entre EQUIPES_NATIONALES et FEDERATIONS_EQUIPES_NATIONALES + reprise idempotente sans doublon", async () => {
  const sim = createSimulatedWorkspace({ failAppendOnSheet: "FEDERATIONS_EQUIPES_NATIONALES" })
  const { teamMod } = await sim.loadModules()

  type PartialErr = {
    status?: number
    code?: string
    details?: { partialTeamId: string; missingFederationIds: string[] }
  }
  const caught = (await teamMod
    .createNationalTeam({
      id_saison: "SAI2026",
      id_competition: "COMP0001",
      nom_equipe_nationale: "TEAM LÉOPARD — JA ACCRA 2026",
      federation_ids: ["FED001", "FED002"],
      statut: "ACTIF",
    })
    .then(
      () => null,
      (error: unknown) => error as PartialErr,
    )) as PartialErr | null

  assert.ok(caught, "Une erreur structurée doit être levée")
  assert.equal(caught.status, 502)
  assert.equal(caught.code, "PARTIAL_DELEGATION_CREATION")
  assert.equal(caught.details?.partialTeamId, "EQN001")
  assert.deepEqual([...(caught.details?.missingFederationIds || [])], ["FED001", "FED002"])
  assert.equal(sim.eqnTables.EQUIPES_NATIONALES.length, 1)
  assert.equal(sim.eqnTables.FEDERATIONS_EQUIPES_NATIONALES.length, 0)

  // Rétablissement du réseau + nouvelle tentative avec resume_team_id : ne crée PAS une deuxième délégation
  sim.setFailAppendSheet("")
  const recovered = await teamMod.createNationalTeam({
    id_saison: "SAI2026",
    id_competition: "COMP0001",
    nom_equipe_nationale: "TEAM LÉOPARD — JA ACCRA 2026",
    federation_ids: ["FED001", "FED002"],
    statut: "ACTIF",
    resume_team_id: caught.details?.partialTeamId,
  })

  assert.equal(recovered.id_equipe_nationale, "EQN001")
  assert.deepEqual([...recovered.federation_ids], ["FED001", "FED002"])
  assert.equal(sim.eqnTables.EQUIPES_NATIONALES.length, 1)
  assert.equal(sim.eqnTables.FEDERATIONS_EQUIPES_NATIONALES.length, 2)
})

test("robustesse : référence d'engagement orpheline dans 07_COMPETITIONS et validations pures", async () => {
  const sim = createSimulatedWorkspace({
    initialComp: {
      ENGAGEMENTS_CAMPAGNES_PROGRAMMES: [
        {
          id_engagement_campagne: "ENG0001",
          id_programme_competition: "PRG0001",
          id_campagne: "CAM_ORPHELINE",
          id_statut_engagement: "CONFIRME",
          date_engagement: "2026-08-01",
          observation: "Engagement historique",
          id_federation_source: "",
          reference_source: "",
        },
      ],
    },
  })
  const { compMod } = await sim.loadModules()
  const engagements = await compMod.getCampaignEngagements({ competitionId: "COMP0001", fresh: true })
  assert.equal(engagements.length, 1)
  assert.equal(engagements[0].campaign_missing, true)

  const competition: Competition = {
    id_competition: "COMP0001",
    nom_competition: "Jeux Africains Accra",
    id_type_competition: "TYPE_JA",
    niveau_competition: "CONTINENTAL",
    edition: "2026",
    est_multisport: "OUI",
    date_debut: "2026-08-10",
    date_fin: "2026-08-25",
    pays: "Ghana",
    ville: "Accra",
    lieu: "",
    statut: "PLANIFIEE",
    statut_normalise: "PLANIFIEE",
    observations: "",
  }
  const report = competitionQuality({
    competition,
    programs: [
      {
        id_programme_competition: "PRG0001",
        id_competition: "COMP0001",
        id_epreuve: "EPR001",
        id_categorie_age: "",
        id_sexe: "",
        date_debut: "",
        date_fin: "",
        observations: "",
      },
    ],
    engagements,
    participations: [],
    results: [],
    eventsAvailable: true,
  })
  assert.equal(report.issues.some((item) => item.code === "ENGAGEMENT_CAMPAIGN_MISSING:ENG0001" && item.blockingWrite), true)

  // Validations pures
  assert.equal(proposeDelegationName({ label: "JA ACCRA", edition: "2024" }), "TEAM LÉOPARD — JA ACCRA 2024")
  assert.throws(() => validateTeamInput({ id_saison: "SAI2026", id_competition: "COMP0001", nom_equipe_nationale: "X", statut: "ACTIF", federation_ids: [] }), /au moins une fédération/i)
  assert.throws(() => validateTeamSelectionInput({ id_type_acteur: "INCONNU", id_acteur: "ATH1", date_selection: "2026-01-01", id_statut_selection: "SELECTIONNE" }))
  assert.throws(() => validateCampaignInput({ nom_campagne: "C", date_debut: "2026-05-10", date_fin: "2026-05-01", lieu: "Kinshasa", id_statut_campagne: "PLANIFIEE" }))
  assert.throws(() => validateMobilizationInput({ id_campagne: "CAM1", date_selection: "2026-01-01", id_statut_selection: "SELECTIONNE" }, { requireTeamSelection: true }))
  assert.throws(() => validateStaffAssignmentInput({ id_campagne: "CAM1", id_selection_equipe: "", id_role_staff: "ROLE", date_debut: "2026-01-01" }))
  assert.throws(() => validateStaffAssignmentInput({ id_campagne: "CAM1", id_selection_equipe: "SEQ0001", id_type_acteur: "ATHLETE", id_role_staff: "ROLE", date_debut: "2026-01-01" }))
})

test("invariants UI : fiche longue verticale sans onglets, chargements différés, pas d'évolutions legacy ni de résultats", async () => {
  const [detailPage, detailClient, campaignsUi, teamSelectionsUi, engagementsUi] = await Promise.all([
    readRepoFile("app/dashboard/equipes-nationales/[id]/page.tsx"),
    readRepoFile("app/dashboard/equipes-nationales/[id]/team-detail-client.tsx"),
    readRepoFile("components/dashboard/national-team-campaigns.tsx"),
    readRepoFile("components/dashboard/team-selections.tsx"),
    readRepoFile("components/dashboard/campaign-engagements.tsx"),
  ])

  assert.doesNotMatch(detailClient, /<Tabs|TabsList|TabsTrigger|TabsContent/)
  for (const anchor of ["#identite", "#selections-equipe", "#campagnes", "#mobilisations", "#staff", "#engagements", "#documents"]) {
    assert.match(detailClient, new RegExp(anchor))
  }
  assert.doesNotMatch(detailClient, /#evolutions|EVOLUTIONS_EQUIPES_NATIONALES/)
  assert.doesNotMatch(detailPage, /getTeamEvolutions|getCompetitions|getCompetitionPrograms|getCampaignEngagements|getDocumentsForEntity/)
  assert.match(detailClient, /\/api\/equipes-nationales\/\$\{encodeURIComponent\(team\.id_equipe_nationale\)\}\/engagements/)
  assert.match(detailClient, /\/api\/equipes-nationales\/\$\{encodeURIComponent\(team\.id_equipe_nationale\)\}\/documents/)
  assert.doesNotMatch(detailClient, /id_resultat|id_medaille|classement|score/i)

  // Pas de sélecteur de saison contradictoire dans le formulaire de campagne
  assert.match(campaignsUi, /Saison \(héritée de la délégation\)/)
  assert.doesNotMatch(campaignsUi, /Saison \(contexte\)/)

  // Choix explicite fédération représentée vs institutionnel COC dans TeamSelections
  assert.match(teamSelectionsUi, /Fédération représentée/)
  assert.match(teamSelectionsUi, /Institutionnel COC/)

  // Tolérance aux références introuvables dans CampaignEngagements
  assert.match(engagementsUi, /Référence introuvable/)
})
