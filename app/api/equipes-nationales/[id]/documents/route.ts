import { NextResponse } from "next/server"
import { canAccess } from "@/lib/auth"
import { getDocumentsForEntity } from "@/lib/documents/data"

export const runtime = "nodejs"

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await canAccess("AUT-ADM", "READ"))) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 })
  }
  const { id } = await params
  try {
    const rows = await getDocumentsForEntity("EQUIPE_NATIONALE", id)
    return NextResponse.json({ rows })
  } catch (error) {
    console.error("Chargement documents équipe nationale", error)
    return NextResponse.json({ error: "Impossible de charger les documents liés." }, { status: 500 })
  }
}
