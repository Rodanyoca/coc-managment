import type { Federation } from "./types"

export const federationEditFields = ["nom_federation", "sigle_federation", "id_categorie_entite", "adresse_siege", "telephone", "email", "site_web", "statut_reconnaissance_ministere", "date_reconnaissance_nationale", "statut_affiliation_coc", "date_affiliation_coc", "id_entite_continentale", "date_affiliation_continentale", "id_entite_internationale", "date_affiliation_internationale", "statut", "observations"] as const
export type FederationEditField = typeof federationEditFields[number]
export type FederationEditReferences = { categories: { id: string; label: string }[] }
export class FederationEditError extends Error {
  constructor(message: string, public field?: FederationEditField) { super(message) }
}
export function federationChanges(original: Federation, draft: Federation) {
  return Object.fromEntries(federationEditFields.filter(key => (original[key] ?? "") !== (draft[key] ?? "")).map(key => [key, draft[key] ?? ""]))
}
export function validateFederationChanges(changes: Record<string, string>) {
  const fail = (message: string, field: FederationEditField) => { throw new FederationEditError(message, field) }
  if ("nom_federation" in changes && !changes.nom_federation.trim()) fail("Saisissez le nom officiel de la fédération.", "nom_federation")
  if (changes.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(changes.email)) fail("Saisissez une adresse e-mail valide.", "email")
  if (changes.site_web) {
    try { const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(changes.site_web) ? changes.site_web : `https://${changes.site_web}`); if (!["http:", "https:"].includes(url.protocol) || !url.hostname || /\s/.test(changes.site_web)) throw Error() }
    catch { fail("Saisissez un site web HTTP ou HTTPS valide.", "site_web") }
  }
  for (const field of ["date_reconnaissance_nationale", "date_affiliation_coc", "date_affiliation_continentale", "date_affiliation_internationale"] as const) {
    const value = changes[field]
    if (value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value + "T00:00:00Z")) || new Date(value + "T00:00:00Z").toISOString().slice(0,10) !== value)) fail("Saisissez une date valide au format AAAA-MM-JJ.", field)
  }
}
