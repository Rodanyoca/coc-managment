import "server-only"

import { getSheetsRows } from "@/lib/google/sheets"
import { getReferentialSpreadsheetId, getTerritorialSpreadsheetId } from "./config"
import { mapCercleRow, mapClubRow, mapEntenteRow, mapEquipeRow, mapHierarchieRow, mapLigueRow, mapTypeStructureRow } from "./mappers"
import { TERRITORIAL_RESOURCES } from "./schema"
import { buildFederationStructure } from "./structure-model"

export async function loadFederationStructure(federationId: string) {
  const [references, territory] = await Promise.all([
    getSheetsRows({ spreadsheetId: getReferentialSpreadsheetId(), sheetNames: ["TYPES_STRUCTURE"], cacheTtlMs: 5000 }),
    getSheetsRows({ spreadsheetId: getTerritorialSpreadsheetId(), sheetNames: Object.values(TERRITORIAL_RESOURCES).map(item => item.sheet), cacheTtlMs: 5000 }),
  ])
  // Sheets still transfers whole ranges; project only this federation afterwards.
  // Normalize the identifier exactly as the existing mappers do.
  const own = (name: string) => territory[name].filter(row => String(row.id_federation ?? "").trim() === federationId)
  const ownEntentes = own("ENTENTES")
  const ownClubs = own("CLUBS")
  // Preserve historical parent labels, including orphan/cross-federation links,
  // without enriching every unrelated row. Keep source order for duplicate IDs.
  const leagueIds = new Set(ownEntentes.map(row => String(row.id_structure_parent_coc ?? "").trim()))
  const agreementIds = new Set(ownClubs.map(row => String(row.id_structure_parent_coc ?? "").trim()))
  const typesStructure = references.TYPES_STRUCTURE.map(mapTypeStructureRow).filter(item => item.id_type_structure)
  const typeNames = new Map(typesStructure.map(item => [item.id_type_structure, item.nom_structure]))
  return buildFederationStructure({
    federations: [], provinces: [], villes: [], categoriesClub: [], typesStructure,
    ligues: territory.LIGUES.filter(row => String(row.id_federation ?? "").trim() === federationId || leagueIds.has(String(row.id_ligue_coc ?? "").trim())).map(mapLigueRow).filter(item => item.id_federation || item.nom_ligue),
    ententes: territory.ENTENTES.filter(row => String(row.id_federation ?? "").trim() === federationId || agreementIds.has(String(row.id_entente_coc ?? "").trim())).map(mapEntenteRow).filter(item => item.id_federation || item.nom_entente),
    cercles: own("CERCLES").map(mapCercleRow).filter(item => item.id_federation || item.nom_cercle),
    clubs: ownClubs.map(mapClubRow).filter(item => item.id_federation || item.nom_club),
    equipes: own("EQUIPES").map(mapEquipeRow).filter(item => item.id_federation || item.nom_equipe),
    hierarchie: own("HIERARCHIE").map(mapHierarchieRow).map(item => ({ ...item, nom_structure: typeNames.get(item.id_type_structure) || "" })).filter(item => item.id_federation || item.id_type_structure),
  }, federationId)
}
