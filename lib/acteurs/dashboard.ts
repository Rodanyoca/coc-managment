import { getActeursSpreadsheetId } from "./config"
import { getSheetsRows } from "@/lib/google/sheets"
import { ACTOR_SHEETS } from "./sheets"

export const ACTORS_DASHBOARD_CACHE_TAG = "actors-dashboard"

export type ActorTypeStats = { key: string; label: string; total: number; hommes: number; femmes: number; actifs: number; inactifs: number }
export type ActorsDashboardStats = { totalActors: number; types: ActorTypeStats[] }

const definitions = [
  { sheet: ACTOR_SHEETS.ATHLETE, key: "athletes", label: "Athlètes", id: "id_athlete_coc" },
  { sheet: ACTOR_SHEETS.COACH, key: "coachs", label: "Coachs", id: "id_coach_coc" },
  { sheet: ACTOR_SHEETS.OFFICIEL, key: "officiels", label: "Officiels", id: "id_officiel_coc" },
  { sheet: ACTOR_SHEETS.MEDECIN, key: "medecins", label: "Médecins", id: "id_medecin_coc" },
  { sheet: ACTOR_SHEETS.ARBITRE, key: "arbitres", label: "Arbitres", id: "id_arbitre_coc" },
] as const

const normalized = (input: string) => input.trim().toLocaleLowerCase("fr")

async function aggregateActorsDashboardStats(): Promise<ActorsDashboardStats> {
  const rows = await getSheetsRows({ sheetNames: definitions.map((item) => item.sheet), spreadsheetId: getActeursSpreadsheetId() })
  const types = definitions.map((definition) => {
    const stats = { key: definition.key, label: definition.label, total: 0, hommes: 0, femmes: 0, actifs: 0, inactifs: 0 }
    for (const row of rows[definition.sheet]) {
      if (!String(row[definition.id] || "").trim()) continue
      stats.total++
      const sex = normalized(row.id_sexe || row.nom_sexe || "")
      const status = normalized(row.statut || "")
      if (["m", "h", "homme", "masculin"].includes(sex)) stats.hommes++
      if (["f", "femme", "féminin", "feminin"].includes(sex)) stats.femmes++
      if (status === "actif") stats.actifs++
      if (status === "inactif") stats.inactifs++
    }
    return stats
  })
  return { totalActors: types.reduce((sum, item) => sum + item.total, 0), types }
}

export const loadActorsDashboardStats = aggregateActorsDashboardStats
