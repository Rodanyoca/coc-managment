"use client"

import { apiFetch } from "@/lib/api/client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { AlertTriangle, FileText, FolderTree, Paperclip } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import type { DocumentEntityType, DocumentRecord, DocumentReferences } from "@/lib/documents/types"
import { DOCUMENT_PDF_MAX_SIZE_BYTES, DOCUMENT_PDF_MAX_SIZE_MB } from "@/lib/documents/limits"

type FormValue = Pick<
  DocumentRecord,
  "nom_document" | "id_type_document" | "type_entite_liee" | "id_entite_liee" | "note" | "observations"
>
const empty: FormValue = {
  nom_document: "",
  id_type_document: "",
  type_entite_liee: "",
  id_entite_liee: "",
  note: "",
  observations: "",
}

export function DocumentForm({
  references,
  initial,
  documentId,
  onSaved,
  onCancel,
}: {
  references: DocumentReferences
  initial?: FormValue
  documentId?: string
  onSaved?: () => void
  onCancel?: () => void
}) {
  const router = useRouter()
  const [form, setForm] = useState<FormValue>(initial || empty)
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)

  const entityOptions = form.type_entite_liee ? references.entities[form.type_entite_liee as DocumentEntityType] || [] : []
  const linkedActivity =
    form.type_entite_liee === "ACTIVITE"
      ? entityOptions.find(
          (option) => option.id.toLocaleLowerCase("fr") === form.id_entite_liee.trim().toLocaleLowerCase("fr"),
        )
      : undefined
  const set = (key: keyof FormValue, value: string) => setForm((current) => ({ ...current, [key]: value }))

  function selectFile(next: File | null) {
    if (next && next.size > DOCUMENT_PDF_MAX_SIZE_BYTES) {
      setFile(null)
      toast.error(`Le fichier dépasse la taille maximale de ${DOCUMENT_PDF_MAX_SIZE_MB} Mo.`)
      return
    }
    setFile(next)
  }

  async function save() {
    setSaving(true)
    try {
      let response: Response
      if (documentId) {
        response = await apiFetch(`/api/documents/${encodeURIComponent(documentId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        })
      } else {
        const body = new FormData()
        body.append("metadata", JSON.stringify(form))
        if (file) body.append("file", file)
        response = await apiFetch("/api/documents", { method: "POST", body })
      }
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Enregistrement impossible.")
      toast.success(documentId ? "Notice modifiée." : "Document créé.")
      if (documentId) {
        onSaved?.()
        router.refresh()
      } else {
        router.push(`/dashboard/documents/${result.row.id_document}`)
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      {!references.hasDocumentTypeReferential && (
        <Alert>
          <AlertDescription>
            La feuille TYPES_DOCUMENT n’existe pas encore dans le référentiel. Saisissez provisoirement un identifiant de
            type cohérent.
          </AlertDescription>
        </Alert>
      )}

      {/* 01. Identification du document */}
      <section className="space-y-3.5 rounded-xl border border-border/80 bg-[#081d33]/80 p-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>01. Identification du document</span>
        </div>

        <div className="space-y-2">
          <Label className="text-xs font-medium text-muted-foreground">Nom du document *</Label>
          <Input
            value={form.nom_document}
            onChange={(event) => set("nom_document", event.target.value)}
            placeholder="Ex. Procès-verbal de l’assemblée générale 2026"
          />
        </div>

        <div className="space-y-2">
          <Label className="text-xs font-medium text-muted-foreground">Type de document *</Label>
          {references.hasDocumentTypeReferential ? (
            <Select value={form.id_type_document} onValueChange={(value) => set("id_type_document", value)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Sélectionner un type" />
              </SelectTrigger>
              <SelectContent>
                {references.documentTypes.map((type) => (
                  <SelectItem key={type.id} value={type.id}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Input
              value={form.id_type_document}
              onChange={(event) => set("id_type_document", event.target.value.toUpperCase())}
              placeholder="Ex. PV"
            />
          )}
        </div>
      </section>

      {/* 02. Cadre de rattachement */}
      <section className="space-y-3.5 rounded-xl border border-border/80 bg-[#081d33]/80 p-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <FolderTree className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>02. Cadre de rattachement</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label className="text-xs font-medium text-muted-foreground">Catégorie de rattachement</Label>
            <Select
              value={form.type_entite_liee || "__NONE__"}
              onValueChange={(value) =>
                setForm((current) => ({
                  ...current,
                  type_entite_liee: value === "__NONE__" ? "" : value,
                  id_entite_liee: "",
                }))
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__NONE__">Aucun rattachement</SelectItem>
                {references.entityTypes.map((type) => (
                  <SelectItem key={type.id} value={type.id}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-medium text-muted-foreground">
              {form.type_entite_liee === "ACTIVITE" ? "ID de l’activité (facultatif)" : "Objet lié (facultatif)"}
            </Label>
            {form.type_entite_liee === "ACTIVITE" ? (
              <>
                <Input
                  value={form.id_entite_liee}
                  onChange={(event) => set("id_entite_liee", event.target.value.toUpperCase())}
                  placeholder="Ex. ACT0001"
                  autoComplete="off"
                />
                <p className="text-xs text-muted-foreground">Vous pouvez laisser ce champ vide pour classer le document dans Activités sans préciser d’activité.</p>
                {form.id_entite_liee && (
                  <div
                    className={`rounded-md border px-3 py-2 text-xs ${
                      linkedActivity
                        ? "border-primary/30 bg-primary/5 text-foreground"
                        : "border-destructive/30 bg-destructive/5 text-destructive"
                    }`}
                  >
                    {linkedActivity ? (
                      <>
                        <span className="text-muted-foreground">Activité trouvée :</span>{" "}
                        <span className="font-medium">{linkedActivity.label}</span>
                      </>
                    ) : (
                      "Aucune activité ne correspond à cet ID."
                    )}
                  </div>
                )}
              </>
            ) : (
              <Select
                disabled={!form.type_entite_liee}
                value={form.id_entite_liee || "__NONE__"}
                onValueChange={(value) => set("id_entite_liee", value === "__NONE__" ? "" : value)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Sélectionner" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__NONE__">Aucun objet précisé</SelectItem>
                  {entityOptions.map((option) => (
                    <SelectItem key={option.id} value={option.id}>
                      {option.secondary ? `${option.secondary} — ` : ""}
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>
      </section>

      {/* 03. Contenu et observations */}
      <section className="space-y-3.5 rounded-xl border border-border/80 bg-[#081d33]/80 p-4">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          03. Contenu et observations
        </div>

        <div className="space-y-2">
          <Label className="text-xs font-medium text-muted-foreground">Note / analyse sommaire</Label>
          <Textarea
            value={form.note}
            onChange={(event) => set("note", event.target.value)}
            placeholder="Résumé court du document…"
          />
        </div>

        <div className="space-y-2">
          <Label className="text-xs font-medium text-muted-foreground">Observations</Label>
          <Textarea
            value={form.observations}
            onChange={(event) => set("observations", event.target.value)}
            placeholder="Mentions complémentaires, état matériel ou remarques…"
          />
        </div>
      </section>

      {/* 04. Pièce numérique (création uniquement) */}
      {!documentId && (
        <section className="space-y-3 rounded-xl border border-border/80 bg-[#081d33]/80 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Paperclip className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>04. Pièce numérique (facultatif)</span>
          </div>

          <Input
            type="file"
            accept="application/pdf,.pdf"
            className="bg-[#0c2742]/70"
            onChange={(event) => selectFile(event.target.files?.[0] || null)}
          />

          <div className="flex items-center gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span>Format PDF uniquement · taille maximale autorisée : {DOCUMENT_PDF_MAX_SIZE_MB} Mo.</span>
          </div>
        </section>
      )}

      {/* Pied d'actions */}
      <div className="flex items-center justify-between gap-2 border-t border-border/80 pt-4">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
            Annuler
          </Button>
        ) : (
          <span />
        )}
        <Button disabled={saving} onClick={save}>
          {saving ? "Enregistrement…" : documentId ? "Enregistrer la notice" : "Enregistrer le document"}
        </Button>
      </div>
    </div>
  )
}
