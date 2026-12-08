import { NextResponse } from "next/server"
import { canAccess } from "@/lib/auth"
import {
  getNationalTeam,
  getNationalTeamCampaigns,
  getNationalTeamMembers,
  getTeamSelections,
} from "@/lib/equipes-nationales/data"

export const runtime = "nodejs"

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await canAccess("AUT-SPT", "READ"))) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 })
  }
  try {
    const { id } = await params
    const row = await getNationalTeam(id)
    if (!row) return NextResponse.json({ error: "Délégation introuvable." }, { status: 404 })
    const [members, teamSelections, campaigns] = await Promise.all([
      getNationalTeamMembers(id),
      getTeamSelections(id),
      getNationalTeamCampaigns(id),
    ])
    return NextResponse.json({ row, members, teamSelections, campaigns })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Impossible de charger la délégation." }, { status: 500 })
  }
}
