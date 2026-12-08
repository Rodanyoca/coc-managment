import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"
import { proposeDelegationName, validateTeamInput } from "../../lib/equipes-nationales/validation.ts"

test("une délégation COC exige saison, compétition, nom, statut et au moins une fédération", () => {
  const row = validateTeamInput({
    id_saison: "SAI2026",
    id_competition: "COMP0001",
    nom_equipe_nationale: "TEAM LÉOPARD — JA ACCRA 2024",
    federation_ids: ["FED001", "FED002"],
    statut: "ACTIF",
    observation: "Délégation multisport",
  })
  assert.equal(row.id_saison, "SAI2026")
  assert.equal(row.id_competition, "COMP0001")
  assert.deepEqual(row.federation_ids, ["FED001", "FED002"])
  assert.equal(row.statut, "ACTIF")
  assert.equal(proposeDelegationName({ label: "JA ACCRA", edition: "2024" }), "TEAM LÉOPARD — JA ACCRA 2024")
})

test("le formulaire de délégation demande saison, compétition, nom et multi-sélection de fédérations", async () => {
  const source = await readFile(new URL("../../components/dashboard/national-team-form.tsx", import.meta.url), "utf8")
  assert.match(source, /Saison \*/)
  assert.match(source, /Compétition de référence \*/)
  assert.match(source, /Fédérations représentées \*/)
  assert.match(source, /proposeDelegationName/)
})

test("une campagne hérite de la saison de la délégation sans bornage bloquant de préparation", async () => {
  const source = await readFile(new URL("../../lib/equipes-nationales/data.ts", import.meta.url), "utf8")
  assert.doesNotMatch(source, /assertCampaignPeriodWithinTeam/)
  assert.match(source, /id_saison:\s*context\.team\.id_saison/)
})

test("la vue globale liste les délégations de façon compacte avec saison, compétition et pagination partagée", async () => {
  const [page, client] = await Promise.all([
    readFile(new URL("../../app/dashboard/equipes-nationales/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../../app/dashboard/equipes-nationales/teams-client.tsx", import.meta.url), "utf8"),
  ])
  assert.match(page, /getNationalTeams\(\{\s*fresh:\s*true\s*\}\)/)
  assert.match(page, /getTeamSummaryCounts\(\{\s*fresh:\s*true\s*\}\)/)
  assert.match(client, /Délégation/)
  assert.match(client, /Saison/)
  assert.match(client, /Compétition de référence/)
  assert.doesNotMatch(client, /Fédérations représentées/)
  assert.match(client, /<ListPagination/)
})
