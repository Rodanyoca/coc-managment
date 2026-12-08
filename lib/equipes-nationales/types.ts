// Modèle COC « Délégations de compétition » :
// Les noms techniques EQUIPES_NATIONALES et id_equipe_nationale sont conservés
// dans le classeur 08_EQUIPES_NATIONALES, mais représentent désormais des
// délégations constituées pour une compétition et une saison précises,
// regroupant une ou plusieurs fédérations via FEDERATIONS_EQUIPES_NATIONALES.

export const NATIONAL_TEAM_HEADERS = [
  "id_equipe_nationale",
  "id_saison",
  "nom_equipe_nationale",
  "statut",
  "observation",
  "id_competition",
] as const

export const TEAM_FEDERATION_HEADERS = [
  "id_rattachement_equipe",
  "id_equipe_nationale",
  "id_federation",
  "observation",
] as const

export const TEAM_SELECTION_HEADERS = [
  "id_selection_equipe",
  "id_equipe_nationale",
  "id_type_acteur",
  "id_acteur",
  "date_selection",
  "id_statut_selection",
  "observation",
  "id_federation",
] as const

export const CAMPAIGN_HEADERS = [
  "id_campagne",
  "id_equipe_nationale",
  "nom_campagne",
  "date_debut",
  "date_fin",
  "objectif",
  "id_statut_campagne",
  "observation",
  "lieu",
  "id_saison",
  "id_discipline",
  "id_categorie_age",
  "id_sexe",
] as const

export const ATHLETE_MOBILIZATION_HEADERS = [
  "id_selection",
  "id_campagne",
  "id_athlete",
  "id_poste",
  "id_categorie_poids",
  "id_grade_sportif",
  "date_selection",
  "id_statut_selection",
  "observation",
  "id_selection_equipe",
] as const

export const STAFF_ASSIGNMENT_HEADERS = [
  "id_affectation_staff",
  "id_campagne",
  "id_acteur_coc",
  "id_type_acteur",
  "id_role_staff",
  "date_debut",
  "date_fin",
  "observation",
  "id_equipe_nationale",
  "id_selection_equipe",
] as const

// Feuille historique (legacy) conservée sur le classeur, hors du parcours opérationnel.
export const TEAM_EVOLUTION_HEADERS = [
  "id_evolution",
  "id_equipe_nationale",
  "id_saison",
  "nom_equipe_historique",
  "id_sport",
  "id_discipline",
  "id_categorie_age",
  "id_sexe",
  "statut_historique",
  "id_equipe_nationale_historique",
  "observation",
] as const

export const NATIONAL_TEAM_MEMBER_HEADERS = [
  "id_membre_equipe_nationale",
  "id_equipe_nationale",
  "id_acteur_coc",
  "id_type_acteur",
  "role_equipe",
  "date_debut",
  "date_fin",
  "statut",
  "observations",
] as const

export type DelegationFederation = Record<(typeof TEAM_FEDERATION_HEADERS)[number], string> & {
  federation_label?: string
  federation_name?: string
}

export type NationalTeam = Record<(typeof NATIONAL_TEAM_HEADERS)[number], string> & {
  observations: string
  federation_ids: string[]
  federations?: DelegationFederation[]
  competition_label?: string
  competition_edition?: string
  season_label?: string
  // Conservés optionnellement pour compatibilité d’affichage uniquement (jamais déduits de id_saison).
  id_federation?: string
  id_sport?: string
  id_discipline?: string
  id_categorie_age?: string
}

export type TeamSelection = Record<(typeof TEAM_SELECTION_HEADERS)[number], string> & {
  actor_label?: string
  actor_type_label?: string
  federation_label?: string
  is_institutional_coc?: boolean
}

export type NationalTeamMember = Record<(typeof NATIONAL_TEAM_MEMBER_HEADERS)[number], string> & {
  id_campagne?: string
  id_selection_equipe?: string
  id_federation?: string
  source?: "SELECTION_EQUIPE" | "MOBILISATION" | "STAFF"
}

export type NationalTeamCampaign = Record<(typeof CAMPAIGN_HEADERS)[number], string>

export type ReferenceOption = {
  id: string
  label: string
  secondary?: string
  parentId?: string
  status?: string
}

export type CompetitionRefOption = {
  id: string
  label: string
  edition?: string
  dateStart?: string
  dateEnd?: string
  location?: string
  status?: string
}

export type CampaignReferences = {
  statuses: ReferenceOption[]
  seasons?: (ReferenceOption & { dateStart: string; dateEnd: string })[]
  disciplines?: ReferenceOption[]
  ageCategories?: ReferenceOption[]
  sexes?: ReferenceOption[]
}

export type AthleteSelection = Record<(typeof ATHLETE_MOBILIZATION_HEADERS)[number], string> & {
  athlete_label?: string
  campaign_label?: string
  selection_date_equipe?: string
  federation_id?: string
}

export type StaffAssignment = Record<(typeof STAFF_ASSIGNMENT_HEADERS)[number], string> & {
  actor_label?: string
  campaign_label?: string
  federation_id?: string
}

export type TeamEvolution = Record<(typeof TEAM_EVOLUTION_HEADERS)[number], string>

export type TeamSummaryCounts = {
  selectedMembers: number
  campaigns: number
  staff: number
  federations: number
}

export type NationalTeamReferences = {
  currentSeasonId?: string
  competitions?: CompetitionRefOption[]
  federations: ReferenceOption[]
  sports: ReferenceOption[]
  disciplines: ReferenceOption[]
  events?: (ReferenceOption & { disciplineId?: string })[]
  ageCategories: ReferenceOption[]
  sexes?: ReferenceOption[]
  seasons?: (ReferenceOption & { dateStart: string; dateEnd: string })[]
  actorTypes?: ReferenceOption[]
  selectionStatuses?: ReferenceOption[]
  campaignStatuses?: ReferenceOption[]
  roles: ReferenceOption[]
  ageCategoriesAvailable: boolean
  rolesReferentialAvailable: boolean
}

export const ACTOR_TYPES = ["ATHLETE", "COACH", "MEDECIN", "OFFICIEL", "ARBITRE", "AUTRE"] as const
export type ActorType = (typeof ACTOR_TYPES)[number]

export const COC_ACTOR_TYPE_TO_FAMILY: Record<string, ActorType> = {
  TYPACT001: "ATHLETE",
  TYPACT002: "COACH",
  TYPACT003: "MEDECIN",
  TYPACT004: "ARBITRE",
  TYPACT005: "OFFICIEL",
  TYPACT006: "AUTRE",
}

export const FAMILY_TO_COC_ACTOR_TYPE: Record<ActorType, string> = {
  ATHLETE: "TYPACT001",
  COACH: "TYPACT002",
  MEDECIN: "TYPACT003",
  ARBITRE: "TYPACT004",
  OFFICIEL: "TYPACT005",
  AUTRE: "TYPACT006",
}

const ACTOR_FAMILY_ALIASES: Record<string, ActorType> = {
  ATHLETE: "ATHLETE",
  ATHLETES: "ATHLETE",
  COACH: "COACH",
  COACHS: "COACH",
  COACHES: "COACH",
  ENTRAINEUR: "COACH",
  ENTRAINEURS: "COACH",
  MEDECIN: "MEDECIN",
  MEDECINS: "MEDECIN",
  ARBITRE: "ARBITRE",
  ARBITRES: "ARBITRE",
  OFFICIEL: "OFFICIEL",
  OFFICIELS: "OFFICIEL",
  AUTRE: "AUTRE",
  AUTRES: "AUTRE",
  ...COC_ACTOR_TYPE_TO_FAMILY,
}

export function normalizeActorFamily(value: unknown): ActorType | "" {
  const key = String(value ?? "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
  return ACTOR_FAMILY_ALIASES[key] ?? ""
}

export function normalizeCocActorType(value: unknown): string {
  const family = normalizeActorFamily(value)
  if (family) return FAMILY_TO_COC_ACTOR_TYPE[family]
  return String(value ?? "").trim().toUpperCase()
}

export function isAthleteActorType(value: unknown): boolean {
  return normalizeActorFamily(value) === "ATHLETE"
}

export const NATIONAL_TEAM_ROLES = [
  "ATHLETE",
  "COACH_PRINCIPAL",
  "ASSISTANT_COACH",
  "MEDECIN",
  "PREPARATEUR",
  "SPARRING_PARTNER",
  "OFFICIEL",
  "AUTRE",
] as const

export const ACTIVE_SELECTION_STATUSES = ["PRESELECTIONNE", "SELECTIONNE", "REMPLACANT"] as const

export function isActiveSelectionStatus(status: string): boolean {
  const normalized = String(status ?? "").trim().toUpperCase()
  return ACTIVE_SELECTION_STATUSES.includes(normalized as (typeof ACTIVE_SELECTION_STATUSES)[number])
}

export function isActiveNationalTeamMember(
  member: Pick<NationalTeamMember, "statut" | "date_fin">,
  today = new Date().toISOString().slice(0, 10),
) {
  const status = String(member.statut ?? "").trim().toUpperCase()
  const activeStatus = status === "ACTIF" || isActiveSelectionStatus(status)
  return activeStatus && (!member.date_fin || member.date_fin >= today)
}
