import "server-only"

import {
  appendSheetRow,
  appendSheetRows,
  deleteSheetRow,
  getSheetHeaders,
  getSheetRows,
  getSheetsRows,
  updateSheetCells,
} from "@/lib/google/sheets"
import { getReferentialSpreadsheetId } from "@/lib/federations/config"
import { getFederationOptions } from "@/lib/federations/options"
import { getActeursSpreadsheetId } from "@/lib/acteurs/config"
import { ACTOR_SHEETS } from "@/lib/acteurs/sheets"
import { getActors } from "@/lib/activites/data"
import { getCompetitionsSpreadsheetId } from "@/lib/competitions/config"
import { getNationalTeamsSpreadsheetId } from "./config"
import {
  ATHLETE_MOBILIZATION_HEADERS,
  CAMPAIGN_HEADERS,
  FAMILY_TO_COC_ACTOR_TYPE,
  NATIONAL_TEAM_HEADERS,
  NATIONAL_TEAM_ROLES,
  STAFF_ASSIGNMENT_HEADERS,
  TEAM_EVOLUTION_HEADERS,
  TEAM_FEDERATION_HEADERS,
  TEAM_SELECTION_HEADERS,
  isActiveSelectionStatus,
  isAthleteActorType,
  normalizeActorFamily,
  normalizeCocActorType,
  type ActorType,
  type AthleteSelection,
  type CampaignReferences,
  type CompetitionRefOption,
  type DelegationFederation,
  type NationalTeam,
  type NationalTeamCampaign,
  type NationalTeamMember,
  type NationalTeamReferences,
  type ReferenceOption,
  type StaffAssignment,
  type TeamEvolution,
  type TeamSelection,
  type TeamSummaryCounts,
} from "./types"
import {
  validateCampaignInput,
  validateMemberInput,
  validateSelectionInput,
  validateStaffAssignmentInput,
  validateTeamInput,
  validateTeamSelectionInput,
} from "./validation"
import { uniqueReferenceOptions } from "./reference-options"
import { SEASON_HEADERS, seasonContext, type Season } from "@/lib/settings/seasons"

const TEAM_SHEET = "EQUIPES_NATIONALES"
const TEAM_FEDERATION_SHEET = "FEDERATIONS_EQUIPES_NATIONALES"
const TEAM_SELECTION_SHEET = "SELECTIONS_EQUIPES_NATIONALES"
const CAMPAIGN_SHEET = "CAMPAGNES_EQUIPES_NATIONALES"
const ATHLETE_SELECTION_SHEET = "SELECTIONS_ATHLETES"
const STAFF_ASSIGNMENT_SHEET = "AFFECTATIONS_STAFF"
const EVOLUTION_SHEET = "EVOLUTIONS_EQUIPES_NATIONALES"

const clean = (value: unknown) => String(value ?? "").trim()
const normalized = (value: string) =>
  clean(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr")

const nextId = (values: string[], prefix: string, padding = 3) =>
  `${prefix}${String(
    values.reduce((max, value) => {
      const match = clean(value).match(new RegExp(`^${prefix}(\\d+)$`, "i"))
      return match ? Math.max(max, Number(match[1])) : max
    }, 0) + 1,
  ).padStart(padding, "0")}`

export class PartialDelegationCreationError extends Error {
  status = 502
  code = "PARTIAL_DELEGATION_CREATION"
  details: {
    partialTeamId: string
    attachedFederationIds: string[]
    missingFederationIds: string[]
  }

  constructor(
    message: string,
    details: {
      partialTeamId: string
      attachedFederationIds: string[]
      missingFederationIds: string[]
    },
  ) {
    super(message)
    this.name = "PartialDelegationCreationError"
    this.details = details
  }
}

const ACTOR_SHEET_META: Record<ActorType, { sheetName: string; idKey: string; hasFederation: boolean }> = {
  ATHLETE: { sheetName: ACTOR_SHEETS.ATHLETE, idKey: "id_athlete_coc", hasFederation: true },
  COACH: { sheetName: ACTOR_SHEETS.COACH, idKey: "id_coach_coc", hasFederation: true },
  ARBITRE: { sheetName: ACTOR_SHEETS.ARBITRE, idKey: "id_arbitre_coc", hasFederation: true },
  MEDECIN: { sheetName: ACTOR_SHEETS.MEDECIN, idKey: "id_medecin_coc", hasFederation: false },
  OFFICIEL: { sheetName: ACTOR_SHEETS.OFFICIEL, idKey: "id_officiel_coc", hasFederation: false },
  AUTRE: { sheetName: ACTOR_SHEETS.AUTRE, idKey: "id_autre_acteur_coc", hasFederation: false },
}

const DEFAULT_ACTOR_TYPE_OPTIONS: ReferenceOption[] = [
  { id: "TYPACT001", label: "Athlète", status: "ACTIF" },
  { id: "TYPACT002", label: "Entraîneur", status: "ACTIF" },
  { id: "TYPACT003", label: "Médecin", status: "ACTIF" },
  { id: "TYPACT004", label: "Arbitre", status: "ACTIF" },
  { id: "TYPACT005", label: "Officiel", status: "ACTIF" },
  { id: "TYPACT006", label: "Autre acteur", status: "OPTIONNEL" },
]

const ACTOR_TYPE_DISPLAY_LABELS: Record<string, string> = {
  ATHLETE: "Athlète",
  ENTRAINEUR: "Entraîneur",
  COACH: "Entraîneur",
  MEDECIN: "Médecin",
  ARBITRE: "Arbitre",
  OFFICIELS: "Officiel",
  OFFICIEL: "Officiel",
  AUTRES: "Autre acteur",
  AUTRE: "Autre acteur",
}

function formatActorTypeLabel(rawLabel: string, id: string) {
  const key = clean(rawLabel).toUpperCase()
  return ACTOR_TYPE_DISPLAY_LABELS[key] || clean(rawLabel) || id
}

async function assertHeaders(sheetName: string, expected: readonly string[]) {
  const headers = await getSheetHeaders({ sheetName, spreadsheetId: getNationalTeamsSpreadsheetId() })
  const missing = expected.filter((header) => !headers.includes(header))
  if (missing.length) throw new Error(`Mapping ${sheetName} incomplet : ${missing.join(", ")}`)
}

function mapCompetitionRefOption(row: Record<string, string>): CompetitionRefOption {
  const locationParts = [clean(row.ville), clean(row.pays)].filter(Boolean)
  return {
    id: clean(row.id_competition),
    label: clean(row.nom_competition) || clean(row.id_competition),
    edition: clean(row.edition),
    dateStart: clean(row.date_debut),
    dateEnd: clean(row.date_fin),
    location: locationParts.join(", ") || clean(row.lieu),
    status: clean(row.id_statut_competition || row.statut),
  }
}

async function getCompetitionRefRows(options: { fresh?: boolean } = {}): Promise<CompetitionRefOption[]> {
  try {
    const rows = await getSheetRows({
      sheetName: "COMPETITIONS",
      spreadsheetId: getCompetitionsSpreadsheetId(),
      bypassCache: options.fresh,
    })
    return rows
      .filter((row) => clean(row.id_competition))
      .map(mapCompetitionRefOption)
      .sort((a, b) => (b.dateStart || "").localeCompare(a.dateStart || "") || a.label.localeCompare(b.label, "fr"))
  } catch {
    return []
  }
}

function mapTeam(
  row: Record<string, string>,
  linksByTeam: Map<string, DelegationFederation[]>,
  competitionMap: Map<string, CompetitionRefOption>,
  seasonMap: Map<string, string>,
): NationalTeam {
  const id = clean(row.id_equipe_nationale)
  const observation = clean(row.observation ?? row.observations)
  const idSaison = clean(row.id_saison)
  const idCompetition = clean(row.id_competition)
  const federations = linksByTeam.get(id) || []
  const federationIds = federations.map((item) => item.id_federation)
  const competition = competitionMap.get(idCompetition)
  return {
    id_equipe_nationale: id,
    id_saison: idSaison,
    nom_equipe_nationale: clean(row.nom_equipe_nationale),
    statut: clean(row.statut),
    observation,
    observations: observation,
    id_competition: idCompetition,
    federation_ids: federationIds,
    federations,
    competition_label: competition?.label || "",
    competition_edition: competition?.edition || "",
    season_label: seasonMap.get(idSaison) || "",
  }
}

function mapCampaign(row: Record<string, string>): NationalTeamCampaign {
  return {
    id_campagne: clean(row.id_campagne),
    id_equipe_nationale: clean(row.id_equipe_nationale),
    nom_campagne: clean(row.nom_campagne),
    date_debut: clean(row.date_debut),
    date_fin: clean(row.date_fin),
    objectif: clean(row.objectif),
    id_statut_campagne: clean(row.id_statut_campagne || row.statut),
    observation: clean(row.observation),
    lieu: clean(row.lieu),
    id_saison: clean(row.id_saison),
    id_discipline: clean(row.id_discipline),
    id_categorie_age: clean(row.id_categorie_age),
    id_sexe: clean(row.id_sexe),
  }
}

function mapTeamSelection(row: Record<string, string>): TeamSelection {
  const idFederation = clean(row.id_federation)
  return {
    id_selection_equipe: clean(row.id_selection_equipe),
    id_equipe_nationale: clean(row.id_equipe_nationale),
    id_type_acteur: clean(row.id_type_acteur),
    id_acteur: clean(row.id_acteur),
    date_selection: clean(row.date_selection),
    id_statut_selection: clean(row.id_statut_selection),
    observation: clean(row.observation),
    id_federation: idFederation,
    is_institutional_coc: !idFederation,
  }
}

function mapEvolution(row: Record<string, string>): TeamEvolution {
  return Object.fromEntries(TEAM_EVOLUTION_HEADERS.map((key) => [key, clean(row[key])])) as TeamEvolution
}

export type ActorOptionWithAffiliation = {
  id: string
  label: string
  federationId: string
  hasFederationAffiliation: boolean
}

export async function getActorOptionsWithAffiliation(
  typeInput: string,
  options: { fresh?: boolean; federationId?: string; federationIds?: string[] } = {},
): Promise<ActorOptionWithAffiliation[]> {
  const family = normalizeActorFamily(typeInput)
  if (!family) throw new Error("Type d’acteur inconnu.")
  const meta = ACTOR_SHEET_META[family]
  const rows = await getSheetRows({
    sheetName: meta.sheetName,
    spreadsheetId: getActeursSpreadsheetId(),
    bypassCache: options.fresh,
  })
  const actors = rows
    .map((row) => {
      const id = clean(row[meta.idKey] || (family === "AUTRE" ? row.id_autre_coc : ""))
      return {
        id,
        label: clean(row.nom_complet) || id,
        federationId: meta.hasFederation ? clean(row.id_federation) : "",
        hasFederationAffiliation: meta.hasFederation,
      }
    })
    .filter((actor) => actor.id)

  const deduped = [...new Map(actors.map((actor) => [actor.id, actor])).values()].sort((a, b) =>
    a.label.localeCompare(b.label, "fr", { sensitivity: "base" }),
  )

  if (options.federationId && meta.hasFederation) {
    return deduped.filter((actor) => !actor.federationId || actor.federationId === options.federationId)
  }
  if (options.federationIds?.length && meta.hasFederation) {
    const allowed = new Set(options.federationIds.map(clean).filter(Boolean))
    return deduped.filter((actor) => !actor.federationId || allowed.has(actor.federationId))
  }
  return deduped
}

export async function getActorOptions(
  type: ActorType | string,
  options: { fresh?: boolean; federationId?: string; federationIds?: string[] } = {},
) {
  if (options.federationId || options.federationIds?.length) {
    const items = await getActorOptionsWithAffiliation(type, options)
    return items.map(({ id, label }) => ({ id, label }))
  }
  const family = normalizeActorFamily(type)
  if (!family) throw new Error("Type d’acteur inconnu.")
  return getActors(family, { fresh: options.fresh })
}

export async function getActorLabelsByPairs(pairs: { type: string; id: string }[], options: { requestedOnly?: boolean } = {}) {
  if (options.requestedOnly) {
    const idsByFamily = new Map<ActorType, Set<string>>()
    for (const pair of pairs) {
      const family = normalizeActorFamily(pair.type)
      if (!family) continue
      const ids = idsByFamily.get(family) || new Set<string>()
      ids.add(pair.id)
      idsByFamily.set(family, ids)
    }
    const groups = await Promise.all([...idsByFamily].map(async ([family, ids]) => {
      const meta = ACTOR_SHEET_META[family]
      const rows = await getSheetRows({ sheetName: meta.sheetName, spreadsheetId: getActeursSpreadsheetId() })
      const labels: Record<string, string> = {}
      let hasValidId = false
      for (const row of rows) {
        const id = clean(row[meta.idKey] || (family === "AUTRE" ? row.id_autre_coc : ""))
        if (!id) continue
        hasValidId = true
        if (!ids.has(id)) continue
        const label = clean(row.nom_complet) || id
        labels[`${family}:${id}`] = label
        labels[`${FAMILY_TO_COC_ACTOR_TYPE[family]}:${id}`] = label
      }
      // Match the existing actor loader's schema failure and last-duplicate rule.
      if (!hasValidId && rows.length) {
        const headers = await getSheetHeaders({ sheetName: meta.sheetName, spreadsheetId: getActeursSpreadsheetId() })
        const missing = [meta.idKey, "nom_complet"].filter((key) => !headers.includes(key))
        if (missing.length) throw new Error(`Mapping acteurs invalide dans ${meta.sheetName} : ${missing.join(", ")}`)
      }
      return labels
    }))
    return Object.assign({} as Record<string, string>, ...groups)
  }
  const families = [
    ...new Set(pairs.map((pair) => normalizeActorFamily(pair.type)).filter((value): value is ActorType => Boolean(value))),
  ]
  if (!families.length) return {} as Record<string, string>
  const groups = await Promise.all(
    families.map(async (family) => [family, await getActors(family)] as const),
  )
  const map: Record<string, string> = {}
  for (const [family, actors] of groups) {
    const cocCode = FAMILY_TO_COC_ACTOR_TYPE[family]
    for (const actor of actors) {
      map[`${family}:${actor.id}`] = actor.label
      if (cocCode) map[`${cocCode}:${actor.id}`] = actor.label
    }
  }
  return map
}

export async function getNationalTeams(options: { fresh?: boolean } = {}): Promise<NationalTeam[]> {
  return loadNationalTeams(options)
}

async function loadNationalTeams(options: { fresh?: boolean }, targetTeamId?: string): Promise<NationalTeam[]> {
  await Promise.all([
    assertHeaders(TEAM_SHEET, NATIONAL_TEAM_HEADERS),
    assertHeaders(TEAM_FEDERATION_SHEET, TEAM_FEDERATION_HEADERS),
  ])
  const spreadsheetId = getNationalTeamsSpreadsheetId()
  const [teamTables, federations, competitions, seasonRows] = await Promise.all([
    getSheetsRows({
      sheetNames: [TEAM_SHEET, TEAM_FEDERATION_SHEET],
      spreadsheetId,
      bypassCache: options.fresh,
    }),
    getFederationOptions({ fresh: options.fresh }).catch(() => []),
    getCompetitionRefRows({ fresh: options.fresh }),
    getSheetRows({
      sheetName: "SAISONS",
      spreadsheetId: getReferentialSpreadsheetId(),
      bypassCache: options.fresh,
    }).catch(() => []),
  ])

  const federationById = new Map(federations.map((fed) => [fed.id, fed]))
  const competitionMap = new Map(competitions.map((comp) => [comp.id, comp]))
  const seasonMap = new Map(
    seasonRows
      .filter((row) => clean(row.id_saison))
      .map((row) => [clean(row.id_saison), clean(row.nom_saison) || clean(row.id_saison)]),
  )

  const linksByTeam = new Map<string, DelegationFederation[]>()
  const seenLinkKey = new Set<string>()
  for (const raw of teamTables[TEAM_FEDERATION_SHEET] || []) {
    const linkId = clean(raw.id_rattachement_equipe)
    const teamId = clean(raw.id_equipe_nationale)
    const federationId = clean(raw.id_federation)
    if (!teamId || !federationId || (targetTeamId !== undefined && teamId !== targetTeamId)) continue
    const dedupeKey = `${teamId}:${federationId}`
    if (seenLinkKey.has(dedupeKey)) continue
    seenLinkKey.add(dedupeKey)
    const fed = federationById.get(federationId)
    const entry: DelegationFederation = {
      id_rattachement_equipe: linkId,
      id_equipe_nationale: teamId,
      id_federation: federationId,
      observation: clean(raw.observation),
      federation_label: fed?.sigle || fed?.nom || federationId,
      federation_name: fed?.nom || fed?.sigle || federationId,
    }
    const list = linksByTeam.get(teamId) || []
    list.push(entry)
    linksByTeam.set(teamId, list)
  }

  return (teamTables[TEAM_SHEET] || [])
    .filter((row) => clean(row.id_equipe_nationale) && (targetTeamId === undefined || clean(row.id_equipe_nationale) === targetTeamId))
    .map((row) => mapTeam(row, linksByTeam, competitionMap, seasonMap))
}

export async function getNationalTeam(id: string, options: { fresh?: boolean } = {}) {
  return (await loadNationalTeams(options, clean(id)))[0]
}

// Fresh reads never fall back to cached rows. Preserve the historical per-sheet
// tolerance if a batch fails (for example when a legacy worksheet is absent).
async function getMemberTables(sheetNames: string[], fresh?: boolean) {
  const spreadsheetId = getNationalTeamsSpreadsheetId()
  if (!fresh) return getSheetsRows({ sheetNames, spreadsheetId })
  try {
    return await getSheetsRows({ sheetNames, spreadsheetId, bypassCache: true })
  } catch {
    return Object.fromEntries(await Promise.all(sheetNames.map(async (sheetName) => [
      sheetName,
      await getSheetRows({ sheetName, spreadsheetId, bypassCache: true }).catch(() => []),
    ]))) as Record<string, Record<string, string>[]>
  }
}

export async function getTeamSummaryCounts(options: { fresh?: boolean } = {}): Promise<{
  byTeam: Record<string, TeamSummaryCounts>
  totalSelectedMembers: number
  totalCampaigns: number
  totalStaff: number
}> {
  const sheetNames = [TEAM_FEDERATION_SHEET, TEAM_SELECTION_SHEET, CAMPAIGN_SHEET, STAFF_ASSIGNMENT_SHEET] as const
  const tables = await getMemberTables([...sheetNames], options.fresh)

  const today = new Date().toISOString().slice(0, 10)
  const campaignsById = new Map(
    (tables[CAMPAIGN_SHEET] || []).filter((row) => clean(row.id_campagne)).map((row) => [clean(row.id_campagne), row]),
  )

  const federationsByTeam = new Map<string, Set<string>>()
  for (const row of tables[TEAM_FEDERATION_SHEET] || []) {
    const teamId = clean(row.id_equipe_nationale)
    const fedId = clean(row.id_federation)
    if (!teamId || !fedId) continue
    const set = federationsByTeam.get(teamId) || new Set<string>()
    set.add(fedId)
    federationsByTeam.set(teamId, set)
  }

  const selectedByTeam = new Map<string, Set<string>>()
  const allSelectedActors = new Set<string>()
  for (const row of tables[TEAM_SELECTION_SHEET] || []) {
    const teamId = clean(row.id_equipe_nationale)
    const actorId = clean(row.id_acteur)
    if (!clean(row.id_selection_equipe) || !teamId || !actorId) continue
    if (!isActiveSelectionStatus(clean(row.id_statut_selection))) continue
    const key = `${normalizeCocActorType(row.id_type_acteur)}:${actorId}`
    const set = selectedByTeam.get(teamId) || new Set<string>()
    set.add(key)
    selectedByTeam.set(teamId, set)
    allSelectedActors.add(key)
  }

  const campaignsByTeam = new Map<string, number>()
  let totalCampaigns = 0
  for (const row of campaignsById.values()) {
    const teamId = clean(row.id_equipe_nationale)
    if (!teamId) continue
    campaignsByTeam.set(teamId, (campaignsByTeam.get(teamId) || 0) + 1)
    totalCampaigns += 1
  }

  const staffByTeam = new Map<string, Set<string>>()
  const allActiveStaff = new Set<string>()
  for (const row of tables[STAFF_ASSIGNMENT_SHEET] || []) {
    const staffId = clean(row.id_affectation_staff)
    const actorId = clean(row.id_acteur_coc)
    const teamId = clean(row.id_equipe_nationale) || clean(campaignsById.get(clean(row.id_campagne))?.id_equipe_nationale)
    if (!staffId || !teamId || !actorId) continue
    const dateFin = clean(row.date_fin)
    if (dateFin && dateFin < today) continue
    const key = `${normalizeCocActorType(row.id_type_acteur)}:${actorId}`
    const set = staffByTeam.get(teamId) || new Set<string>()
    set.add(key)
    staffByTeam.set(teamId, set)
    allActiveStaff.add(key)
  }

  const teamIds = new Set([
    ...federationsByTeam.keys(),
    ...selectedByTeam.keys(),
    ...campaignsByTeam.keys(),
    ...staffByTeam.keys(),
  ])
  const byTeam: Record<string, TeamSummaryCounts> = {}
  for (const teamId of teamIds) {
    byTeam[teamId] = {
      selectedMembers: selectedByTeam.get(teamId)?.size || 0,
      campaigns: campaignsByTeam.get(teamId) || 0,
      staff: staffByTeam.get(teamId)?.size || 0,
      federations: federationsByTeam.get(teamId)?.size || 0,
    }
  }

  return {
    byTeam,
    totalSelectedMembers: allSelectedActors.size,
    totalCampaigns,
    totalStaff: allActiveStaff.size,
  }
}

export async function getTeamSelections(
  teamId?: string,
  options: { fresh?: boolean } = {},
): Promise<TeamSelection[]> {
  await assertHeaders(TEAM_SELECTION_SHEET, TEAM_SELECTION_HEADERS)
  const [rows, actorTypeRows, federations] = await Promise.all([
    getSheetRows({
      sheetName: TEAM_SELECTION_SHEET,
      spreadsheetId: getNationalTeamsSpreadsheetId(),
      bypassCache: options.fresh,
    }),
    getSheetRows({ sheetName: "TYPES_ACTEURS", spreadsheetId: getReferentialSpreadsheetId() }).catch(() => []),
    getFederationOptions({ fresh: options.fresh }).catch(() => []),
  ])
  const typeLabelMap = new Map<string, string>(
    actorTypeRows
      .filter((row) => clean(row.id_type_acteur))
      .map((row) => [clean(row.id_type_acteur), formatActorTypeLabel(row.nom_type_acteur, row.id_type_acteur)]),
  )
  const federationLabelMap = new Map(federations.map((fed) => [fed.id, fed.sigle || fed.nom || fed.id]))
  const filtered = rows
    .filter((row) => clean(row.id_selection_equipe) && (!teamId || clean(row.id_equipe_nationale) === clean(teamId)))
    .map(mapTeamSelection)
  if (!filtered.length) return []
  const actorLabels = await getActorLabelsByPairs(
    filtered.map((row) => ({ type: row.id_type_acteur, id: row.id_acteur })),
    { requestedOnly: true },
  )
  return filtered.map((row) => {
    const cocType = normalizeCocActorType(row.id_type_acteur)
    return {
      ...row,
      actor_label:
        actorLabels[`${cocType}:${row.id_acteur}`] ||
        actorLabels[`${normalizeActorFamily(row.id_type_acteur)}:${row.id_acteur}`] ||
        row.id_acteur,
      actor_type_label:
        typeLabelMap.get(cocType) ||
        DEFAULT_ACTOR_TYPE_OPTIONS.find((item) => item.id === cocType)?.label ||
        row.id_type_acteur,
      federation_label: row.id_federation
        ? federationLabelMap.get(row.id_federation) || row.id_federation
        : "",
      is_institutional_coc: !row.id_federation,
    }
  })
}

async function validateTeamSelectionAgainstReferences(
  team: NationalTeam,
  row: ReturnType<typeof validateTeamSelectionInput>,
) {
  const [refTables, federations] = await Promise.all([
    getSheetsRows({
      sheetNames: ["TYPES_ACTEURS", "STATUTS_SELECTION"],
      spreadsheetId: getReferentialSpreadsheetId(),
    }),
    getFederationOptions({ fresh: true }).catch(() => []),
  ])
  const allowedActorTypes = new Set(
    refTables.TYPES_ACTEURS.filter(
      (item) => clean(item.id_type_acteur) && clean(item.statut).toUpperCase() !== "INACTIF",
    ).map((item) => clean(item.id_type_acteur)),
  )
  if (allowedActorTypes.size && !allowedActorTypes.has(row.id_type_acteur)) {
    throw new Error("Type d’acteur absent ou inactif dans le référentiel TYPES_ACTEURS.")
  }
  const allowedStatuses = new Set(
    refTables.STATUTS_SELECTION.filter((item) => clean(item.id_statut_selection)).map((item) =>
      clean(item.id_statut_selection),
    ),
  )
  if (allowedStatuses.size && !allowedStatuses.has(row.id_statut_selection)) {
    throw new Error("Statut de sélection absent du référentiel.")
  }

  const actors = await getActorOptionsWithAffiliation(row.id_type_acteur, { fresh: true })
  const actor = actors.find((item) => item.id === row.id_acteur)
  if (!actor) throw new Error("Acteur introuvable ou incohérent avec le type sélectionné.")

  const allowedFederations = new Set(team.federation_ids)
  if (row.id_federation) {
    if (!allowedFederations.has(row.id_federation)) {
      throw new Error("La fédération représentée n’est pas rattachée à cette délégation.")
    }
    if (actor.hasFederationAffiliation && actor.federationId && actor.federationId !== row.id_federation) {
      throw new Error("Cet acteur est rattaché à une autre fédération dans la base acteurs.")
    }
  } else if (actor.hasFederationAffiliation && actor.federationId && !allowedFederations.has(actor.federationId)) {
    throw new Error("Cet acteur est rattaché à une fédération non représentée dans cette délégation.")
  }

  const typeRow = refTables.TYPES_ACTEURS.find((item) => clean(item.id_type_acteur) === row.id_type_acteur)
  const federation = row.id_federation ? federations.find((item) => item.id === row.id_federation) : undefined
  return {
    actor_label: actor.label,
    actor_type_label: typeRow
      ? formatActorTypeLabel(typeRow.nom_type_acteur, row.id_type_acteur)
      : DEFAULT_ACTOR_TYPE_OPTIONS.find((item) => item.id === row.id_type_acteur)?.label || row.id_type_acteur,
    federation_label: row.id_federation ? federation?.sigle || federation?.nom || row.id_federation : "",
    is_institutional_coc: !row.id_federation,
  }
}

export async function createTeamSelection(teamId: string, input: Record<string, unknown>): Promise<TeamSelection> {
  await assertHeaders(TEAM_SELECTION_SHEET, TEAM_SELECTION_HEADERS)
  const team = await getNationalTeam(teamId, { fresh: true })
  if (!team) throw new Error("Délégation introuvable.")
  const row = validateTeamSelectionInput(input)
  const resolved = await validateTeamSelectionAgainstReferences(team, row)
  const existing = (
    await getSheetRows({
      sheetName: TEAM_SELECTION_SHEET,
      spreadsheetId: getNationalTeamsSpreadsheetId(),
      bypassCache: true,
    })
  )
    .map(mapTeamSelection)
    .filter((item) => item.id_selection_equipe)

  if (
    existing.some(
      (item) =>
        item.id_equipe_nationale === teamId &&
        normalizeCocActorType(item.id_type_acteur) === row.id_type_acteur &&
        item.id_acteur === row.id_acteur,
    )
  ) {
    throw new Error("Cette personne est déjà sélectionnée dans cette délégation.")
  }

  const created: TeamSelection = {
    id_selection_equipe: nextId(existing.map((item) => item.id_selection_equipe), "SEQ", 4),
    id_equipe_nationale: teamId,
    ...row,
  }
  await appendSheetRow({
    sheetName: TEAM_SELECTION_SHEET,
    spreadsheetId: getNationalTeamsSpreadsheetId(),
    row: {
      id_selection_equipe: created.id_selection_equipe,
      id_equipe_nationale: created.id_equipe_nationale,
      id_type_acteur: created.id_type_acteur,
      id_acteur: created.id_acteur,
      date_selection: created.date_selection,
      id_statut_selection: created.id_statut_selection,
      observation: created.observation,
      id_federation: created.id_federation,
    },
  })
  return { ...created, ...resolved }
}

export async function updateTeamSelection(
  teamId: string,
  id: string,
  input: Record<string, unknown>,
): Promise<TeamSelection> {
  await assertHeaders(TEAM_SELECTION_SHEET, TEAM_SELECTION_HEADERS)
  const team = await getNationalTeam(teamId, { fresh: true })
  if (!team) throw new Error("Délégation introuvable.")
  const existing = (
    await getSheetRows({
      sheetName: TEAM_SELECTION_SHEET,
      spreadsheetId: getNationalTeamsSpreadsheetId(),
      bypassCache: true,
    })
  )
    .map(mapTeamSelection)
    .filter((item) => item.id_selection_equipe)

  const current = existing.find((item) => item.id_equipe_nationale === teamId && item.id_selection_equipe === id)
  if (!current) throw new Error("Sélection dans la délégation introuvable.")

  const row = validateTeamSelectionInput({
    ...input,
    id_type_acteur: current.id_type_acteur,
    id_acteur: current.id_acteur,
  })
  const resolved = await validateTeamSelectionAgainstReferences(team, row)

  if (
    existing.some(
      (item) =>
        item.id_selection_equipe !== id &&
        item.id_equipe_nationale === teamId &&
        normalizeCocActorType(item.id_type_acteur) === row.id_type_acteur &&
        item.id_acteur === row.id_acteur,
    )
  ) {
    throw new Error("Cette personne est déjà sélectionnée dans cette délégation.")
  }

  await updateSheetCells({
    sheetName: TEAM_SELECTION_SHEET,
    spreadsheetId: getNationalTeamsSpreadsheetId(),
    idColumn: "id_selection_equipe",
    idValue: id,
    updates: [
      { column: "date_selection", value: row.date_selection },
      { column: "id_statut_selection", value: row.id_statut_selection },
      { column: "observation", value: row.observation },
      { column: "id_federation", value: row.id_federation },
    ],
  })
  return { ...current, ...row, ...resolved }
}

export async function getNationalTeamCampaigns(
  teamId?: string,
  options: { fresh?: boolean } = {},
): Promise<NationalTeamCampaign[]> {
  const rows = await getSheetRows({
    sheetName: CAMPAIGN_SHEET,
    spreadsheetId: getNationalTeamsSpreadsheetId(),
    bypassCache: options.fresh,
  })
  return rows
    .filter((row) => clean(row.id_campagne) && (!teamId || clean(row.id_equipe_nationale) === clean(teamId)))
    .map(mapCampaign)
}

export async function getCampaignReferences(): Promise<CampaignReferences> {
  const tables = await getSheetsRows({
    sheetNames: ["STATUTS_CAMPAGNE", "SAISONS", "DISCIPLINES", "CATEGORIES_AGE", "SEXES"],
    spreadsheetId: getReferentialSpreadsheetId(),
  })
  return {
    statuses: uniqueReferenceOptions(
      tables.STATUTS_CAMPAGNE.filter((row) => row.id_statut_campagne).map((row) => ({
        id: clean(row.id_statut_campagne),
        label: clean(row.nom_statut_campagne) || clean(row.id_statut_campagne),
      })),
    ),
    seasons: tables.SAISONS.filter((row) => row.id_saison).map((row) => ({
      id: clean(row.id_saison),
      label: clean(row.nom_saison) || clean(row.id_saison),
      dateStart: clean(row.date_debut),
      dateEnd: clean(row.date_fin),
    })),
    disciplines: uniqueReferenceOptions(
      tables.DISCIPLINES.filter((row) => row.id_discipline).map((row) => ({
        id: clean(row.id_discipline),
        label: clean(row.nom_discipline) || clean(row.id_discipline),
        parentId: clean(row.id_sport),
      })),
    ),
    ageCategories: uniqueReferenceOptions(
      tables.CATEGORIES_AGE.filter((row) => row.id_categorie_age).map((row) => ({
        id: clean(row.id_categorie_age),
        label: clean(row.nom_categorie_age) || clean(row.id_categorie_age),
        parentId: clean(row.id_discipline || row.id_sport),
      })),
    ),
    sexes: uniqueReferenceOptions(
      tables.SEXES.filter((row) => row.id_sexe).map((row) => ({
        id: clean(row.id_sexe),
        label: clean(row.nom_sexe) || clean(row.id_sexe),
      })),
    ),
  }
}

async function getCampaignMutationContext(teamId: string) {
  const [teamTables, referenceTables] = await Promise.all([
    getSheetsRows({
      sheetNames: [TEAM_SHEET, CAMPAIGN_SHEET],
      spreadsheetId: getNationalTeamsSpreadsheetId(),
      bypassCache: true,
    }),
    getSheetsRows({
      sheetNames: ["SAISONS", "STATUTS_CAMPAGNE", "DISCIPLINES", "CATEGORIES_AGE", "SEXES"],
      spreadsheetId: getReferentialSpreadsheetId(),
    }),
  ])
  const teamRow = (teamTables[TEAM_SHEET] || []).find((row) => clean(row.id_equipe_nationale) === teamId)
  const team = teamRow ? mapTeam(teamRow, new Map(), new Map(), new Map()) : undefined
  const allCampaigns = (teamTables[CAMPAIGN_SHEET] || []).map(mapCampaign).filter((row) => row.id_campagne)
  const campaigns = allCampaigns.filter((row) => row.id_equipe_nationale === teamId)
  const statuses = new Set(
    referenceTables.STATUTS_CAMPAGNE.filter((row) => row.id_statut_campagne).map((row) => clean(row.id_statut_campagne)),
  )
  const seasons = new Set(referenceTables.SAISONS.filter((row) => row.id_saison).map((row) => clean(row.id_saison)))
  const disciplines = new Set(
    referenceTables.DISCIPLINES.filter((row) => row.id_discipline).map((row) => clean(row.id_discipline)),
  )
  const ageCategories = new Set(
    referenceTables.CATEGORIES_AGE.filter((row) => row.id_categorie_age).map((row) => clean(row.id_categorie_age)),
  )
  const sexes = new Set(referenceTables.SEXES.filter((row) => row.id_sexe).map((row) => clean(row.id_sexe)))
  return { team, campaigns, allCampaigns, statuses, seasons, disciplines, ageCategories, sexes }
}

function assertCampaignOptionalReferences(
  row: ReturnType<typeof validateCampaignInput>,
  context: Awaited<ReturnType<typeof getCampaignMutationContext>>,
) {
  if (!context.statuses.has(row.id_statut_campagne)) {
    throw new Error("Statut de campagne absent du référentiel.")
  }
  if (row.id_discipline && !context.disciplines.has(row.id_discipline)) {
    throw new Error("Discipline absente du référentiel.")
  }
  if (row.id_categorie_age && !context.ageCategories.has(row.id_categorie_age)) {
    throw new Error("Catégorie d’âge absente du référentiel.")
  }
  if (row.id_sexe && !context.sexes.has(row.id_sexe)) {
    throw new Error("Sexe absent du référentiel.")
  }
}

export async function createNationalTeamCampaign(teamId: string, input: Record<string, unknown>) {
  await assertHeaders(CAMPAIGN_SHEET, CAMPAIGN_HEADERS)
  const context = await getCampaignMutationContext(teamId)
  if (!context.team) throw new Error("Délégation introuvable.")
  const row = validateCampaignInput(input, { requireLieu: true })
  assertCampaignOptionalReferences(row, context)
  const existing = context.allCampaigns
  if (
    existing.some(
      (item) =>
        item.id_equipe_nationale === teamId &&
        normalized(item.nom_campagne) === normalized(row.nom_campagne) &&
        item.date_debut === row.date_debut &&
        item.date_fin === row.date_fin,
    )
  ) {
    throw new Error("Cette campagne existe déjà pour cette délégation.")
  }
  const created: NationalTeamCampaign = {
    id_campagne: nextId(existing.map((item) => item.id_campagne), "CAM", 4),
    id_equipe_nationale: teamId,
    ...row,
    // La saison est toujours héritée de la délégation.
    id_saison: context.team.id_saison,
  }
  await appendSheetRow({ sheetName: CAMPAIGN_SHEET, spreadsheetId: getNationalTeamsSpreadsheetId(), row: created })
  return created
}

export async function updateNationalTeamCampaign(teamId: string, id: string, input: Record<string, unknown>) {
  await assertHeaders(CAMPAIGN_SHEET, CAMPAIGN_HEADERS)
  const context = await getCampaignMutationContext(teamId)
  if (!context.team) throw new Error("Délégation introuvable.")
  const existing = context.campaigns
  const current = existing.find((item) => item.id_campagne === id)
  if (!current) throw new Error("Campagne introuvable.")
  const row = validateCampaignInput(input, { requireLieu: Boolean(current.lieu) })
  assertCampaignOptionalReferences(row, context)
  if (
    existing.some(
      (item) =>
        item.id_campagne !== id &&
        normalized(item.nom_campagne) === normalized(row.nom_campagne) &&
        item.date_debut === row.date_debut &&
        item.date_fin === row.date_fin,
    )
  ) {
    throw new Error("Cette campagne existe déjà pour cette délégation.")
  }
  const inheritedSeason = context.team.id_saison || current.id_saison
  const nextRow = { ...row, id_saison: inheritedSeason }
  await updateSheetCells({
    sheetName: CAMPAIGN_SHEET,
    spreadsheetId: getNationalTeamsSpreadsheetId(),
    idColumn: "id_campagne",
    idValue: id,
    updates: Object.entries(nextRow).map(([column, value]) => ({ column, value })),
  })
  return { ...current, ...nextRow }
}

export async function getCampaignSelections(
  teamId?: string,
  options: {
    fresh?: boolean
    campaigns?: NationalTeamCampaign[] | Promise<NationalTeamCampaign[]>
    teamSelections?: TeamSelection[] | Promise<TeamSelection[]>
  } = {},
): Promise<AthleteSelection[]> {
  const [campaigns, selections, teamSelections] = await Promise.all([
    options.campaigns ?? getNationalTeamCampaigns(teamId, options),
    getSheetRows({
      sheetName: ATHLETE_SELECTION_SHEET,
      spreadsheetId: getNationalTeamsSpreadsheetId(),
      bypassCache: options.fresh,
    }),
    options.teamSelections ?? (teamId ? getTeamSelections(teamId, options).catch(() => []) : Promise.resolve([])),
  ])
  const campaignMap = new Map(campaigns.map((row) => [row.id_campagne, row]))
  const teamSelectionMap = new Map(teamSelections.map((row) => [row.id_selection_equipe, row]))
  const matched = selections.filter((row) => clean(row.id_selection) && campaignMap.has(clean(row.id_campagne)))
  if (!matched.length) return []
  const athletes = await getActorOptions("ATHLETE")
  const athleteMap = new Map(athletes.map((row) => [row.id, row.label]))
  return matched.map((row) => {
    const teamSelection = teamSelectionMap.get(clean(row.id_selection_equipe))
    return {
      id_selection: clean(row.id_selection),
      id_campagne: clean(row.id_campagne),
      id_athlete: clean(row.id_athlete),
      id_poste: clean(row.id_poste),
      id_categorie_poids: clean(row.id_categorie_poids),
      id_grade_sportif: clean(row.id_grade_sportif),
      date_selection: clean(row.date_selection),
      id_statut_selection: clean(row.id_statut_selection),
      observation: clean(row.observation),
      id_selection_equipe: clean(row.id_selection_equipe),
      athlete_label: teamSelection?.actor_label || athleteMap.get(clean(row.id_athlete)) || clean(row.id_athlete),
      campaign_label: campaignMap.get(clean(row.id_campagne))?.nom_campagne || clean(row.id_campagne),
      selection_date_equipe: teamSelection?.date_selection || "",
      federation_id: teamSelection?.id_federation || "",
    }
  })
}

// A request owns these promises; no data is shared between users or requests.
export async function getNationalTeamDetailSelections(
  teamId: string,
  context: { campaigns: Promise<NationalTeamCampaign[]>; teamSelections: Promise<TeamSelection[]> },
) {
  return getCampaignSelections(teamId, {
    fresh: true,
    campaigns: context.campaigns,
    teamSelections: context.teamSelections.catch(() => []),
  })
}

export async function getStaffAssignments(
  teamId?: string,
  options: { fresh?: boolean } = {},
): Promise<StaffAssignment[]> {
  const spreadsheetId = getNationalTeamsSpreadsheetId()
  const [rows, campaigns] = await Promise.all([
    getSheetRows({ sheetName: STAFF_ASSIGNMENT_SHEET, spreadsheetId, bypassCache: options.fresh }),
    getNationalTeamCampaigns(teamId, options),
  ])
  const campaignMap = new Map(campaigns.map((row) => [row.id_campagne, row]))
  const normalizedTeamId = clean(teamId)
  return rows
    .map((row) => {
      const campaignId = clean(row.id_campagne)
      const linkedCampaign = campaignMap.get(campaignId)
      const resolvedTeamId = clean(row.id_equipe_nationale) || linkedCampaign?.id_equipe_nationale || ""
      return {
        id_affectation_staff: clean(row.id_affectation_staff),
        id_campagne: campaignId,
        id_acteur_coc: clean(row.id_acteur_coc),
        id_type_acteur: clean(row.id_type_acteur),
        id_role_staff: clean(row.id_role_staff),
        date_debut: clean(row.date_debut),
        date_fin: clean(row.date_fin),
        observation: clean(row.observation),
        id_equipe_nationale: resolvedTeamId,
        id_selection_equipe: clean(row.id_selection_equipe),
        campaign_label: linkedCampaign?.nom_campagne || "",
      }
    })
    .filter(
      (row) =>
        row.id_affectation_staff &&
        (!normalizedTeamId || row.id_equipe_nationale === normalizedTeamId || (row.id_campagne && campaignMap.has(row.id_campagne))),
    )
}

export async function getCampaignStaff(teamId?: string): Promise<StaffAssignment[]> {
  const rows = await getStaffAssignments(teamId)
  return rows.filter((row) => Boolean(row.id_campagne))
}

export async function getSelectionStatuses(): Promise<ReferenceOption[]> {
  const statuses = await getSheetRows({
    sheetName: "STATUTS_SELECTION",
    spreadsheetId: getReferentialSpreadsheetId(),
  })
  return uniqueReferenceOptions(
    statuses
      .filter((row) => row.id_statut_selection)
      .map((row) => ({
        id: clean(row.id_statut_selection),
        label: clean(row.nom_statut_selection) || clean(row.id_statut_selection),
      })),
  )
}

export async function getSelectionReferences(options: { includeActors?: boolean } = {}) {
  const [statuses, athletes] = await Promise.all([
    getSelectionStatuses(),
    options.includeActors === false ? Promise.resolve([]) : getActorOptions("ATHLETE"),
  ])
  return { statuses, athletes }
}

export async function createCampaignSelection(teamId: string, input: Record<string, unknown>) {
  await assertHeaders(ATHLETE_SELECTION_SHEET, ATHLETE_MOBILIZATION_HEADERS)
  const row = validateSelectionInput(input, { requireTeamSelection: true })
  const [campaigns, teamSelections, statuses, existing] = await Promise.all([
    getNationalTeamCampaigns(teamId, { fresh: true }),
    getTeamSelections(teamId, { fresh: true }),
    getSelectionStatuses(),
    getCampaignSelections(undefined, { fresh: true }),
  ])
  const campaign = campaigns.find((item) => item.id_campagne === row.id_campagne)
  if (!campaign) throw new Error("Campagne étrangère à la délégation.")
  if (!statuses.some((item) => item.id === row.id_statut_selection)) {
    throw new Error("Statut de sélection absent du référentiel.")
  }

  const teamSelection = teamSelections.find((item) => item.id_selection_equipe === row.id_selection_equipe)
  if (!teamSelection) {
    throw new Error("La sélection initiale est introuvable ou appartient à une autre délégation.")
  }
  if (!isAthleteActorType(teamSelection.id_type_acteur)) {
    throw new Error("Seuls les athlètes sélectionnés dans la délégation peuvent être affectés dans SELECTIONS_ATHLETES.")
  }
  if (row.id_athlete && row.id_athlete !== teamSelection.id_acteur) {
    throw new Error("L’athlète ne correspond pas à la sélection de délégation référencée.")
  }
  const athleteId = teamSelection.id_acteur

  if (
    existing.some(
      (item) =>
        item.id_campagne === row.id_campagne &&
        (item.id_selection_equipe === teamSelection.id_selection_equipe || item.id_athlete === athleteId) &&
        item.id_statut_selection !== "RETIRE",
    )
  ) {
    throw new Error("Cet athlète est déjà affecté à cette campagne.")
  }

  const created: AthleteSelection = {
    id_selection: nextId(existing.map((item) => item.id_selection), "SEL", 4),
    id_campagne: row.id_campagne,
    id_athlete: athleteId,
    id_poste: row.id_poste,
    id_categorie_poids: row.id_categorie_poids,
    id_grade_sportif: row.id_grade_sportif,
    date_selection: row.date_selection,
    id_statut_selection: row.id_statut_selection,
    observation: row.observation,
    id_selection_equipe: teamSelection.id_selection_equipe,
  }
  await appendSheetRow({
    sheetName: ATHLETE_SELECTION_SHEET,
    spreadsheetId: getNationalTeamsSpreadsheetId(),
    row: {
      id_selection: created.id_selection,
      id_campagne: created.id_campagne,
      id_athlete: created.id_athlete,
      id_poste: created.id_poste,
      id_categorie_poids: created.id_categorie_poids,
      id_grade_sportif: created.id_grade_sportif,
      date_selection: created.date_selection,
      id_statut_selection: created.id_statut_selection,
      observation: created.observation,
      id_selection_equipe: created.id_selection_equipe,
    },
  })
  return {
    ...created,
    athlete_label: teamSelection.actor_label || athleteId,
    campaign_label: campaign.nom_campagne,
    federation_id: teamSelection.id_federation,
  }
}

export async function updateCampaignSelection(teamId: string, id: string, input: Record<string, unknown>) {
  await assertHeaders(ATHLETE_SELECTION_SHEET, ATHLETE_MOBILIZATION_HEADERS)
  const [selections, campaigns, statuses] = await Promise.all([
    getCampaignSelections(teamId, { fresh: true }),
    getNationalTeamCampaigns(teamId, { fresh: true }),
    getSelectionStatuses(),
  ])
  const current = selections.find((item) => item.id_selection === id)
  if (!current) throw new Error("Affectation d’athlète introuvable.")
  const campaign = campaigns.find((item) => item.id_campagne === current.id_campagne)
  if (!campaign) throw new Error("Campagne introuvable.")
  const row = validateSelectionInput({
    ...input,
    id_campagne: current.id_campagne,
    id_athlete: current.id_athlete,
    id_selection_equipe: current.id_selection_equipe || input.id_selection_equipe,
  })
  if (!statuses.some((item) => item.id === row.id_statut_selection)) {
    throw new Error("Statut de sélection absent du référentiel.")
  }
  await updateSheetCells({
    sheetName: ATHLETE_SELECTION_SHEET,
    spreadsheetId: getNationalTeamsSpreadsheetId(),
    idColumn: "id_selection",
    idValue: id,
    updates: [
      { column: "id_poste", value: row.id_poste },
      { column: "id_categorie_poids", value: row.id_categorie_poids },
      { column: "id_grade_sportif", value: row.id_grade_sportif },
      { column: "date_selection", value: row.date_selection },
      { column: "id_statut_selection", value: row.id_statut_selection },
      { column: "observation", value: row.observation },
    ],
  })
  return { ...current, ...row, id_campagne: current.id_campagne, id_athlete: current.id_athlete }
}

// Feuille historique conservée sur le classeur, hors du parcours opérationnel.
export async function getTeamEvolutions(
  teamId: string,
  options: { fresh?: boolean } = {},
): Promise<TeamEvolution[]> {
  try {
    const rows = await getSheetRows({
      sheetName: EVOLUTION_SHEET,
      spreadsheetId: getNationalTeamsSpreadsheetId(),
      bypassCache: options.fresh,
    })
    return rows
      .map(mapEvolution)
      .filter((row) => row.id_evolution && row.id_equipe_nationale === clean(teamId))
  } catch {
    return []
  }
}

export async function getNationalTeamMembers(
  teamId?: string,
  actorId?: string,
  actorType?: string,
  options: { fresh?: boolean; staffOnly?: boolean } = {},
): Promise<NationalTeamMember[]> {
  const sheetNames = [TEAM_SELECTION_SHEET, CAMPAIGN_SHEET, STAFF_ASSIGNMENT_SHEET]
  if (!options.staffOnly) sheetNames.push(ATHLETE_SELECTION_SHEET)
  const rows = await getMemberTables(sheetNames, options.fresh)

  const campaigns = new Map((rows[CAMPAIGN_SHEET] || []).map((row) => [clean(row.id_campagne), row]))
  const selectionById = new Map(
    (rows[TEAM_SELECTION_SHEET] || [])
      .filter((row) => clean(row.id_selection_equipe))
      .map((row) => [clean(row.id_selection_equipe), row]),
  )
  const today = new Date().toISOString().slice(0, 10)
  const targetTeam = clean(teamId)
  const targetActor = clean(actorId)
  const targetFamily = actorType ? normalizeActorFamily(actorType) || clean(actorType).toUpperCase() : ""
  const matches = (resolvedTeam: string, resolvedActor: unknown, resolvedType: unknown) => {
    if (!resolvedTeam || (teamId && resolvedTeam !== targetTeam) || (actorId && clean(resolvedActor) !== targetActor)) return false
    if (!targetFamily) return true
    const family = normalizeActorFamily(resolvedType) || clean(resolvedType)
    return normalizeActorFamily(family) === targetFamily || family === targetFamily
  }

  const teamSelections: NationalTeamMember[] = (options.staffOnly ? [] : rows[TEAM_SELECTION_SHEET] || [])
    .filter((row) => clean(row.id_selection_equipe) && matches(clean(row.id_equipe_nationale), row.id_acteur, targetFamily ? row.id_type_acteur : undefined))
    .map((row) => {
      const id = clean(row.id_selection_equipe)
      const family = normalizeActorFamily(row.id_type_acteur) || clean(row.id_type_acteur)
      return {
        id_membre_equipe_nationale: `SEQ:${id}`,
        id_equipe_nationale: clean(row.id_equipe_nationale),
        id_acteur_coc: clean(row.id_acteur),
        id_type_acteur: family,
        role_equipe: family === "ATHLETE" ? "ATHLETE" : clean(row.id_type_acteur),
        date_debut: clean(row.date_selection),
        date_fin: "",
        statut: clean(row.id_statut_selection),
        observations: clean(row.observation),
        id_selection_equipe: id,
        id_federation: clean(row.id_federation),
        source: "SELECTION_EQUIPE" as const,
      }
    })

  const legacyAthletes: NationalTeamMember[] = (rows[ATHLETE_SELECTION_SHEET] || [])
    .filter((row) => clean(row.id_selection) && !selectionById.has(clean(row.id_selection_equipe)) &&
      matches(clean(campaigns.get(clean(row.id_campagne))?.id_equipe_nationale), row.id_athlete, "ATHLETE"))
    .map((row) => {
      const campaign = campaigns.get(clean(row.id_campagne))
      return {
        id_membre_equipe_nationale: `ATH:${clean(row.id_selection)}`,
        id_equipe_nationale: clean(campaign?.id_equipe_nationale),
        id_acteur_coc: clean(row.id_athlete),
        id_type_acteur: "ATHLETE",
        role_equipe: "ATHLETE",
        date_debut: clean(row.date_selection || campaign?.date_debut),
        date_fin: clean(campaign?.date_fin),
        statut: clean(row.id_statut_selection || campaign?.id_statut_campagne),
        observations: clean(row.observation),
        id_campagne: clean(row.id_campagne),
        id_selection_equipe: clean(row.id_selection_equipe),
        source: "MOBILISATION" as const,
      }
    })

  const staff: NationalTeamMember[] = (rows[STAFF_ASSIGNMENT_SHEET] || [])
    .filter((row) => clean(row.id_affectation_staff) && matches(
      clean(row.id_equipe_nationale) || clean(campaigns.get(clean(row.id_campagne))?.id_equipe_nationale),
      row.id_acteur_coc, targetFamily ? row.id_type_acteur : undefined,
    ))
    .map((row) => {
      const campaign = campaigns.get(clean(row.id_campagne))
      const selection = selectionById.get(clean(row.id_selection_equipe))
      const family = normalizeActorFamily(row.id_type_acteur) || clean(row.id_type_acteur)
      const dateFin = clean(row.date_fin)
      return {
        id_membre_equipe_nationale: `STAFF:${clean(row.id_affectation_staff)}`,
        id_equipe_nationale: clean(row.id_equipe_nationale) || clean(campaign?.id_equipe_nationale),
        id_acteur_coc: clean(row.id_acteur_coc),
        id_type_acteur: family,
        role_equipe: clean(row.id_role_staff),
        date_debut: clean(row.date_debut),
        date_fin: dateFin,
        statut: dateFin && dateFin < today ? "INACTIF" : "ACTIF",
        observations: clean(row.observation),
        id_campagne: clean(row.id_campagne),
        id_selection_equipe: clean(row.id_selection_equipe),
        id_federation: clean(selection?.id_federation),
        source: "STAFF" as const,
      }
    })

  return [...teamSelections, ...legacyAthletes, ...staff]
}

export async function getNationalTeamReferences(
  options: { fresh?: boolean } = {},
): Promise<NationalTeamReferences> {
  const spreadsheetId = getReferentialSpreadsheetId()
  const [federations, competitions, refs] = await Promise.all([
    getFederationOptions({ fresh: options.fresh }).catch(() => []),
    getCompetitionRefRows({ fresh: options.fresh }),
    getSheetsRows({
      sheetNames: [
        "SPORTS",
        "DISCIPLINES",
        "EPREUVES",
        "CATEGORIES_AGE",
        "SAISONS",
        "SEXES",
        "TYPES_ACTEURS",
        "STATUTS_SELECTION",
        "STATUTS_CAMPAGNE",
      ],
      spreadsheetId,
      bypassCache: options.fresh,
    }),
  ])

  let roles: ReferenceOption[] = NATIONAL_TEAM_ROLES.map((id) => ({
    id,
    label:
      (
        {
          ATHLETE: "Athlète",
          COACH_PRINCIPAL: "Coach principal",
          ASSISTANT_COACH: "Assistant coach",
          MEDECIN: "Médecin",
          PREPARATEUR: "Préparateur",
          SPARRING_PARTNER: "Sparring-partner",
          OFFICIEL: "Officiel",
          AUTRE: "Autre",
        } as Record<string, string>
      )[id] || id,
  }))
  let rolesReferentialAvailable = false
  try {
    const found = (await getSheetRows({ sheetName: "ROLES_STAFF_EQUIPE_NATIONALE", spreadsheetId }))
      .filter((row) => row.id_role_staff)
      .map((row) => ({
        id: clean(row.id_role_staff),
        label: clean(row.nom_role_staff) || clean(row.id_role_staff),
        parentId: clean(row.id_type_acteur),
      }))
    if (found.length) {
      roles = found
      rolesReferentialAvailable = true
    }
  } catch {}

  const ageCategories = uniqueReferenceOptions(
    (refs.CATEGORIES_AGE || [])
      .filter((row) => row.id_categorie_age)
      .map((row) => ({
        id: clean(row.id_categorie_age),
        label: clean(row.nom_categorie_age) || clean(row.id_categorie_age),
        parentId: clean(row.id_discipline || row.id_sport),
      })),
  )

  const actorTypes = uniqueReferenceOptions(
    (refs.TYPES_ACTEURS || [])
      .filter((row) => row.id_type_acteur && clean(row.statut).toUpperCase() !== "INACTIF")
      .map((row) => ({
        id: clean(row.id_type_acteur),
        label: formatActorTypeLabel(row.nom_type_acteur, row.id_type_acteur),
        status: clean(row.statut),
      })),
  )

  return {
    competitions,
    federations: uniqueReferenceOptions(
      federations.map((item) => ({
        id: item.id,
        label: item.sigle || item.nom,
        secondary: item.nom,
        parentId: item.idSport,
      })),
    ),
    sports: uniqueReferenceOptions(
      (refs.SPORTS || [])
        .filter((row) => row.id_sport)
        .map((row) => ({ id: clean(row.id_sport), label: clean(row.nom_sport) || clean(row.id_sport) })),
    ),
    disciplines: uniqueReferenceOptions(
      (refs.DISCIPLINES || [])
        .filter((row) => row.id_discipline)
        .map((row) => ({
          id: clean(row.id_discipline),
          label: clean(row.nom_discipline) || clean(row.id_discipline),
          parentId: clean(row.id_sport),
        })),
    ),
    events: uniqueReferenceOptions(
      (refs.EPREUVES || [])
        .filter((row) => row.id_epreuve)
        .map((row) => ({
          id: clean(row.id_epreuve),
          label: clean(row.nom_epreuve) || clean(row.id_epreuve),
          disciplineId: clean(row.id_discipline),
        })),
    ),
    ageCategories,
    sexes: uniqueReferenceOptions(
      (refs.SEXES || [])
        .filter((row) => row.id_sexe)
        .map((row) => ({ id: clean(row.id_sexe), label: clean(row.nom_sexe) || clean(row.id_sexe) })),
    ),
    seasons: (refs.SAISONS || [])
      .filter((row) => row.id_saison)
      .map((row) => ({
        id: clean(row.id_saison),
        label: clean(row.nom_saison) || clean(row.id_saison),
        dateStart: clean(row.date_debut),
        dateEnd: clean(row.date_fin),
      })),
    currentSeasonId: seasonContext(
      (refs.SAISONS || []).map(
        (row) => Object.fromEntries(SEASON_HEADERS.map((key) => [key, clean(row[key])])) as Season,
      ),
    ).currentSeason?.id_saison,
    actorTypes: actorTypes.length ? actorTypes : DEFAULT_ACTOR_TYPE_OPTIONS,
    selectionStatuses: uniqueReferenceOptions(
      (refs.STATUTS_SELECTION || [])
        .filter((row) => row.id_statut_selection)
        .map((row) => ({
          id: clean(row.id_statut_selection),
          label: clean(row.nom_statut_selection) || clean(row.id_statut_selection),
        })),
    ),
    campaignStatuses: uniqueReferenceOptions(
      (refs.STATUTS_CAMPAGNE || [])
        .filter((row) => row.id_statut_campagne)
        .map((row) => ({
          id: clean(row.id_statut_campagne),
          label: clean(row.nom_statut_campagne) || clean(row.id_statut_campagne),
        })),
    ),
    roles: uniqueReferenceOptions(roles),
    ageCategoriesAvailable: ageCategories.length > 0,
    rolesReferentialAvailable,
  }
}

async function validateDelegationReferences(row: ReturnType<typeof validateTeamInput>) {
  const [federations, competitions, seasonRows] = await Promise.all([
    getFederationOptions({ fresh: true }),
    getCompetitionRefRows({ fresh: true }),
    getSheetRows({
      sheetName: "SAISONS",
      spreadsheetId: getReferentialSpreadsheetId(),
      bypassCache: true,
    }),
  ])
  const seasonRow = seasonRows.find((item) => clean(item.id_saison) === row.id_saison)
  if (!seasonRow) throw new Error("Saison introuvable dans le référentiel.")
  const competition = competitions.find((item) => item.id === row.id_competition)
  if (!competition) throw new Error("Compétition de référence introuvable.")
  const federationMap = new Map(federations.map((item) => [item.id, item]))
  const unknownFederation = row.federation_ids.find((fedId) => !federationMap.has(fedId))
  if (unknownFederation) throw new Error("Une ou plusieurs fédérations sélectionnées sont introuvables.")
  return {
    federationMap,
    competition,
    seasonLabel: clean(seasonRow.nom_saison) || row.id_saison,
  }
}

function buildFederationLinkRows(
  teamId: string,
  federationIds: string[],
  existingLinkIds: string[],
) {
  const runningIds = [...existingLinkIds]
  return federationIds.map((federationId) => {
    const id = nextId(runningIds, "RFE", 4)
    runningIds.push(id)
    return {
      id_rattachement_equipe: id,
      id_equipe_nationale: teamId,
      id_federation: federationId,
      observation: "",
    }
  })
}

export async function createNationalTeam(input: Record<string, unknown>): Promise<NationalTeam> {
  await Promise.all([
    assertHeaders(TEAM_SHEET, NATIONAL_TEAM_HEADERS),
    assertHeaders(TEAM_FEDERATION_SHEET, TEAM_FEDERATION_HEADERS),
  ])
  const row = validateTeamInput(input)
  const { federationMap, competition, seasonLabel } = await validateDelegationReferences(row)
  const spreadsheetId = getNationalTeamsSpreadsheetId()

  const tables = await getSheetsRows({
    sheetNames: [TEAM_SHEET, TEAM_FEDERATION_SHEET],
    spreadsheetId,
    bypassCache: true,
  })
  const existingTeams = (tables[TEAM_SHEET] || []).filter((item) => clean(item.id_equipe_nationale))
  const existingLinks = (tables[TEAM_FEDERATION_SHEET] || []).filter(
    (item) => clean(item.id_equipe_nationale) && clean(item.id_federation),
  )

  let teamId = ""
  let attachedFederationIds: string[] = []

  if (row.resume_team_id) {
    const resumed = existingTeams.find((item) => clean(item.id_equipe_nationale) === row.resume_team_id)
    if (!resumed) throw new Error("Délégation à compléter introuvable.")
    if (clean(resumed.id_saison) !== row.id_saison || clean(resumed.id_competition) !== row.id_competition) {
      throw new Error("La délégation à compléter ne correspond pas à la saison ou à la compétition demandée.")
    }
    teamId = clean(resumed.id_equipe_nationale)
    attachedFederationIds = [
      ...new Set(
        existingLinks
          .filter((link) => clean(link.id_equipe_nationale) === teamId)
          .map((link) => clean(link.id_federation)),
      ),
    ]
  } else {
    const matchingTeam = existingTeams.find(
      (item) =>
        clean(item.id_saison) === row.id_saison &&
        clean(item.id_competition) === row.id_competition &&
        normalized(item.nom_equipe_nationale) === normalized(row.nom_equipe_nationale),
    )
    if (matchingTeam) {
      const matchId = clean(matchingTeam.id_equipe_nationale)
      const existingFedIds = [
        ...new Set(
          existingLinks
            .filter((link) => clean(link.id_equipe_nationale) === matchId)
            .map((link) => clean(link.id_federation)),
        ),
      ]
      const missingForMatch = row.federation_ids.filter((fedId) => !existingFedIds.includes(fedId))
      if (!missingForMatch.length || existingFedIds.length > 0 && missingForMatch.length === 0) {
        throw new Error(
          `Une délégation portant ce nom existe déjà pour cette saison et cette compétition (${clean(matchingTeam.nom_equipe_nationale)} · ${matchId}).`,
        )
      }
      if (existingFedIds.length > 0) {
        // S'il manque uniquement des rattachements d'une tentative précédente incomplète,
        // on reprend sans dupliquer EQUIPES_NATIONALES seulement si l'ensemble existant est un sous-ensemble strict.
        const isSubset = existingFedIds.every((fedId) => row.federation_ids.includes(fedId))
        if (!isSubset) {
          throw new Error(
            `Une délégation portant ce nom existe déjà pour cette saison et cette compétition (${clean(matchingTeam.nom_equipe_nationale)} · ${matchId}).`,
          )
        }
      }
      teamId = matchId
      attachedFederationIds = existingFedIds
    }
  }

  if (!teamId) {
    teamId = nextId(existingTeams.map((team) => clean(team.id_equipe_nationale)), "EQN")
    const physical = {
      id_equipe_nationale: teamId,
      id_saison: row.id_saison,
      nom_equipe_nationale: row.nom_equipe_nationale,
      statut: row.statut,
      observation: row.observation,
      id_competition: row.id_competition,
    }
    await appendSheetRow({
      sheetName: TEAM_SHEET,
      spreadsheetId,
      row: physical,
    })
  }

  const attachedSet = new Set(attachedFederationIds)
  const missingFederationIds = row.federation_ids.filter((fedId) => !attachedSet.has(fedId))
  let createdLinks: {
    id_rattachement_equipe: string
    id_equipe_nationale: string
    id_federation: string
    observation: string
  }[] = []

  if (missingFederationIds.length) {
    createdLinks = buildFederationLinkRows(
      teamId,
      missingFederationIds,
      existingLinks.map((link) => clean(link.id_rattachement_equipe)),
    )
    try {
      await appendSheetRows({
        sheetName: TEAM_FEDERATION_SHEET,
        spreadsheetId,
        rows: createdLinks,
      })
    } catch {
      throw new PartialDelegationCreationError(
        "La délégation a été créée, mais l’enregistrement des fédérations représentées a échoué. Réessayez pour compléter uniquement les rattachements manquants sans créer de doublon.",
        {
          partialTeamId: teamId,
          attachedFederationIds,
          missingFederationIds,
        },
      )
    }
  }

  const allTeamLinks: DelegationFederation[] = [
    ...existingLinks
      .filter((link) => clean(link.id_equipe_nationale) === teamId)
      .map((link) => ({
        id_rattachement_equipe: clean(link.id_rattachement_equipe),
        id_equipe_nationale: teamId,
        id_federation: clean(link.id_federation),
        observation: clean(link.observation),
      })),
    ...createdLinks,
  ].map((link) => {
    const fed = federationMap.get(link.id_federation)
    return {
      ...link,
      federation_label: fed?.sigle || fed?.nom || link.id_federation,
      federation_name: fed?.nom || fed?.sigle || link.id_federation,
    }
  })

  return {
    id_equipe_nationale: teamId,
    id_saison: row.id_saison,
    nom_equipe_nationale: row.nom_equipe_nationale,
    statut: row.statut,
    observation: row.observation,
    observations: row.observation,
    id_competition: row.id_competition,
    federation_ids: allTeamLinks.map((item) => item.id_federation),
    federations: allTeamLinks,
    competition_label: competition.label,
    competition_edition: competition.edition || "",
    season_label: seasonLabel,
  }
}

export async function updateNationalTeam(id: string, input: Record<string, unknown>): Promise<NationalTeam> {
  await Promise.all([
    assertHeaders(TEAM_SHEET, NATIONAL_TEAM_HEADERS),
    assertHeaders(TEAM_FEDERATION_SHEET, TEAM_FEDERATION_HEADERS),
  ])
  const current = await getNationalTeam(id, { fresh: true })
  if (!current) throw new Error("Délégation introuvable.")
  const row = validateTeamInput(input)
  const { federationMap, competition, seasonLabel } = await validateDelegationReferences(row)
  const spreadsheetId = getNationalTeamsSpreadsheetId()

  const allTeams = await getNationalTeams({ fresh: true })
  const duplicate = allTeams.find(
    (item) =>
      item.id_equipe_nationale !== id &&
      item.id_saison === row.id_saison &&
      item.id_competition === row.id_competition &&
      normalized(item.nom_equipe_nationale) === normalized(row.nom_equipe_nationale),
  )
  if (duplicate) {
    throw new Error("Une autre délégation porte déjà ce nom pour cette saison et cette compétition.")
  }

  // Blocage du changement de compétition si des engagements existent déjà pour cette délégation.
  if (current.id_competition && row.id_competition !== current.id_competition) {
    const [campaigns, engagements] = await Promise.all([
      getNationalTeamCampaigns(id, { fresh: true }),
      getSheetRows({
        sheetName: "ENGAGEMENTS_CAMPAGNES_PROGRAMMES",
        spreadsheetId: getCompetitionsSpreadsheetId(),
        bypassCache: true,
      }).catch(() => []),
    ])
    const campaignIds = new Set(campaigns.map((item) => item.id_campagne))
    const hasEngagements = engagements.some(
      (item) => clean(item.id_engagement_campagne) && campaignIds.has(clean(item.id_campagne)),
    )
    if (hasEngagements) {
      throw new Error(
        "Impossible de modifier la compétition de référence : des campagnes de cette délégation sont déjà engagées dans des programmes de compétition.",
      )
    }
  }

  const currentLinks = current.federations || []
  const desiredSet = new Set(row.federation_ids)
  const toRemove = currentLinks.filter((link) => !desiredSet.has(link.id_federation))
  const toAdd = row.federation_ids.filter((fedId) => !currentLinks.some((link) => link.id_federation === fedId))

  // Blocage du retrait d'une fédération encore utilisée par une sélection de participant.
  if (toRemove.length) {
    const selections = await getTeamSelections(id, { fresh: true })
    for (const removed of toRemove) {
      const dependentCount = selections.filter((sel) => sel.id_federation === removed.id_federation).length
      if (dependentCount > 0) {
        throw new Error(
          `Impossible de retirer la fédération ${removed.federation_label || removed.id_federation} : elle est encore associée à ${dependentCount} sélection${dependentCount > 1 ? "s" : ""} de participant.`,
        )
      }
    }
  }

  await updateSheetCells({
    sheetName: TEAM_SHEET,
    spreadsheetId,
    idColumn: "id_equipe_nationale",
    idValue: id,
    updates: [
      { column: "id_saison", value: row.id_saison },
      { column: "nom_equipe_nationale", value: row.nom_equipe_nationale },
      { column: "statut", value: row.statut },
      { column: "observation", value: row.observation },
      { column: "id_competition", value: row.id_competition },
    ],
  })

  if (toAdd.length) {
    const existingLinks = await getSheetRows({
      sheetName: TEAM_FEDERATION_SHEET,
      spreadsheetId,
      bypassCache: true,
    })
    const newRows = buildFederationLinkRows(
      id,
      toAdd,
      existingLinks.map((link) => clean(link.id_rattachement_equipe)),
    )
    await appendSheetRows({
      sheetName: TEAM_FEDERATION_SHEET,
      spreadsheetId,
      rows: newRows,
    })
  }

  for (const link of toRemove) {
    if (!link.id_rattachement_equipe) continue
    await deleteSheetRow({
      sheetName: TEAM_FEDERATION_SHEET,
      idColumn: "id_rattachement_equipe",
      idValue: link.id_rattachement_equipe,
      spreadsheetId,
    })
  }

  const refreshed = await getNationalTeam(id, { fresh: true })
  if (refreshed) return refreshed

  const fallbackLinks: DelegationFederation[] = row.federation_ids.map((fedId, index) => {
    const fed = federationMap.get(fedId)
    return {
      id_rattachement_equipe: currentLinks.find((l) => l.id_federation === fedId)?.id_rattachement_equipe || `RFE${index}`,
      id_equipe_nationale: id,
      id_federation: fedId,
      observation: "",
      federation_label: fed?.sigle || fed?.nom || fedId,
      federation_name: fed?.nom || fed?.sigle || fedId,
    }
  })
  return {
    ...current,
    id_saison: row.id_saison,
    id_competition: row.id_competition,
    nom_equipe_nationale: row.nom_equipe_nationale,
    statut: row.statut,
    observation: row.observation,
    observations: row.observation,
    federation_ids: row.federation_ids,
    federations: fallbackLinks,
    competition_label: competition.label,
    competition_edition: competition.edition || "",
    season_label: seasonLabel,
  }
}

export async function getMemberActorLabels(
  members: Pick<NationalTeamMember, "id_type_acteur" | "id_acteur_coc">[],
  options: { requestedOnly?: boolean } = {},
) {
  return getActorLabelsByPairs(members.map((member) => ({ type: member.id_type_acteur, id: member.id_acteur_coc })), options)
}

export async function createStaffAssignment(
  teamId: string,
  input: Record<string, unknown>,
): Promise<NationalTeamMember> {
  await assertHeaders(STAFF_ASSIGNMENT_SHEET, STAFF_ASSIGNMENT_HEADERS)
  const team = await getNationalTeam(teamId, { fresh: true })
  if (!team) throw new Error("Délégation introuvable.")
  const row = validateStaffAssignmentInput(input, { requireTeamSelection: true, requireCampaign: true })
  const [refs, teamSelections, campaigns, existingRows] = await Promise.all([
    getNationalTeamReferences(),
    getTeamSelections(teamId, { fresh: true }),
    getNationalTeamCampaigns(teamId, { fresh: true }),
    getSheetRows({
      sheetName: STAFF_ASSIGNMENT_SHEET,
      spreadsheetId: getNationalTeamsSpreadsheetId(),
      bypassCache: true,
    }),
  ])

  if (!refs.roles.some((role) => role.id === row.id_role_staff)) {
    throw new Error("Rôle d’encadrement invalide.")
  }
  if (!campaigns.some((item) => item.id_campagne === row.id_campagne)) {
    throw new Error("La campagne choisie n’appartient pas à cette délégation.")
  }

  const teamSelection = teamSelections.find((item) => item.id_selection_equipe === row.id_selection_equipe)
  if (!teamSelection) {
    throw new Error("La sélection initiale est introuvable ou appartient à une autre délégation.")
  }
  if (isAthleteActorType(teamSelection.id_type_acteur)) {
    throw new Error("Un athlète doit être affecté via SELECTIONS_ATHLETES et non via AFFECTATIONS_STAFF.")
  }
  const actorFamily = normalizeActorFamily(teamSelection.id_type_acteur)
  if (!actorFamily) {
    throw new Error("Type d’acteur de la sélection initiale invalide.")
  }
  if (row.id_acteur_coc && row.id_acteur_coc !== teamSelection.id_acteur) {
    throw new Error("L’acteur ne correspond pas à la sélection initiale référencée.")
  }

  const actorId = teamSelection.id_acteur
  const duplicate = existingRows.some((item) => {
    const itemCampaign = clean(item.id_campagne)
    if (itemCampaign !== row.id_campagne) return false
    const itemSelection = clean(item.id_selection_equipe)
    if (itemSelection && itemSelection === teamSelection.id_selection_equipe) return true
    return (
      clean(item.id_equipe_nationale) === teamId &&
      clean(item.id_acteur_coc) === actorId &&
      normalizeActorFamily(item.id_type_acteur) === actorFamily
    )
  })
  if (duplicate) {
    throw new Error("Ce membre d’encadrement est déjà affecté à cette campagne.")
  }

  const today = new Date().toISOString().slice(0, 10)
  const rawId = nextId(existingRows.map((item) => item.id_affectation_staff), "AFF", 4)
  const physical = {
    id_affectation_staff: rawId,
    id_campagne: row.id_campagne,
    id_acteur_coc: actorId,
    id_type_acteur: actorFamily,
    id_role_staff: row.id_role_staff,
    date_debut: row.date_debut,
    date_fin: row.date_fin,
    observation: row.observation,
    id_equipe_nationale: teamId,
    id_selection_equipe: teamSelection.id_selection_equipe,
  }
  await appendSheetRow({
    sheetName: STAFF_ASSIGNMENT_SHEET,
    spreadsheetId: getNationalTeamsSpreadsheetId(),
    row: physical,
  })
  return {
    id_membre_equipe_nationale: `STAFF:${rawId}`,
    id_equipe_nationale: teamId,
    id_acteur_coc: actorId,
    id_type_acteur: actorFamily,
    role_equipe: row.id_role_staff,
    date_debut: row.date_debut,
    date_fin: row.date_fin,
    statut: row.date_fin && row.date_fin < today ? "INACTIF" : "ACTIF",
    observations: row.observation,
    id_campagne: row.id_campagne,
    id_selection_equipe: teamSelection.id_selection_equipe,
    id_federation: teamSelection.id_federation,
    source: "STAFF",
  }
}

export async function updateStaffAssignment(
  teamId: string,
  id: string,
  input: Record<string, unknown>,
): Promise<NationalTeamMember> {
  await assertHeaders(STAFF_ASSIGNMENT_SHEET, STAFF_ASSIGNMENT_HEADERS)
  const rawId = id.startsWith("STAFF:") ? id.slice("STAFF:".length) : id
  const [assignments, refs, campaigns] = await Promise.all([
    getStaffAssignments(teamId, { fresh: true }),
    getNationalTeamReferences(),
    getNationalTeamCampaigns(teamId, { fresh: true }),
  ])
  const current = assignments.find((item) => item.id_affectation_staff === rawId)
  if (!current) throw new Error("Affectation d’encadrement introuvable.")

  const selectionId = clean(input.id_selection_equipe) || current.id_selection_equipe
  const row = validateStaffAssignmentInput(
    {
      ...input,
      id_selection_equipe: selectionId,
      id_acteur_coc: current.id_acteur_coc,
      id_type_acteur: current.id_type_acteur,
    },
    { requireTeamSelection: Boolean(selectionId), requireCampaign: true },
  )
  if (!refs.roles.some((role) => role.id === row.id_role_staff)) {
    throw new Error("Rôle d’encadrement invalide.")
  }
  if (!campaigns.some((item) => item.id_campagne === row.id_campagne)) {
    throw new Error("La campagne choisie n’appartient pas à cette délégation.")
  }

  const duplicate = assignments.some(
    (item) =>
      item.id_affectation_staff !== rawId &&
      item.id_campagne === row.id_campagne &&
      ((selectionId && item.id_selection_equipe === selectionId) ||
        (item.id_acteur_coc === current.id_acteur_coc &&
          normalizeActorFamily(item.id_type_acteur) === normalizeActorFamily(current.id_type_acteur))),
  )
  if (duplicate) {
    throw new Error("Ce membre d’encadrement est déjà affecté à cette campagne.")
  }

  await updateSheetCells({
    sheetName: STAFF_ASSIGNMENT_SHEET,
    spreadsheetId: getNationalTeamsSpreadsheetId(),
    idColumn: "id_affectation_staff",
    idValue: rawId,
    updates: [
      { column: "id_campagne", value: row.id_campagne },
      { column: "id_role_staff", value: row.id_role_staff },
      { column: "date_debut", value: row.date_debut },
      { column: "date_fin", value: row.date_fin },
      { column: "observation", value: row.observation },
      { column: "id_equipe_nationale", value: teamId },
      { column: "id_selection_equipe", value: selectionId },
    ],
  })
  const today = new Date().toISOString().slice(0, 10)
  return {
    id_membre_equipe_nationale: `STAFF:${rawId}`,
    id_equipe_nationale: teamId,
    id_acteur_coc: current.id_acteur_coc,
    id_type_acteur: normalizeActorFamily(current.id_type_acteur) || current.id_type_acteur,
    role_equipe: row.id_role_staff,
    date_debut: row.date_debut,
    date_fin: row.date_fin,
    statut: row.date_fin && row.date_fin < today ? "INACTIF" : "ACTIF",
    observations: row.observation,
    id_campagne: row.id_campagne,
    id_selection_equipe: selectionId,
    source: "STAFF",
  }
}

export async function createNationalTeamMember(teamId: string, input: Record<string, unknown>) {
  const validated = validateMemberInput(input)
  return createStaffAssignment(teamId, {
    id_campagne: validated.id_campagne,
    id_selection_equipe: validated.id_selection_equipe,
    id_acteur_coc: validated.id_acteur_coc,
    id_type_acteur: validated.id_type_acteur,
    id_role_staff: validated.role_equipe,
    date_debut: validated.date_debut,
    date_fin: validated.date_fin,
    observation: validated.observations,
  })
}

export async function updateNationalTeamMember(teamId: string, id: string, input: Record<string, unknown>) {
  return updateStaffAssignment(teamId, id, {
    id_campagne: input.id_campagne,
    id_selection_equipe: input.id_selection_equipe,
    id_role_staff: input.id_role_staff ?? input.role_equipe ?? input.role_selection,
    date_debut: input.date_debut,
    date_fin: input.date_fin,
    observation: input.observation ?? input.observations,
  })
}
