import { getSheetRows, updateSheetRecords } from "@/lib/google/sheets"
import { getReferentialSpreadsheetId } from "./config"
import { FederationEditError, federationEditFields, validateFederationChanges } from "./edit-model"
import { organismCategories } from "./organisms-model"

const entityFields: Record<string, string> = { nom_federation: "nom_officiel", sigle_federation: "sigle", id_categorie_entite: "id_categorie_entite", adresse_siege: "adresse_siege", telephone: "telephone", email: "email", site_web: "site_web" }
export async function updateFederationIdentification(id: string, input: Record<string, unknown>) {
  if (Object.keys(input).length && !federationEditFields.some(field=>Object.hasOwn(input,field))) throw new FederationEditError("Aucune information modifiable")
  const spreadsheetId = getReferentialSpreadsheetId()
  const [federations, entities] = await Promise.all([getSheetRows({sheetName:"FEDERATIONS",spreadsheetId,bypassCache:true}), getSheetRows({sheetName:"ENTITES",spreadsheetId,bypassCache:true})])
  const current = federations.find(row => row.id_federation === id)
  if (!current) throw new FederationEditError("Fédération introuvable")
  const entity = entities.find(row => row.id_entite === current.id_entite)
  const changes: Record<string,string> = {}
  for (const field of federationEditFields) {
    if (!Object.hasOwn(input,field)) continue
    if (typeof input[field] !== "string") throw new FederationEditError("Valeur invalide.",field)
    const value = input[field].trim()
    const existing = field === "observations" ? current.observations || entity?.observations || "" : entityFields[field] ? entity?.[entityFields[field]] ?? "" : current[field] ?? ""
    if (value !== existing) changes[field] = value
  }
  validateFederationChanges(changes)
  for (const field of ["id_entite_continentale","id_entite_internationale"] as const) {
    if (changes[field] && !entities.some(row => row.id_entite === changes[field])) throw new FederationEditError(field === "id_entite_continentale" ? "Entité continentale inconnue" : "Entité internationale inconnue",field)
    if (changes[field] && !entities.some(row => row.id_entite === changes[field] && row.id_categorie_entite === (field === "id_entite_continentale" ? organismCategories.continental : organismCategories.international))) throw new FederationEditError("L’organisme sélectionné ne relève pas de cette catégorie.", field)
  }
  if (Object.hasOwn(changes,"id_categorie_entite")) {
    const categories = await getSheetRows({sheetName:"CATEGORIES_ENTITES",spreadsheetId,bypassCache:true})
    if (!changes.id_categorie_entite || !categories.some(row=>row.id_categorie_entite===changes.id_categorie_entite)) throw new FederationEditError("Sélectionnez une catégorie existante.","id_categorie_entite")
  }
  for (const [field,column] of [["nom_federation","nom_officiel"],["sigle_federation","sigle"]] as const) {
    if (changes[field] && entities.some(row=>row.id_entite!==current.id_entite && (row[column]||"").trim().toLocaleLowerCase("fr")===changes[field].toLocaleLowerCase("fr"))) throw new FederationEditError(field === "nom_federation" ? "Ce nom officiel est déjà utilisé." : "Ce sigle est déjà utilisé.",field)
  }
  const federationUpdates = Object.entries(changes).filter(([key])=>!entityFields[key]).map(([column,value])=>({column,value}))
  const entityUpdates = Object.entries(changes).filter(([key])=>entityFields[key]).map(([key,value])=>({column:entityFields[key],value}))
  // Preserve a distinct entity observation on ordinary edits. Only explicit
  // clearing must also clear the historical fallback, otherwise it reappears.
  if (changes.observations === "" && entity?.observations) entityUpdates.push({column:"observations",value:""})
  if (entityUpdates.length && !entity) throw new FederationEditError("L’entité nationale liée est introuvable. Aucune modification enregistrée.")
  const records = [
    ...(federationUpdates.length ? [{sheetName:"FEDERATIONS",idColumn:"id_federation",idValue:id,updates:federationUpdates}] : []),
    ...(entityUpdates.length ? [{sheetName:"ENTITES",idColumn:"id_entite",idValue:current.id_entite,updates:entityUpdates}] : []),
  ]
  if (records.length) await updateSheetRecords({spreadsheetId,records})
}
