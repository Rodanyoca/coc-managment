import { NextResponse } from "next/server"
import { canAccess, getSession } from "@/lib/auth"
import { createFederationOrganism, getFederationOrganisms } from "@/lib/federations/organisms"
import { OrganismValidationError } from "@/lib/federations/organisms-model"

const canCreate = (session: Awaited<ReturnType<typeof getSession>>) => Boolean(session?.estSuperAdmin && session.typeUser !== "VIEWER" && !session.doitChangerMotDePasse)
export async function GET() {
  if (!(await canAccess("AUT-SPT", "READ"))) return NextResponse.json({ error: "Accès refusé." }, { status: 403 })
  try {
    const [organisms, session] = await Promise.all([getFederationOrganisms(), getSession()])
    return NextResponse.json({ organisms, canCreate: canCreate(session) }, { headers: { "Cache-Control": "no-store" } })
  } catch { return NextResponse.json({ error: "Référentiel des organismes indisponible. Réessayez dans quelques instants." }, { status: 503 }) }
}
export async function POST(request: Request) {
  if (!canCreate(await getSession())) return NextResponse.json({ error: "La création d’un organisme est réservée aux super-administrateurs." }, { status: 403 })
  try {
    const input: unknown = await request.json().catch(() => { throw new OrganismValidationError("Requête invalide.") })
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new OrganismValidationError("Requête invalide.")
    const organism = await createFederationOrganism(input as Record<string, unknown>)
    return NextResponse.json({ ok: true, organism }, { status: 201 })
  } catch (error) {
    if (error instanceof OrganismValidationError) return NextResponse.json({ error: error.message, existing: error.existing }, { status: error.existing ? 409 : 400 })
    return NextResponse.json({ error: "La création n’a pas pu être confirmée. Vos saisies sont conservées. Recherchez l’organisme avant de réessayer." }, { status: 503 })
  }
}
