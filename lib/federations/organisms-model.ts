export const organismCategories = { continental: "CATEN002", international: "CATEN003" } as const
export type OrganismKind = keyof typeof organismCategories
export type OrganismOption = { id: string; name: string; acronym: string; categoryId: string }
export type OrganismReferences = { organisms: OrganismOption[]; canCreate: boolean }

export const normalizeOrganismSearch = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toLocaleLowerCase("fr")
export const organismLabel = (item: OrganismOption) => `${item.name}${item.acronym ? ` — ${item.acronym}` : ""}`
export function filterOrganisms(items: OrganismOption[], kind: OrganismKind, query: string) {
  const search = normalizeOrganismSearch(query)
  return items.filter(item => item.categoryId === organismCategories[kind] && normalizeOrganismSearch(`${item.name} ${item.acronym}`).includes(search))
}
export function organismOption(row: Record<string, string>): OrganismOption {
  return { id: row.id_entite, name: row.nom_officiel || "", acronym: row.sigle || "", categoryId: row.id_categorie_entite }
}
export class OrganismValidationError extends Error {
  existing?: OrganismOption
  constructor(message: string, existing?: OrganismOption) { super(message); this.existing = existing }
}
export function validateOrganismInput(input: Record<string, unknown>): { kind: OrganismKind; name: string; acronym: string } {
  if (input.kind !== "continental" && input.kind !== "international") throw new OrganismValidationError("Type d’organisme invalide.")
  if (typeof input.name !== "string" || !input.name.trim()) throw new OrganismValidationError("Saisissez le nom officiel de l’organisme.")
  if (input.acronym !== undefined && typeof input.acronym !== "string") throw new OrganismValidationError("Sigle invalide.")
  return { kind: input.kind, name: input.name.trim(), acronym: typeof input.acronym === "string" ? input.acronym.trim() : "" }
}
