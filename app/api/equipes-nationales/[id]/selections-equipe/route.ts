import { revalidatePath, revalidateTag } from "next/cache"
import { NextResponse } from "next/server"
import { canAccess } from "@/lib/auth"
import {
  createTeamSelection,
  getTeamSelections,
  updateTeamSelection,
} from "@/lib/equipes-nationales/data"
import { runSportMutation } from "@/lib/competitions/mutation"

export const runtime = "nodejs"

type Context = { params: Promise<{ id: string }> }

export async function GET(_: Request, context: Context) {
  if (!(await canAccess("AUT-SPT", "READ"))) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 })
  }
  const { id } = await context.params
  try {
    return NextResponse.json({ rows: await getTeamSelections(id, { fresh: true }) })
  } catch (error) {
    console.error("Chargement sélections d’équipe nationale", error)
    return NextResponse.json({ error: "Impossible de charger les sélections de l’équipe nationale." }, { status: 500 })
  }
}

async function write(request: Request, context: Context, update: boolean) {
  const { id: teamId } = await context.params
  return runSportMutation(
    request,
    {
      action: update ? "MODIFICATION_SELECTION_EQUIPE" : "CREATION_SELECTION_EQUIPE",
      typeObjet: "SELECTION_EQUIPE_NATIONALE",
    },
    async (body) => {
      const row = update
        ? await updateTeamSelection(teamId, String(body.id || ""), (body.row as Record<string, unknown>) || {})
        : await createTeamSelection(teamId, (body.row as Record<string, unknown>) || {})
      revalidatePath(`/dashboard/equipes-nationales/${teamId}`)
      revalidatePath("/dashboard/equipes-nationales")
      revalidatePath("/dashboard")
      revalidateTag("national-teams-dashboard", "max")
      return { row, objectId: row.id_selection_equipe }
    },
  )
}

export async function POST(request: Request, context: Context) {
  return write(request, context, false)
}

export async function PUT(request: Request, context: Context) {
  return write(request, context, true)
}

export async function PATCH(request: Request, context: Context) {
  return write(request, context, true)
}
