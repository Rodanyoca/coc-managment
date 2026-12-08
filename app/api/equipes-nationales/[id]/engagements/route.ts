import { NextResponse } from "next/server"
import { canAccess } from "@/lib/auth"
import {
  getCampaignEngagements,
  getCompetitionPrograms,
  getCompetitions,
  getEngagementReferences,
} from "@/lib/competitions/data"
import { getNationalTeam } from "@/lib/equipes-nationales/data"

export const runtime = "nodejs"

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await canAccess("AUT-SPT", "READ"))) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 })
  }
  const { id } = await params
  try {
    const [team, engagements, programs, competitions, references] = await Promise.all([
      getNationalTeam(id, { fresh: true }),
      getCampaignEngagements({ teamId: id, fresh: true }),
      getCompetitionPrograms(undefined, { bypassCache: true }),
      getCompetitions(),
      getEngagementReferences(),
    ])
    const competitionId = team?.id_competition || ""
    const compatiblePrograms = competitionId
      ? programs.filter((program) => program.id_competition === competitionId)
      : []
    return NextResponse.json({
      engagements,
      programs,
      compatiblePrograms,
      competitions,
      statuses: references.statuses,
      competitionId,
    })
  } catch (error) {
    console.error("Chargement engagements délégation", error)
    return NextResponse.json(
      { error: "Impossible de charger les engagements de la délégation." },
      { status: 500 },
    )
  }
}
