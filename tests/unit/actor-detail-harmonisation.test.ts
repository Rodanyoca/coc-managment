import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"

import {
  actorInitials,
  classifySecondaryLoadError,
  formatActorDate,
  formatActorSex,
  resolveActorAnchor,
  shownValue,
} from "../../lib/acteurs/detail-presentation.ts"

const read = (relativePath: string) =>
  readFile(new URL(`../../${relativePath}`, import.meta.url), "utf8")

test("normalise les valeurs présentes, absentes, longues et les initiales sans donnée fictive", () => {
  assert.equal(shownValue("  Jean-Baptiste Lumumba  "), "Jean-Baptiste Lumumba")
  assert.equal(shownValue("   "), "Non renseigné")
  assert.equal(shownValue(null, "Non renseignée"), "Non renseignée")
  assert.equal(actorInitials("Marie Claire Kalombo"), "MK")
  assert.equal(actorInitials("Émile"), "ÉM")
  assert.equal(actorInitials("", "AT"), "AT")
})

test("formate les dates valides en JJ/MM/AAAA et conserve une valeur brute sans inventer de date", () => {
  assert.equal(formatActorDate("1998-07-04"), "04/07/1998")
  assert.equal(formatActorDate("4/7/1998"), "04/07/1998")
  assert.equal(formatActorDate(""), "Non renseignée")
  assert.equal(formatActorDate("2025-02-30"), "2025-02-30")
  assert.equal(formatActorDate("date-inconnue"), "date-inconnue")
})

test("normalise les sexes connus sans transformer une absence ou Autre en masculin", () => {
  assert.equal(formatActorSex("M"), "Masculin")
  assert.equal(formatActorSex("Homme"), "Masculin")
  assert.equal(formatActorSex("F"), "Féminin")
  assert.equal(formatActorSex("Femme"), "Féminin")
  assert.equal(formatActorSex("Autre"), "Autre")
  assert.equal(formatActorSex(""), "Non renseigné")
})

test("distingue accès refusé et indisponibilité de service sur les sections secondaires", () => {
  assert.equal(classifySecondaryLoadError(401).kind, "forbidden")
  assert.equal(classifySecondaryLoadError(403).kind, "forbidden")
  assert.equal(classifySecondaryLoadError(500).kind, "unavailable")
  assert.equal(classifySecondaryLoadError(503).kind, "unavailable")
  assert.equal(classifySecondaryLoadError(undefined).kind, "unavailable")
})

test("mappe les anciens paramètres d’onglet et ancres vers les sections verticales", () => {
  assert.equal(resolveActorAnchor("general"), "identite")
  assert.equal(resolveActorAnchor("#infos"), "identite")
  assert.equal(resolveActorAnchor("documents"), "documents")
  assert.equal(resolveActorAnchor("#parcours"), "parcours")
  assert.equal(resolveActorAnchor("equipes-nationales"), "equipes-nationales")
  assert.equal(resolveActorAnchor("selections"), "selections")
  assert.equal(resolveActorAnchor("activites"), "activites")
  assert.equal(resolveActorAnchor("inconnu"), null)
  assert.equal(resolveActorAnchor(""), null)
})

test("le layout partagé et les 6 fiches acteurs sont verticaux, sans onglets, avec compatibilité d’ancres", async () => {
  const layout = await read("components/dashboard/actor-record-layout.tsx")
  assert.doesNotMatch(layout, /components\/ui\/tabs|<Tabs|TabsList|TabsTrigger|TabsContent/)
  assert.match(layout, /resolveActorAnchor/)
  assert.match(layout, /data-testid="actor-summary"/)
  assert.match(layout, /id="documents"/)
  assert.match(layout, /whitespace-pre-line/)
  assert.match(layout, /break-words/)
  assert.match(layout, /break-all font-mono/)

  const clients = [
    ["app/dashboard/acteurs/athletes/[id]/athlete-detail-client.tsx", "Athlète"],
    ["app/dashboard/acteurs/entraineurs/[id]/entraineur-detail-client.tsx", "Entraîneur"],
    ["app/dashboard/acteurs/arbitres/[id]/arbitre-detail-client.tsx", "Arbitre"],
    ["app/dashboard/acteurs/medecins/[id]/medecin-detail-client.tsx", "Médecin"],
    ["app/dashboard/acteurs/officiels/[id]/officiel-detail-client.tsx", "Officiel"],
    ["app/dashboard/acteurs/autres/[id]/other-actor-detail-client.tsx", "Autre acteur"],
  ] as const

  for (const [file, category] of clients) {
    const source = await read(file)
    assert.doesNotMatch(source, /<Tabs|TabsTrigger|TabsContent/, `${file} ne doit plus contenir d’onglets`)
    assert.match(source, /<ActorRecordLayout/, `${file} doit utiliser ActorRecordLayout`)
    assert.match(source, new RegExp(`categoryLabel="${category}"`), `${file} doit afficher la catégorie ${category}`)
    assert.match(source, /id="identite"/, `${file} doit exposer la section Identité`)
    assert.match(source, /id="coordonnees"/, `${file} doit exposer la section Coordonnées`)
    assert.match(source, /id="identifiants"/, `${file} doit exposer la section Identifiants`)
    assert.match(source, /id="rattachement"/, `${file} doit exposer la section Rattachement`)
    assert.match(source, /id="observations"/, `${file} doit exposer la section Observations`)
    assert.doesNotMatch(source, /FIVB|FIBA|numéro de licence|Licence active/i, `${file} ne doit pas importer de règles fédérales monosport`)
  }
})

test("les sections secondaires sont différées, annulables et protégées contre les réponses tardives et les droits", async () => {
  const [sportHistory, nationalTeams, activities, accessContext, autresPage, actorsError] = await Promise.all([
    read("components/dashboard/athlete-sport-history.tsx"),
    read("components/dashboard/actor-national-teams.tsx"),
    read("components/dashboard/actor-activities.tsx"),
    read("components/dashboard/access-context.tsx"),
    read("app/dashboard/acteurs/autres/[id]/page.tsx"),
    read("app/dashboard/acteurs/error.tsx"),
  ])

  // Aucun chargement automatique au montage dans les trois chargeurs secondaires
  assert.doesNotMatch(sportHistory, /useEffect\(\s*load/)
  assert.doesNotMatch(sportHistory, /useEffect\(\(\)\s*=>\s*\{[^}]*apiFetch/)
  assert.match(sportHistory, /status: "idle"/)
  assert.match(sportHistory, /Charger l’historique sportif/)
  assert.match(sportHistory, /new AbortController\(\)/)
  assert.match(sportHistory, /store\.actorId === athleteId/)
  assert.match(sportHistory, /classifySecondaryLoadError/)

  assert.doesNotMatch(nationalTeams, /useEffect\(\(\)\s*=>\s*\{[^}]*apiFetch/)
  assert.match(nationalTeams, /status: "idle"/)
  assert.match(nationalTeams, /Charger les équipes nationales/)
  assert.match(nationalTeams, /new AbortController\(\)/)
  assert.match(nationalTeams, /store\.actorId === actorId/)
  assert.match(nationalTeams, /classifySecondaryLoadError/)

  assert.doesNotMatch(activities, /useEffect\(\(\)\s*=>\s*\{[^}]*apiFetch/)
  assert.match(activities, /useCanRead\("AUT-ADM"\)/)
  assert.match(activities, /status: "idle"/)
  assert.match(activities, /Charger les activités/)
  assert.match(activities, /new AbortController\(\)/)
  assert.match(activities, /store\.actorId === actorId/)
  assert.match(activities, /classifySecondaryLoadError/)

  // Droits de lecture exposés depuis le même contexte d'accès
  assert.match(accessContext, /export function useCanRead/)

  // Distinction panne source vs acteur introuvable
  assert.doesNotMatch(autresPage, /catch\s*\{\s*notFound\(\)\s*\}/)
  assert.match(actorsError, /role="alert"/)
  assert.match(actorsError, /Réessayer/)
})

test("la fiche athlète projette nationalite et conserve la compatibilité de lecture des champs existants", async () => {
  const athletePage = await read("app/dashboard/acteurs/athletes/[id]/page.tsx")
  const officielPage = await read("app/dashboard/acteurs/officiels/[id]/page.tsx")
  assert.match(athletePage, /nationalite:\s*row\.nationalite \|\| ""/)
  assert.match(athletePage, /idInternational:\s*row\.id_international \|\| row\.id_federation_internationale \|\| ""/)
  assert.match(athletePage, /dateExpirationPasseport:\s*row\.date_expiration_passeport \|\| row\["date_expiration passeport"\] \|\| ""/)
  assert.match(officielPage, /dateExpirationPasseport:\s*row\.date_expiration_passeport \|\| row\["date_expiration passeport"\] \|\| ""/)
})
