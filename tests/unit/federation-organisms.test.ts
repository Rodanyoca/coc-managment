import assert from "node:assert/strict"
import test from "node:test"
import { createRequire } from "node:module"
import { filterOrganisms, organismLabel } from "../../lib/federations/organisms-model.ts"
const require = createRequire(import.meta.url)
const { harness } = require("../helpers/federation-organisms.cjs")
const { harness: identification } = require("../helpers/federation-identification.cjs")

test("recherche locale par nom et sigle, sans casse ni accents, catégories distinctes", () => {
  const items = [{ id: "C", name: "Confédération africaine", acronym: "CAF", categoryId: "CATEN002" }, { id: "I", name: "Fédération mondiale", acronym: "FM", categoryId: "CATEN003" }]
  assert.equal(filterOrganisms(items, "continental", "CONFEDERATION")[0]?.id, "C")
  assert.equal(filterOrganisms(items, "continental", "caf")[0]?.id, "C")
  assert.equal(filterOrganisms(items, "continental", "mondiale").length, 0)
  assert.equal(organismLabel(items[0]), "Confédération africaine — CAF")
})
test("lecture refusée, lecture indisponible et référentiel vide restent distincts", async () => {
  const h = harness(); h.state.allowed = false
  assert.equal((await h.call("GET")).status, 403); assert.equal(h.state.reads, 0)
  h.state.allowed = true; h.state.failRead = true
  assert.equal((await h.call("GET")).status, 503)
  h.state.failRead = false; h.state.entities = []
  assert.deepEqual((await h.call("GET")).body, { organisms: [], canCreate: true })
})
test("création continentale et internationale : identifiant généré, colonnes existantes, aucune fédération écrite", async () => {
  const h = harness()
  for (const [kind, category] of [["continental", "CATEN002"], ["international", "CATEN003"]]) {
    const result = await h.call("POST", { kind, name: `Organisme ${kind}`, acronym: "" })
    assert.equal(result.status, 201); assert.equal(result.body.ok, true)
    assert.equal(result.body.organism.categoryId, category)
    assert.match(result.body.organism.id, /^RDCENT\d{3}$/)
  }
  assert.deepEqual(h.state.writes.map((write: { sheetName: string }) => write.sheetName), ["ENTITES", "ENTITES"])
  assert.equal(new Set(h.state.entities.map((row: { id_entite: string }) => row.id_entite)).size, 3)
})
test("création de référentiel réservée aux super-administrateurs actifs hors VIEWER", async () => {
  for (const session of [null, { estSuperAdmin: false, typeUser: "ADMIN" }, { estSuperAdmin: true, typeUser: "VIEWER" }, { estSuperAdmin: true, typeUser: "ADMIN", doitChangerMotDePasse: true }]) {
    const h = harness(); h.state.session = session
    assert.equal((await h.call("POST", { kind: "continental", name: "Test" })).status, 403)
    assert.equal(h.state.reads, 0); assert.equal(h.state.writes.length, 0)
    if (session) assert.equal((await h.call("GET")).body.canCreate, false)
  }
})
test("validation et doublons nom ou sigle : organisme existant proposé, sans nouvelle écriture", async () => {
  const h = harness()
  for (const body of [null, [], { kind: "national", name: "Nom" }, { kind: "continental", name: " " }, { kind: "continental", name: "Nom", acronym: 2 }]) assert.equal((await h.call("POST", body)).status, 400)
  for (const body of [{ kind: "continental", name: " confédération africaine " }, { kind: "continental", name: "Autre", acronym: "caf" }]) {
    const response = await h.call("POST", body)
    assert.equal(response.status, 409); assert.equal(response.body.existing.id, "RDCENT001")
  }
  assert.equal(h.state.writes.length, 0)
})
test("deux créations concurrentes identiques ne créent qu’une ligne", async () => {
  const h = harness(), input = { kind: "international", name: "Nouveau" }
  const responses = await Promise.all([h.call("POST", input), h.call("POST", input)])
  assert.deepEqual(responses.map(item => item.status), [201, 409]); assert.equal(h.state.writes.length, 1)
})
test("erreurs lecture, écriture et confirmation ne produisent pas de faux succès ou détail privé", async () => {
  for (const stage of ["failRead", "failWrite", "failConfirm", "badSchema"]) {
    const h = harness(); h.state[stage] = true
    const result = await h.call("POST", { kind: "international", name: "Nouveau" })
    assert.equal(result.status, 503); assert.doesNotMatch(JSON.stringify(result.body), /private/)
  }
  const h = harness(); h.state.categories = []
  assert.equal((await h.call("POST", { kind: "international", name: "Nouveau" })).status, 400); assert.equal(h.state.writes.length, 0)
})
test("sauvegarde : catégorie vérifiée, dates et observations conservées, noms et sigles relus", async () => {
  const h = identification()
  h.state.entities.push({ id_entite: "NEW-C", id_categorie_entite: "CATEN002", nom_officiel: "Confédération nouvelle", sigle: "CN" })
  Object.assign(h.state.federations[0], { date_affiliation_continentale: "2020-01-01", observations: "Conserver" })
  assert.equal((await h.put({ id: "SYN-A", row: { id_entite_internationale: "NEW-C" } })).status, 400)
  assert.equal((await h.put({ id: "SYN-A", row: { id_entite_continentale: "NEW-C" } })).status, 200)
  const result = await h.readDetail()
  assert.equal(result.federation.nom_entite_continentale, "Confédération nouvelle")
  assert.equal(result.continental.sigle_entite, "CN")
  assert.equal(h.state.federations[0].date_affiliation_continentale, "2020-01-01")
  assert.equal(h.state.federations[0].observations, "Conserver")
})
