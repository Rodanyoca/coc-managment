import { revalidatePath, revalidateTag } from "next/cache"
import { NextResponse } from "next/server"
import { canAccess } from "@/lib/auth"
import {
  createCampaignSelection,
  getCampaignSelections,
  getSelectionReferences,
  updateCampaignSelection,
} from "@/lib/equipes-nationales/data"
import { runSportMutation } from "@/lib/competitions/mutation"

export const runtime = "nodejs"

type Context = { params: Promise<{ id: string }> }

export async function GET(_: Request, context: Context) {
  if (!(await canAccess("AUT-SPT","READ"))) return NextResponse.json({ error: "Accès refusé." }, { status: 403 })
  const { id } = await context.params
  try {
    return NextResponse.json({
      rows: await getCampaignSelections(id),
      references: await getSelectionReferences({ includeActors: false }),
    })
  } catch (error) {
    console.error("Chargement mobilisations campagne", error)
    return NextResponse.json({ error: "Impossible de charger les mobilisations d’athlètes." }, { status: 500 })
  }
}

async function write(request: Request, context: Context, update: boolean) {
  const { id: teamId } = await context.params
  return runSportMutation(
    request,
    {
      action: update ? "MODIFICATION_SELECTION" : "CREATION_SELECTION",
      typeObjet: "SELECTION_ATHLETE",
    },
    async (body) => {
      const row = update
        ? await updateCampaignSelection(teamId, String(body.id || ""), (body.row as Record<string, unknown>) || {})
        : await createCampaignSelection(teamId, (body.row as Record<string, unknown>) || {})
      revalidatePath(`/dashboard/equipes-nationales/${teamId}`)
      revalidateTag("national-teams-dashboard", "max")
      revalidateTag("competitions-dashboard", "max")
      return { row, objectId: row.id_selection }
    },
  )
}

export async function POST(request: Request, context: Context) {
  return write(request, context, false)
}

export async function PUT(request: Request, context: Context) {
  return write(request, context, true)
}
