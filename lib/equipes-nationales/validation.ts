import { normalizeActorFamily, normalizeCocActorType } from "./types.ts"

const clean = (value: unknown) => String(value ?? "").trim()
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export const NATIONAL_TEAM_STATUSES = ["ACTIF", "INACTIF"] as const
export const SELECTION_STATUS_VALUES = [
  "PRESELECTIONNE",
  "SELECTIONNE",
  "REMPLACANT",
  "NON_RETENU",
  "RETIRE",
] as const

function isValidIsoDate(value: string) {
  if (!ISO_DATE.test(value)) return false
  const [year, month, day] = value.split("-").map(Number)
  const parsed = new Date(Date.UTC(year, month - 1, day))
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  )
}

export function proposeDelegationName(competition?: { label?: string; edition?: string } | null) {
  const base = clean(competition?.label)
  if (!base) return ""
  const edition = clean(competition?.edition)
  const suffix = edition && !base.toLocaleLowerCase("fr").includes(edition.toLocaleLowerCase("fr"))
    ? `${base} ${edition}`
    : base
  return `TEAM LÉOPARD — ${suffix}`
}

export const proposeNationalTeamName = proposeDelegationName

function parseFederationIds(input: Record<string, unknown>): string[] {
  const raw = input.federation_ids
  if (Array.isArray(raw)) {
    const cleaned = raw.map((item) => clean(item)).filter(Boolean)
    const unique = new Set(cleaned)
    if (unique.size !== cleaned.length) {
      throw new Error("Une fédération ne peut pas être rattachée deux fois à la même délégation.")
    }
    return cleaned
  }
  if (typeof raw === "string" && raw.trim()) {
    throw new Error("Les fédérations doivent être transmises sous forme de liste d’identifiants distincts.")
  }
  return []
}

export function validateTeamInput(input: Record<string, unknown>) {
  const observation = clean(input.observation ?? input.observations)
  const federation_ids = parseFederationIds(input)
  const row = {
    id_saison: clean(input.id_saison),
    id_competition: clean(input.id_competition),
    nom_equipe_nationale: clean(input.nom_equipe_nationale),
    statut: clean(input.statut).toUpperCase(),
    observation,
    observations: observation,
    federation_ids,
    resume_team_id: clean(input.resume_team_id),
  }
  if (!row.id_saison || !row.id_competition || !row.nom_equipe_nationale || !row.statut) {
    throw new Error("La saison, la compétition de référence, le nom de la délégation et le statut sont obligatoires.")
  }
  if (!NATIONAL_TEAM_STATUSES.includes(row.statut as (typeof NATIONAL_TEAM_STATUSES)[number])) {
    throw new Error("Statut de délégation invalide.")
  }
  if (row.federation_ids.length < 1) {
    throw new Error("Sélectionnez au moins une fédération représentée pour enregistrer la délégation.")
  }
  return row
}

export function validateTeamSelectionInput(input: Record<string, unknown>) {
  const rawType = clean(input.id_type_acteur)
  const family = normalizeActorFamily(rawType)
  const row = {
    id_type_acteur: family ? normalizeCocActorType(family) : rawType.toUpperCase(),
    id_acteur: clean(input.id_acteur ?? input.id_acteur_coc),
    date_selection: clean(input.date_selection),
    id_statut_selection: clean(input.id_statut_selection).toUpperCase(),
    id_federation: clean(input.id_federation),
    observation: clean(input.observation),
  }
  if (!row.id_type_acteur || !family || !row.id_acteur || !row.date_selection || !row.id_statut_selection) {
    throw new Error("Le type d’acteur, la personne, la date et le statut de sélection sont obligatoires.")
  }
  if (!isValidIsoDate(row.date_selection)) {
    throw new Error("La date de sélection doit être au format AAAA-MM-JJ.")
  }
  if (!SELECTION_STATUS_VALUES.includes(row.id_statut_selection as (typeof SELECTION_STATUS_VALUES)[number])) {
    throw new Error("Statut de sélection invalide.")
  }
  return row
}

export function validateCampaignInput(
  input: Record<string, unknown>,
  options: { requireLieu?: boolean } = {},
) {
  const row = {
    nom_campagne: clean(input.nom_campagne),
    date_debut: clean(input.date_debut),
    date_fin: clean(input.date_fin),
    lieu: clean(input.lieu),
    objectif: clean(input.objectif),
    id_statut_campagne: clean(input.id_statut_campagne).toUpperCase(),
    observation: clean(input.observation),
    // id_saison est hérité de la délégation côté serveur : aucun choix contradictoire accepté.
    id_discipline: clean(input.id_discipline),
    id_categorie_age: clean(input.id_categorie_age),
    id_sexe: clean(input.id_sexe),
  }
  if (!row.nom_campagne || !row.date_debut || !row.date_fin || !row.id_statut_campagne) {
    throw new Error("L’intitulé, les dates de début et de fin, ainsi que le statut de la campagne sont obligatoires.")
  }
  if (options.requireLieu === true && !row.lieu) {
    throw new Error("Le lieu de la campagne est obligatoire.")
  }
  if (!isValidIsoDate(row.date_debut) || !isValidIsoDate(row.date_fin)) {
    throw new Error("Les dates de la campagne sont invalides.")
  }
  if (row.date_fin < row.date_debut) {
    throw new Error("La date de fin doit être postérieure ou égale à la date de début.")
  }
  return row
}

export function validateSelectionInput(
  input: Record<string, unknown>,
  options: { requireTeamSelection?: boolean } = {},
) {
  const row = {
    id_campagne: clean(input.id_campagne),
    id_selection_equipe: clean(input.id_selection_equipe),
    id_athlete: clean(input.id_athlete),
    id_poste: clean(input.id_poste),
    id_categorie_poids: clean(input.id_categorie_poids),
    id_grade_sportif: clean(input.id_grade_sportif),
    date_selection: clean(input.date_selection),
    id_statut_selection: clean(input.id_statut_selection).toUpperCase(),
    observation: clean(input.observation),
  }
  if (!row.id_campagne || !row.date_selection || !row.id_statut_selection) {
    throw new Error("La campagne, la date de décision et le statut d’affectation sont obligatoires.")
  }
  if (options.requireTeamSelection && !row.id_selection_equipe) {
    throw new Error("La sélection initiale dans la délégation est obligatoire pour affecter un athlète.")
  }
  if (!row.id_selection_equipe && !row.id_athlete) {
    throw new Error("L’athlète sélectionné dans la délégation est obligatoire.")
  }
  if (!isValidIsoDate(row.date_selection)) {
    throw new Error("Date de décision invalide.")
  }
  if (!SELECTION_STATUS_VALUES.includes(row.id_statut_selection as (typeof SELECTION_STATUS_VALUES)[number])) {
    throw new Error("Statut de sélection invalide.")
  }
  return row
}

export const validateMobilizationInput = validateSelectionInput

export function validateStaffAssignmentInput(
  input: Record<string, unknown>,
  options: { requireTeamSelection?: boolean; requireCampaign?: boolean } = {
    requireTeamSelection: true,
    requireCampaign: true,
  },
) {
  const rawType = clean(input.id_type_acteur)
  const family = normalizeActorFamily(rawType)
  const row = {
    id_campagne: clean(input.id_campagne),
    id_selection_equipe: clean(input.id_selection_equipe),
    id_acteur_coc: clean(input.id_acteur_coc ?? input.id_acteur),
    id_type_acteur: family || rawType.toUpperCase(),
    id_role_staff: clean(input.id_role_staff ?? input.role_equipe ?? input.role_selection),
    date_debut: clean(input.date_debut),
    date_fin: clean(input.date_fin),
    observation: clean(input.observation ?? input.observations),
  }
  if (options.requireCampaign !== false && !row.id_campagne) {
    throw new Error("La campagne est obligatoire pour affecter un membre d’encadrement.")
  }
  if (options.requireTeamSelection !== false && !row.id_selection_equipe) {
    throw new Error("La sélection initiale dans la délégation est obligatoire pour affecter un membre d’encadrement.")
  }
  if (!row.id_role_staff || !row.date_debut) {
    throw new Error("Le rôle d’encadrement et la date de début sont obligatoires.")
  }
  if (options.requireTeamSelection === false && (!row.id_acteur_coc || !family || family === "ATHLETE")) {
    throw new Error("Le type d’acteur staff et la personne sont obligatoires.")
  }
  if (family === "ATHLETE") {
    throw new Error("Un athlète doit être affecté via SELECTIONS_ATHLETES et non via AFFECTATIONS_STAFF.")
  }
  if (!isValidIsoDate(row.date_debut)) {
    throw new Error("La date de début est invalide.")
  }
  if (row.date_fin && !isValidIsoDate(row.date_fin)) {
    throw new Error("La date de fin est invalide.")
  }
  if (row.date_fin && row.date_fin < row.date_debut) {
    throw new Error("La date de fin doit être postérieure ou égale à la date de début.")
  }
  return row
}

export function validateMemberInput(input: Record<string, unknown>) {
  const staff = validateStaffAssignmentInput(input, { requireTeamSelection: true, requireCampaign: true })
  const statut =
    clean(input.statut).toUpperCase() ||
    (staff.date_fin && staff.date_fin < new Date().toISOString().slice(0, 10) ? "INACTIF" : "ACTIF")
  if (!NATIONAL_TEAM_STATUSES.includes(statut as (typeof NATIONAL_TEAM_STATUSES)[number])) {
    throw new Error("Statut de membre invalide.")
  }
  return {
    id_campagne: staff.id_campagne,
    id_selection_equipe: staff.id_selection_equipe,
    id_acteur_coc: staff.id_acteur_coc,
    id_type_acteur: staff.id_type_acteur,
    role_equipe: staff.id_role_staff,
    date_debut: staff.date_debut,
    date_fin: staff.date_fin,
    statut,
    observations: staff.observation,
  }
}

// Conservé comme point d’entrée neutre : une décision de sélection ou d’affectation
// peut précéder le début de la campagne ou de la compétition.
export function selectionCampaignDateError(date: string) {
  if (!date) return ""
  return isValidIsoDate(date) ? "" : "La date doit être au format AAAA-MM-JJ."
}
