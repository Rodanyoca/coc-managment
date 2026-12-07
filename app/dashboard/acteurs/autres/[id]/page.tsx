import { notFound, redirect } from "next/navigation"
import { Building2 } from "lucide-react"
import { canAccess } from "@/lib/auth"
import { loadOtherActor } from "@/lib/acteurs/autres-data"
import { actorInitials, shownValue } from "@/lib/acteurs/detail-presentation"
import { OtherActorDetailClient } from "./other-actor-detail-client"
import type { OtherActorFormValue } from "@/components/dashboard/other-actor-form"
import { OtherActorEditor } from "../other-actor-editor"

export const dynamic = "force-dynamic"

export default async function OtherActorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await canAccess("AUT-SPT", "READ"))) redirect("/dashboard")
  const { id } = await params
  const { actor, references } = await loadOtherActor(decodeURIComponent(id))
  if (!actor) notFound()
  const entity = references.entities.find((item) => item.id === actor.id_entite)
  const federation = references.federations.find((item) => item.entityId === actor.id_entite)
  const sex = references.sexes.find((item) => item.id === actor.id_sexe)?.label || actor.id_sexe
  const linkedInternationalEntity = Boolean(entity?.category && /(CONTINENTALE|INTERNATIONALE)/i.test(entity.category))
  const canWrite = await canAccess("AUT-SPT", "WRITE")
  const editValue: OtherActorFormValue = {
    id_entite: actor.id_entite, id_autre_acteur_entite: actor.id_autre_acteur_entite, id_international: actor.id_international,
    nom_complet: actor.nom_complet, id_sexe: actor.id_sexe, date_de_naissance: actor.date_de_naissance,
    lieu_de_naissance: actor.lieu_de_naissance, nationalite: actor.nationalite, type_autre_acteur: actor.type_autre_acteur,
    telephone: actor.telephone, email: actor.email, adresse: actor.adresse, numero_passeport: actor.numero_passeport,
    date_de_delivrance_passeport: actor.date_de_delivrance_passeport, date_expiration_passeport: actor.date_expiration_passeport,
    statut: actor.statut, observations: actor.observations,
  }

  return (
    <OtherActorDetailClient
      actor={actor}
      sex={sex}
      initials={actorInitials(actor.nom_complet, "AA")}
      subtitle={[actor.type_autre_acteur, entity?.acronym || entity?.name].filter(Boolean).join(" · ") || "Autre acteur"}
      entityLabel={entity?.acronym || entity?.name || ""}
      federationLabel={federation?.acronym || federation?.name || ""}
      entityCategory={entity?.category || ""}
      actions={canWrite ? <OtherActorEditor presentation="sheet" actorId={actor.id_autre_acteur_coc} initialValue={editValue} references={references} /> : null}
      identifierFields={[
        { label: "Identifiant technique", value: shownValue(actor.id_autre_acteur_coc), mono: true },
        { label: "Identifiant dans l’entité", value: shownValue(actor.id_autre_acteur_entite), mono: true },
        { label: "Identifiant international", value: shownValue(actor.id_international), mono: true },
      ]}
      linkedEntity={
        linkedInternationalEntity ? (
          <section id="entite-liee" aria-labelledby="entite-liee-title" className="min-w-0 space-y-2.5 border-t border-border/50 pt-5">
            <h2 id="entite-liee-title" className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>Entité liée</span>
            </h2>
            <dl className="grid gap-x-6 gap-y-0.5 sm:grid-cols-2 xl:grid-cols-3">
              <LinkedInfo label="Nom" value={entity?.name} />
              <LinkedInfo label="Sigle" value={entity?.acronym} />
              <LinkedInfo label="Catégorie" value={entity?.category} />
              <LinkedInfo label="Téléphone" value={entity?.phone} />
              <LinkedInfo label="E-mail" value={entity?.email} />
              <LinkedInfo label="Adresse" value={entity?.address} fullWidth />
              {entity?.website && (
                <div className="grid min-w-0 grid-cols-1 gap-1 border-b border-border/40 py-1.5 text-sm sm:col-span-2 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:items-baseline sm:gap-2 xl:col-span-3">
                  <dt className="text-xs text-muted-foreground sm:text-sm">Site web</dt>
                  <dd className="min-w-0 break-all font-medium">
                    <a className="text-primary underline underline-offset-4" href={entity.website} target="_blank" rel="noreferrer">
                      {entity.website}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </section>
        ) : null
      }
    />
  )
}

function LinkedInfo({ label, value, fullWidth = false }: { label: string; value?: string; fullWidth?: boolean }) {
  return (
    <div className={`grid min-w-0 grid-cols-1 gap-1 border-b border-border/40 py-1.5 text-sm sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:items-baseline sm:gap-2 ${fullWidth ? "sm:col-span-2 xl:col-span-3" : ""}`}>
      <dt className="text-xs text-muted-foreground sm:text-sm">{label}</dt>
      <dd className="min-w-0 break-words font-medium text-foreground">{shownValue(value)}</dd>
    </div>
  )
}
