import "server-only"
import { appendSheetRow, getSheetsRows, getSheetsTables } from "@/lib/google/sheets"
import { getReferentialSpreadsheetId } from "./config"
import { nextSequentialId } from "./creation-model"
import { organismCategories, organismOption, OrganismValidationError, validateOrganismInput } from "./organisms-model"

export async function getFederationOrganisms() {
  const tables = await getSheetsRows({ spreadsheetId: getReferentialSpreadsheetId(), sheetNames: ["ENTITES"], cacheTtlMs: 5000 })
  return tables.ENTITES.filter(row => row.id_entite).map(organismOption)
}

// Serialize this creation path within the process, including its fresh duplicate/ID checks.
let pending: Promise<unknown> = Promise.resolve()
export async function createFederationOrganism(input: Record<string, unknown>) {
  const value = validateOrganismInput(input)
  const operation = pending.catch(() => undefined).then(async () => {
    const spreadsheetId = getReferentialSpreadsheetId()
    const snapshot = await getSheetsTables({ spreadsheetId, sheetNames: ["ENTITES", "CATEGORIES_ENTITES"] })
    if (["id_entite", "id_categorie_entite", "nom_officiel", "sigle", "statut"].some(column => !snapshot.ENTITES.headers.includes(column))) throw new Error("Schéma ENTITES incomplet")
    const tables = { ENTITES: snapshot.ENTITES.rows, CATEGORIES_ENTITES: snapshot.CATEGORIES_ENTITES.rows }
    const categoryId = organismCategories[value.kind]
    if (!tables.CATEGORIES_ENTITES.some(row => row.id_categorie_entite === categoryId)) throw new OrganismValidationError("La catégorie de cet organisme est indisponible. Contactez un administrateur.")
    // Same duplicate rules as federation creation: trimmed official name OR non-empty acronym, case insensitive, across ENTITES.
    const duplicate = tables.ENTITES.find(row => (row.nom_officiel || "").trim().toLocaleUpperCase("fr") === value.name.toLocaleUpperCase("fr") || (value.acronym && (row.sigle || "").trim().toLocaleUpperCase("fr") === value.acronym.toLocaleUpperCase("fr")))
    if (duplicate) throw new OrganismValidationError("Un organisme portant ce nom ou ce sigle existe déjà.", organismOption(duplicate))
    const row = { id_entite: nextSequentialId(tables.ENTITES, "id_entite", "RDCENT"), id_categorie_entite: categoryId, nom_officiel: value.name, sigle: value.acronym, statut: "ACTIF", adresse_siege: "", telephone: "", email: "", site_web: "", observations: "" }
    await appendSheetRow({ spreadsheetId, sheetName: "ENTITES", row })
    const confirmed = await getSheetsRows({ spreadsheetId, sheetNames: ["ENTITES"], cacheTtlMs: 0 })
    if (!confirmed.ENTITES.some(item => item.id_entite === row.id_entite && item.nom_officiel === row.nom_officiel && item.id_categorie_entite === categoryId)) throw new Error("Création non confirmée")
    return organismOption(row)
  })
  pending = operation
  return operation
}
