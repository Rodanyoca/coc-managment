"use client"

import { useCanWrite } from "@/components/dashboard/access-context"
import Link from "next/link"
import { useEffect, type ReactNode } from "react"
import { ArrowLeft, ExternalLink, FileText, Pencil, Upload, type LucideIcon } from "lucide-react"
import { Header } from "@/components/dashboard/header"
import { MediaUploadDialog } from "@/components/dashboard/media-upload-dialog"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { getAthleteAge as getActorAge } from "@/lib/athletes/presentation"
import { formatActorDate, resolveActorAnchor, shownValue } from "@/lib/acteurs/detail-presentation"

export function ActorSexAge({ sex, date }: { sex: string; date: string }) {
  const normalized = sex.trim().toLocaleLowerCase("fr")
  const label = ["m", "h", "homme", "masculin"].includes(normalized) ? "M"
    : ["f", "femme", "féminin", "feminin"].includes(normalized) ? "F" : sex || "—"
  const age = getActorAge(date)
  return <div className="flex flex-col items-center leading-tight"><span className="text-sm font-semibold">{label}</span><span className="text-xs text-muted-foreground tabular-nums" title={date || undefined}>{age === null ? "—" : `${age} ans`}</span></div>
}

export type ActorFieldItem = {
  label: string
  value: ReactNode
  mono?: boolean
  multiline?: boolean
  fullWidth?: boolean
}

export function ActorFieldSection({
  id,
  title,
  icon: Icon,
  fields,
  borderTop = false,
}: {
  id?: string
  title: string
  icon: LucideIcon
  fields: ActorFieldItem[]
  borderTop?: boolean
}) {
  const headingId = id ? `${id}-title` : undefined
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={`min-w-0 space-y-2.5 ${borderTop ? "border-t border-border/50 pt-5" : ""}`}
    >
      <h2 id={headingId} className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span>{title}</span>
      </h2>
      <dl className="grid gap-x-6 gap-y-0.5 sm:grid-cols-2 xl:grid-cols-3">
        {fields.map((field) => {
          const rendered = typeof field.value === "string"
            ? shownValue(field.value)
            : field.value ?? "Non renseigné"
          return (
            <div
              key={field.label}
              className={`grid min-w-0 grid-cols-1 gap-1 border-b border-border/40 py-1.5 text-sm sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:items-baseline sm:gap-2 ${field.fullWidth ? "sm:col-span-2 xl:col-span-3" : ""}`}
            >
              <dt className="text-xs text-muted-foreground sm:text-sm">{field.label}</dt>
              <dd
                className={`min-w-0 font-medium text-foreground ${field.mono ? "break-all font-mono" : "break-words"} ${field.multiline ? "whitespace-pre-line" : ""}`}
              >
                {rendered}
              </dd>
            </div>
          )
        })}
      </dl>
    </section>
  )
}

export function ActorInfoCard({
  id,
  title,
  icon,
  fields,
}: {
  id?: string
  title: string
  icon: LucideIcon
  fields: ActorFieldItem[]
}) {
  return <ActorFieldSection id={id} title={title} icon={icon} fields={fields} />
}

export function ActorPassportCard({
  actorType,
  actorId,
  number,
  issued,
  expires,
  url,
  identityFields,
  onUploaded,
  canManageMedia = true,
}: {
  actorType: "athletes" | "officiels" | "entraineurs" | "medecins" | "arbitres" | "autres"
  actorId: string
  number: string
  issued: string
  expires: string
  url: string | null
  identityFields: { label: string; value: string }[]
  onUploaded?: (url: string) => void
  canManageMedia?: boolean
}) {
  const canWrite = useCanWrite("AUT-SPT")
  const passportFields: Array<[string, string, boolean]> = [
    ["N° de passeport", shownValue(number), true],
    ["Délivré le", formatActorDate(issued), false],
    ["Expire le", formatActorDate(expires), false],
  ]

  return (
    <div className="min-w-0 space-y-3">
      <dl className="grid gap-x-6 gap-y-0.5 sm:grid-cols-2 xl:grid-cols-3">
        {passportFields.map(([label, value, mono]) => (
          <div
            key={label}
            className="grid min-w-0 grid-cols-1 gap-1 border-b border-border/40 py-1.5 text-sm sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:items-baseline sm:gap-2"
          >
            <dt className="text-xs text-muted-foreground sm:text-sm">{label}</dt>
            <dd className={`min-w-0 font-medium text-foreground ${mono ? "break-all font-mono" : "break-words"}`}>
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/60 bg-card/50 p-3.5">
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">Copie PDF du passeport</p>
          <p className="text-xs text-muted-foreground">{url ? "PDF attaché" : "Aucun fichier attaché"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {url && (
            <Button asChild variant="outline" size="sm">
              <a href={url} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" aria-hidden="true" />
                Ouvrir le PDF
              </a>
            </Button>
          )}
          {canWrite && canManageMedia && (
            <MediaUploadDialog
              mediaType="passeport"
              title="Passeport / Pièce d’identité"
              actorType={actorType}
              actorId={actorId}
              identityFields={identityFields}
              trigger={
                <Button variant="outline" size="sm">
                  <Upload className="mr-2 h-4 w-4" aria-hidden="true" />
                  {url ? "Remplacer" : "Ajouter"}
                </Button>
              }
              onSuccess={({ url: uploadedUrl }) => onUploaded?.(uploadedUrl)}
            />
          )}
        </div>
      </div>
    </div>
  )
}

export type ActorSummaryItem = {
  label: string
  value: string
  mono?: boolean
}

export type ActorAdditionalSection = {
  id: string
  label: string
  icon?: LucideIcon
  description?: string
  content: ReactNode
}

export function ActorRecordLayout({
  backHref,
  backLabel,
  title,
  categoryLabel,
  subtitle,
  birthDate = "",
  avatarUrl,
  avatarInitials,
  status,
  summaryItems = [],
  onEdit,
  actions,
  generalContent,
  documents,
  additionalSections,
  observations,
}: {
  backHref: string
  backLabel: string
  title: string
  categoryLabel?: string
  subtitle?: string
  birthDate?: string
  avatarUrl: string | null
  avatarInitials: string
  status?: "actif" | "inactif"
  summaryItems?: ActorSummaryItem[]
  onEdit?: () => void
  actions?: ReactNode
  generalContent: ReactNode
  documents?: ReactNode
  additionalSections: ActorAdditionalSection[]
  observations?: ReactNode
}) {
  const canWrite = useCanWrite("AUT-SPT")
  const age = getActorAge(birthDate)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const targetId = resolveActorAnchor(params.get("tab") || params.get("section") || window.location.hash)
    if (!targetId) return
    const element = document.getElementById(targetId)
    if (element && typeof element.scrollIntoView === "function") {
      element.scrollIntoView({ behavior: "smooth", block: "start" })
    }
  }, [])

  return (
    <div className="min-h-screen min-w-0">
      <Header title={title || "Fiche acteur"} subtitle={categoryLabel || subtitle} />
      <main className="min-w-0 space-y-5 p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button asChild variant="outline">
            <Link href={backHref}>
              <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
              {backLabel}
            </Link>
          </Button>
          {canWrite && (
            actions ?? (
              onEdit ? (
                <Button onClick={onEdit}>
                  <Pencil className="mr-2 h-4 w-4" aria-hidden="true" />
                  Modifier
                </Button>
              ) : null
            )
          )}
        </div>

        <Card className="border-border/70" data-testid="actor-summary">
          <CardContent className="p-4">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <Avatar className="size-14 shrink-0">
                  <AvatarImage src={avatarUrl || undefined} alt={title} />
                  <AvatarFallback className="text-base font-semibold">{avatarInitials}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="break-words text-xl font-bold tracking-tight text-foreground">
                      {title || "Non renseigné"}
                    </h2>
                    {categoryLabel && (
                      <Badge variant="secondary" className="text-xs font-medium">
                        {categoryLabel}
                      </Badge>
                    )}
                    {status && (
                      <Badge
                        variant="outline"
                        className={status === "actif" ? "bg-coc-green/10 text-coc-green" : "bg-muted text-muted-foreground"}
                      >
                        {status === "actif" ? "Actif" : "Inactif"}
                      </Badge>
                    )}
                  </div>
                  <p className="break-words text-sm text-muted-foreground">{age === null ? "Âge non renseigné" : `${age} ${age === 1 ? "an" : "ans"}`}</p>
                </div>
              </div>
              {summaryItems.length > 0 && (
                <dl className={`grid gap-x-4 gap-y-2 border-t border-border/50 pt-3 ${summaryItems.length >= 4 ? "sm:grid-cols-2 xl:grid-cols-4 lg:min-w-[56%]" : "sm:grid-cols-3 lg:min-w-[46%]"} lg:border-t-0 lg:border-l lg:pl-5 lg:pt-0`}>
                  {summaryItems.map((item) => (
                    <div key={item.label} className="min-w-0">
                      <dt className="text-xs text-muted-foreground">{item.label}</dt>
                      <dd
                        className={`mt-0.5 text-sm font-medium text-foreground ${item.mono ? "break-all font-mono" : "break-words"}`}
                      >
                        {shownValue(item.value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="min-w-0 space-y-6">
          {generalContent}

          {documents && (
            <section
              id="documents"
              aria-labelledby="documents-title"
              className="min-w-0 space-y-3 border-t border-border/50 pt-5"
            >
              <h2 id="documents-title" className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span>Documents et passeport</span>
              </h2>
              {documents}
            </section>
          )}

          {additionalSections.map((section) => {
            const SectionIcon = section.icon
            return (
              <section
                key={section.id}
                id={section.id}
                aria-labelledby={`${section.id}-title`}
                className="min-w-0 space-y-3 border-t border-border/50 pt-5"
              >
                <div className="space-y-0.5">
                  <h2 id={`${section.id}-title`} className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    {SectionIcon && <SectionIcon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
                    <span>{section.label}</span>
                  </h2>
                  {section.description && <p className="text-xs text-muted-foreground">{section.description}</p>}
                </div>
                {section.content}
              </section>
            )
          })}

          {observations}
        </div>
      </main>
    </div>
  )
}
