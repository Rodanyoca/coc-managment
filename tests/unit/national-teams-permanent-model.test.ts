import assert from "node:assert/strict"
import test from "node:test"
import { projectAthleteSportHistory } from "../../lib/athletes/sport-history.ts"
import {
  ATHLETE_MOBILIZATION_HEADERS,
  CAMPAIGN_HEADERS,
  NATIONAL_TEAM_HEADERS,
  STAFF_ASSIGNMENT_HEADERS,
  TEAM_FEDERATION_HEADERS,
  TEAM_SELECTION_HEADERS,
} from "../../lib/equipes-nationales/types.ts"

// Suite de compatibilité conservée après migration du modèle permanent vers les délégations de compétition.
// Le scénario complet, les cas de refus et la robustesse sont couverts dans national-teams-delegation-model.test.ts.

test("les en-têtes physiques du classeur 08_EQUIPES_NATIONALES correspondent au modèle Délégations COC", () => {
  assert.deepEqual([...NATIONAL_TEAM_HEADERS], [
    "id_equipe_nationale",
    "id_saison",
    "nom_equipe_nationale",
    "statut",
    "observation",
    "id_competition",
  ])
  assert.deepEqual([...TEAM_FEDERATION_HEADERS], [
    "id_rattachement_equipe",
    "id_equipe_nationale",
    "id_federation",
    "observation",
  ])
  assert.deepEqual([...TEAM_SELECTION_HEADERS], [
    "id_selection_equipe",
    "id_equipe_nationale",
    "id_type_acteur",
    "id_acteur",
    "date_selection",
    "id_statut_selection",
    "observation",
    "id_federation",
  ])
  assert.equal(CAMPAIGN_HEADERS.includes("id_saison"), true)
  assert.equal(ATHLETE_MOBILIZATION_HEADERS.includes("id_selection_equipe"), true)
  assert.equal(STAFF_ASSIGNMENT_HEADERS.includes("id_selection_equipe"), true)
})

test("historique athlète compatible avec le schéma EQUIPES_NATIONALES + SELECTIONS_EQUIPES_NATIONALES", () => {
  const history = projectAthleteSportHistory("ATH001", {
    EQUIPES_NATIONALES: [
      {
        id_equipe_nationale: "EQN001",
        id_saison: "SAI2026",
        nom_equipe_nationale: "TEAM LÉOPARD — JA ACCRA 2024",
        statut: "ACTIF",
        observation: "",
        id_competition: "COMP0001",
      },
    ],
    SELECTIONS_EQUIPES_NATIONALES: [
      {
        id_selection_equipe: "SEQ0001",
        id_equipe_nationale: "EQN001",
        id_type_acteur: "TYPACT001",
        id_acteur: "ATH001",
        date_selection: "2026-02-01",
        id_statut_selection: "SELECTIONNE",
        observation: "",
        id_federation: "FED001",
      },
    ],
    CAMPAGNES_EQUIPES_NATIONALES: [],
    SELECTIONS_ATHLETES: [],
    PARTICIPATIONS_ACTEURS_COMPETITION: [],
    ENGAGEMENTS_CAMPAGNES_PROGRAMMES: [],
    PROGRAMMES_COMPETITION: [],
    COMPETITIONS: [],
  })
  assert.equal(history.teams.length, 1)
  assert.equal(history.teams[0].id_equipe_nationale, "EQN001")
  assert.equal(history.teams[0].nom_equipe_nationale, "TEAM LÉOPARD — JA ACCRA 2024")
})
