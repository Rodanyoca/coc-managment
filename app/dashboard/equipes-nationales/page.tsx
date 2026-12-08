import type React from "react"
import { canAccess } from "@/lib/auth"
import {
  getNationalTeamReferences,
  getNationalTeams,
  getTeamSummaryCounts,
} from "@/lib/equipes-nationales/data"
import type { NationalTeamReferences } from "@/lib/equipes-nationales/types"
import Client from "./teams-client"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const revalidate = 0
export const fetchCache = "force-no-store"

const emptyReferences: NationalTeamReferences = {
  competitions: [],
  federations: [],
  sports: [],
  disciplines: [],
  ageCategories: [],
  seasons: [],
  sexes: [],
  actorTypes: [],
  selectionStatuses: [],
  campaignStatuses: [],
  roles: [],
  ageCategoriesAvailable: false,
  rolesReferentialAvailable: false,
}

const emptySummary = {
  byTeam: {},
  totalSelectedMembers: 0,
  totalCampaigns: 0,
  totalStaff: 0,
}

export default async function Page({ searchParams }: { searchParams: Promise<{ nouveau?: string }> }) {
  const { nouveau } = await searchParams
  const canEdit = await canAccess("AUT-SPT", "WRITE")
  let props: React.ComponentProps<typeof Client>
  try {
    const [teams, summary, references] = await Promise.all([
      getNationalTeams({ fresh: true }),
      getTeamSummaryCounts({ fresh: true }),
      getNationalTeamReferences({ fresh: true }),
    ])
    props = {
      teams,
      summary,
      references,
      canEdit,
      initialCreate: nouveau === "1" && canEdit,
    }
  } catch (error) {
    console.error(error)
    props = {
      teams: [],
      summary: emptySummary,
      references: emptyReferences,
      canEdit: false,
      initialCreate: false,
      loadError: "Impossible de charger les délégations nationales.",
    }
  }
  return <Client {...props} />
}
