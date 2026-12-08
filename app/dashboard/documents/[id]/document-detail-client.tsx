"use client"

import { apiFetch } from "@/lib/api/client"

import Link from "next/link"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, CheckCircle2, Download, Eye, FileText, Pencil, Upload } from "lucide-react"
import { toast } from "sonner"
import { DocumentForm } from "@/components/dashboard/document-form"
import { Header } from "@/components/dashboard/header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import type { DocumentEntityType, DocumentRecord, DocumentReferences } from "@/lib/documents/types"

const SERIES_META: Record<DocumentEntityType, { code: string; label: string }> = {
  ENTITE: { code: "01", label: "01 · Gouvernance & entités" },
  COMPETITION: { code: "02", label: "02 · Compétitions" },
  EQUIPE_NATIONALE: { code: "03", label: "03 · Équipes nationales" },
  FEDERATION: { code: "04", label: "04 · Fédérations" },
  ACTIVITE: { code: "05", label: "05 · Activités" },
  OFFICIEL: { code: "06", label: "06 · Officiels" },
}

const formatSize = (value: string) => {
  const bytes = Number(value)
  if (!Number.isFinite(bytes) || bytes <= 0) return "—"
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} Mo` : `${Math.ceil(bytes / 1024)} Ko`
}

export default function DocumentDetailClient({
  document,
  references,
  typeLabel,
  linkedLabel,
  canEdit,
}: {
  document: DocumentRecord
  references: DocumentReferences
  typeLabel: string
  linkedLabel: string
  canEdit: boolean
}) {
  const router = useRouter()
  const [editOpen, setEditOpen] = useState(false)
  const [previewDocumentId, setPreviewDocumentId] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)

  async function replaceFile() {
    if (!file) return
    setUploading(true)
    try {
      const body = new FormData()
      body.append("file", file)
      const response = await apiFetch(`/api/documents/${encodeURIComponent(document.id_document)}/file`, {
        method: "PUT",
        body,
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Le fichier n’a pas pu être remplacé.")
      toast.success(document.drive_document_id ? "Fichier remplacé." : "Fichier ajouté.")
      setFile(null)
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error))
    } finally {
      setUploading(false)
    }
  }

  const seriesMeta = document.type_entite_liee
    ? SERIES_META[document.type_entite_liee as DocumentEntityType]
    : undefined
  const seriesCode = seriesMeta?.code || "07"
  const seriesLabel = seriesMeta?.label || "07 · Non classé"
  const hasFile = Boolean(document.drive_document_id)
  const previewOpen = previewDocumentId === `${document.id_document}:${document.drive_document_id}`

  const identificationFields: [string, string][] = [
    ["Identifiant", document.id_document],
    ["Intitulé du document", document.nom_document],
    ["Type de document", typeLabel || "—"],
    ["Taille", formatSize(document.taille)],
    ["Support numérique", hasFile ? "Document PDF (Google Drive)" : "Aucun fichier joint"],
    ["Statut de la pièce", hasFile ? "Disponible" : "Non disponible"],
  ]

  return (
    <div className="min-h-screen min-w-0">
      <Header title="Documents" subtitle="Catégories, classement et notices documentaires" />
      <main className="min-w-0 space-y-5 p-4 sm:p-6">
        {/* Barre supérieure pleine largeur */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button asChild variant="ghost" className="-ml-2 text-muted-foreground hover:text-foreground">
            <Link href="/dashboard/documents">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Retour aux documents
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            {canEdit && <Button onClick={() => setEditOpen(true)} variant="outline"><Pencil className="mr-2 h-3.5 w-3.5" />Modifier la notice</Button>}
            {hasFile && (
              <Button asChild variant="outline">
                <a href={`/api/documents/${encodeURIComponent(document.id_document)}/download`}>
                  <Download className="mr-2 h-3.5 w-3.5" />
                  Télécharger la pièce
                </a>
              </Button>
            )}
          </div>
        </div>

        {/* Notice documentaire unifiée style ISAD (DA Panneau 2) */}
        <article className="overflow-hidden rounded-2xl border border-border/80 bg-[#0b233d] shadow-[0_14px_34px_rgba(3,14,28,0.32)]">
          {/* En-tête de la notice */}
          <div className="space-y-5 border-b border-border/70 p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-[#102d49]">
                <FileText className="h-6 w-6 text-foreground/90" aria-hidden="true" />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="font-mono text-xs text-muted-foreground">
                  {seriesCode} / {document.id_document}
                </p>
                <h2 className="break-words text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  {document.nom_document || "Document sans intitulé"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {typeLabel || "Document"} · {seriesLabel}
                </p>
              </div>
            </div>

            {/* 4 indicateurs synthétiques en ligne */}
            <div className="grid gap-4 border-t border-border/60 pt-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Identifiant</p>
                <p className="mt-1 font-mono text-sm font-semibold text-foreground">{document.id_document}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Volume</p>
                <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">
                  {formatSize(document.taille)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Pièce numérique</p>
                <div className="mt-1">
                  <Badge
                    variant="outline"
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      hasFile
                        ? "border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
                        : "border-rose-500/40 bg-rose-500/15 text-rose-300"
                    }`}
                  >
                    {hasFile ? "Disponible" : "Non disponible"}
                  </Badge>
                </div>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Catégorie</p>
                <p className="mt-1 text-sm font-semibold text-foreground">{seriesLabel}</p>
              </div>
            </div>
          </div>

          {/* 01. Zone d'identification */}
          <section className="space-y-3 border-b border-border/60 p-5 sm:px-6">
            <h3 className="text-sm font-semibold text-foreground">01. Zone d’identification</h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {identificationFields.map(([label, value]) => (
                <div key={label}>
                  <p className="text-[11px] text-muted-foreground">{label}</p>
                  <p className="mt-0.5 break-words text-sm font-medium text-foreground">{value}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 02. Zone du contexte et rattachement */}
          <section className="space-y-3 border-b border-border/60 p-5 sm:px-6">
            <h3 className="text-sm font-semibold text-foreground">02. Zone du contexte et du rattachement</h3>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <p className="text-[11px] text-muted-foreground">Catégorie de rattachement</p>
                <p className="mt-0.5 text-sm font-medium text-foreground">{seriesLabel}</p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Entité ou objet lié</p>
                <p className="mt-0.5 break-words text-sm font-medium text-foreground">
                  {document.type_entite_liee
                    ? `${document.type_entite_liee} · ${linkedLabel || document.id_entite_liee || "Aucun objet précisé"}`
                    : "Aucun rattachement"}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Identifiant lié</p>
                <p className="mt-0.5 font-mono text-sm font-medium text-foreground">
                  {document.id_entite_liee || "—"}
                </p>
              </div>
            </div>
          </section>

          {/* 03. Zone du contenu et des observations */}
          <section className="space-y-3 border-b border-border/60 p-5 sm:px-6">
            <h3 className="text-sm font-semibold text-foreground">03. Zone du contenu et de la structure</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-[11px] text-muted-foreground">Note / analyse sommaire du contenu</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-foreground/95">
                  {document.note || "Aucune note renseignée."}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Observations</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-foreground/95">
                  {document.observations || "Aucune observation."}
                </p>
              </div>
            </div>
          </section>

          {/* 04. Pièce numérique, prévisualisation et remplacement */}
          <section className="space-y-4 p-5 sm:px-6">
            <h3 className="text-sm font-semibold text-foreground">04. Pièce numérique et prévisualisation</h3>

            {hasFile ? (
              previewOpen ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                      Aperçu PDF · {formatSize(document.taille)}
                    </span>
                    <Button type="button" size="sm" variant="outline" onClick={() => setPreviewDocumentId(null)}>
                      Fermer l’aperçu
                    </Button>
                  </div>
                  <iframe
                    title={`Aperçu PDF — ${document.nom_document}`}
                    src={`/api/documents/${encodeURIComponent(document.id_document)}/preview`}
                    className="h-[70vh] min-h-[520px] w-full rounded-xl border border-border/80 bg-background"
                  />
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border/80 bg-[#081d33]/80 p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-[#0c2742]">
                      <FileText className="h-5 w-5 text-primary" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        Aperçu chargé à la demande — la référence enregistrée est conservée
                      </p>
                      <p className="text-xs text-muted-foreground">
                        PDF · {formatSize(document.taille)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      onClick={() => setPreviewDocumentId(`${document.id_document}:${document.drive_document_id}`)}
                    >
                      <Eye className="mr-2 h-4 w-4" />
                      Ouvrir l’aperçu PDF
                    </Button>
                    <Button asChild variant="outline">
                      <a href={`/api/documents/${encodeURIComponent(document.id_document)}/download`}>
                        <Download className="mr-2 h-4 w-4" />
                        Télécharger
                      </a>
                    </Button>
                  </div>
                </div>
              )
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-dashed border-border/80 bg-[#081d33]/60 p-4">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Fichier non disponible</p>
                    <p className="text-xs text-muted-foreground">
                      Aucune pièce PDF n’est encore associée à cette notice.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {canEdit && <div className="mt-4 flex flex-col gap-3 rounded-xl border border-border/70 bg-[#081d33]/60 p-3.5 sm:flex-row sm:items-center">
              <Input
                type="file"
                accept="application/pdf,.pdf"
                className="bg-[#0c2742]/70"
                onChange={(event) => setFile(event.target.files?.[0] || null)}
              />
              <Button disabled={!file || uploading} onClick={replaceFile} className="shrink-0">
                <Upload className="mr-2 h-4 w-4" />
                {uploading ? "Envoi…" : hasFile ? "Remplacer la pièce" : "Ajouter la pièce"}
              </Button>
            </div>}
          </section>

          {/* Barre de traçabilité en pied de notice (style DA Panneau 2) */}
          <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border/70 bg-[#081d33]/90 px-5 py-3.5 text-xs sm:px-6">
            <span className="font-medium text-muted-foreground">Traçabilité</span>
            <div className="flex flex-wrap items-center gap-5">
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                Notice enregistrée ({document.id_document})
              </span>
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <span
                  className={`h-2 w-2 rounded-full ${
                    document.type_entite_liee ? "bg-emerald-400" : "bg-primary"
                  }`}
                />
                {document.type_entite_liee ? `Classée (${seriesCode})` : "Non classée"}
              </span>
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <span className={`h-2 w-2 rounded-full ${hasFile ? "bg-emerald-400" : "bg-rose-400"}`} />
                {hasFile ? `Pièce jointe (${formatSize(document.taille)})` : "Pièce PDF en attente"}
              </span>
            </div>
          </footer>
        </article>
      </main>

      <Sheet open={editOpen} onOpenChange={setEditOpen}>
        <SheetContent className="flex w-full flex-col overflow-hidden p-0 sm:max-w-xl">
          <SheetHeader className="border-b border-border/80 px-5 py-4">
            <SheetTitle>Modifier la notice documentaire</SheetTitle>
            <SheetDescription>L’identifiant et la pièce PDF restent inchangés depuis cet écran.</SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-5 py-4">
            <DocumentForm
              references={references}
              documentId={document.id_document}
              initial={{
                nom_document: document.nom_document,
                id_type_document: document.id_type_document,
                type_entite_liee: document.type_entite_liee,
                id_entite_liee: document.id_entite_liee,
                note: document.note,
                observations: document.observations,
              }}
              onSaved={() => setEditOpen(false)}
              onCancel={() => setEditOpen(false)}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
