"use client"

import type { ReactNode } from "react"
import { Building2, Contact, Fingerprint, Info, User } from "lucide-react"
import { ActorFieldSection, ActorPassportCard, ActorRecordLayout, type ActorFieldItem } from "@/components/dashboard/actor-record-layout"
import { formatActorDate, formatActorSex, shownValue } from "@/lib/acteurs/detail-presentation"
import { getAthleteAge } from "@/lib/athletes/presentation"
import type { OtherActor } from "@/lib/acteurs/autres-model"

export function OtherActorDetailClient({
  actor,
  sex,
  subtitle,
  entityLabel,
  federationLabel,
  entityCategory,
  initials,
  identifierFields,
  actions,
  linkedEntity,
}: {
  actor: OtherActor
  sex: string
  subtitle: string
  entityLabel: string
  federationLabel: string
  entityCategory: string
  initials: string
  identifierFields: ActorFieldItem[]
  actions: ReactNode
  linkedEntity: ReactNode
}) {
  const age = getAthleteAge(actor.date_de_naissance)
  return (
    <ActorRecordLayout
      backHref="/dashboard/acteurs/autres"
      backLabel="Retour aux autres acteurs"
      categoryLabel="Autre acteur"
      title={actor.nom_complet || "Non renseigné"}
      subtitle={subtitle}
      birthDate={actor.date_de_naissance}
      avatarInitials={initials}
      avatarUrl={actor.avatar_drive_url || null}
      actions={actions}
      status={actor.statut ? (actor.statut.toUpperCase() === "ACTIF" ? "actif" : "inactif") : undefined}
      summaryItems={[
        { label: "Fonction / qualité", value: actor.type_autre_acteur },
        { label: "Entité", value: entityLabel },
        { label: "Fédération", value: federationLabel },
      ]}
      generalContent={
        <div className="min-w-0 space-y-6">
          <ActorFieldSection
            id="identite"
            title="Identité"
            icon={User}
            fields={[
              { label: "Nom complet", value: actor.nom_complet },
              { label: "Sexe", value: formatActorSex(sex) },
              { label: "Date de naissance", value: formatActorDate(actor.date_de_naissance) },
              { label: "Âge", value: age === null ? "Non renseigné" : `${age} ans` },
              { label: "Lieu de naissance", value: actor.lieu_de_naissance },
              { label: "Nationalité", value: actor.nationalite },
            ]}
          />
          <ActorFieldSection
            id="coordonnees"
            title="Coordonnées"
            icon={Contact}
            borderTop
            fields={[
              { label: "Téléphone", value: actor.telephone },
              { label: "Adresse électronique", value: actor.email },
              { label: "Adresse", value: actor.adresse, fullWidth: true },
            ]}
          />
          <ActorFieldSection
            id="identifiants"
            title="Identifiants"
            icon={Fingerprint}
            borderTop
            fields={identifierFields}
          />
          <ActorFieldSection
            id="rattachement"
            title="Rattachement institutionnel"
            icon={Building2}
            borderTop
            fields={[
              { label: "Fonction ou qualité", value: actor.type_autre_acteur },
              { label: "Entité de rattachement", value: entityLabel },
              { label: "Fédération concernée", value: federationLabel },
              { label: "Catégorie d’entité", value: entityCategory },
            ]}
          />
          {linkedEntity}
        </div>
      }
      documents={
        <ActorPassportCard
          actorType="autres"
          actorId={actor.id_autre_acteur_coc}
          number={actor.numero_passeport}
          issued={actor.date_de_delivrance_passeport}
          expires={actor.date_expiration_passeport}
          url={actor.passeport_drive_url || null}
          identityFields={[]}
          canManageMedia={false}
        />
      }
      additionalSections={[]}
      observations={
        <ActorFieldSection
          id="observations"
          title="Informations complémentaires"
          icon={Info}
          borderTop
          fields={[{ label: "Observations", value: shownValue(actor.observations, "Non renseignée"), multiline: true, fullWidth: true }]}
        />
      }
    />
  )
}
