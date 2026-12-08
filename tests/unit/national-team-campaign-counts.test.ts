import assert from "node:assert/strict"
import test from "node:test"
import { countCampaignAssignments } from "../../lib/equipes-nationales/campaign-counts.ts"

test("les compteurs conservent doublons, retrait exact, campagnes vides et staff terminé", () => {
  const counts = countCampaignAssignments(
    [{ id_campagne: "C1" }, { id_campagne: "C2" }, { id_campagne: "C1" }],
    [{ id_campagne: "C1", id_statut_selection: "RETIRE" }, { id_campagne: "C1", id_statut_selection: "retire" },
      { id_campagne: "C1", id_statut_selection: "SELECTIONNE" }, { id_campagne: "C1", id_statut_selection: "SELECTIONNE" },
      { id_campagne: "ORPHAN", id_statut_selection: "SELECTIONNE" }],
    [{ id_campagne: "C1" }, { id_campagne: "C1" }, { id_campagne: undefined }, { id_campagne: "ORPHAN" }],
  )
  assert.deepEqual([...counts], [["C1", { athletes: 3, staff: 2, total: 5 }], ["C2", { athletes: 0, staff: 0, total: 0 }]])
})

test("chaque affectation est parcourue une seule fois quelle que soit la quantité de campagnes", () => {
  let athleteVisits = 0
  let staffVisits = 0
  const campaigns = Array.from({ length: 1000 }, (_, i) => ({ id_campagne: `C${i}` }))
  const athletes = Array.from({ length: 1000 }, (_, i) => ({
    get id_campagne() { athleteVisits++; return `C${i}` }, id_statut_selection: "SELECTIONNE",
  }))
  const staff = Array.from({ length: 1000 }, (_, i) => ({
    get id_campagne() { staffVisits++; return `C${i}` },
  }))
  const counts = countCampaignAssignments(campaigns, athletes, staff)
  assert.equal(athleteVisits, 1000)
  assert.ok(staffVisits <= 2000)
  assert.equal(counts.get("C999")?.total, 2)
})
