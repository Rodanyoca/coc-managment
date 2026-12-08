import { NextResponse } from "next/server"
import { canAccess } from "@/lib/auth"
import { getActorOptions } from "@/lib/equipes-nationales/data"
import type { ActorType } from "@/lib/equipes-nationales/types"

export const runtime = "nodejs"

export async function GET(request: Request) {
  if (!(await canAccess("AUT-SPT", "READ"))) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 })
  }
  try {
    const searchParams = new URL(request.url).searchParams
    const type = (searchParams.get("type") || "") as ActorType
    const federationId = searchParams.get("federationId")?.trim() || ""
    const federationIdsParam = searchParams.get("federationIds")?.trim() || ""
    const federationIds = federationIdsParam
      ? federationIdsParam.split(",").map((item) => item.trim()).filter(Boolean)
      : []

    const rows = federationId
      ? await getActorOptions(type, { fresh: true, federationId })
      : federationIds.length
        ? await getActorOptions(type, { fresh: true, federationIds })
        : await getActorOptions(type, { fresh: true })
    return NextResponse.json({ rows })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Impossible de charger les acteurs." }, { status: 400 })
  }
}
