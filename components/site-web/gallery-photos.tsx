/* eslint-disable @next/next/no-img-element */
"use client"

import { useEffect, useRef, useState } from "react"
import { AlertCircle, CheckCircle2, ImagePlus, LoaderCircle, Upload } from "lucide-react"
import { apiFetch } from "@/lib/api/client"
import { persistContent, sendContentFile } from "@/lib/site-web/client-upload"
import type { ContentRow } from "@/lib/site-web/schema"
import ContentManager from "./content-manager"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { cn } from "@/lib/utils"

type PendingPhoto = {
  key: string
  file: File
  preview: string
  title: string
  caption: string
  credit: string
  order: string
  state: "pending" | "success" | "error"
  error?: string
  asset?: string
}

export function GalleryPhotos({ galleryId, canEdit }: { galleryId: string; canEdit: boolean }) {
  const [result, setResult] = useState<{ rows: ContentRow[]; error: boolean } | null>(null)
  const [revision, setRevision] = useState(0)
  const [batch, setBatch] = useState(false)
  const [photosVersion, setPhotosVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    apiFetch(`/api/site-web/photos?galerie=${encodeURIComponent(galleryId)}`, {
      signal: controller.signal,
      deduplicate: false,
    })
      .then(async (response) => {
        const body = await response.json()
        if (!response.ok) throw new Error()
        return body.rows as ContentRow[]
      })
      .then((rows) => {
        if (!controller.signal.aborted) setResult({ rows, error: false })
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ rows: [], error: true })
      })
    return () => controller.abort()
  }, [galleryId, revision])

  const retry = () => {
    setResult(null)
    setRevision((value) => value + 1)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          {result && !result.error
            ? `${result.rows.length} photo${result.rows.length > 1 ? "s" : ""} enregistrée${result.rows.length > 1 ? "s" : ""}`
            : "Photos liées à cette galerie"}
        </span>
        {canEdit && (
          <Button
            size="sm"
            variant="outline"
            className="border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 hover:text-primary"
            onClick={() => setBatch(true)}
          >
            <ImagePlus className="mr-1.5 h-4 w-4" />
            Ajouter plusieurs photos
          </Button>
        )}
      </div>

      {!result ? (
        <p role="status" className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
          <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />
          Chargement des photos…
        </p>
      ) : result.error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-red-200"
        >
          <p>Photos indisponibles.</p>
          <Button variant="outline" size="sm" onClick={retry}>
            Réessayer
          </Button>
        </div>
      ) : (
        <ContentManager
          key={`${galleryId}:${revision}:${photosVersion}`}
          resource="photos"
          embedded
          galleryId={galleryId}
          initialRows={result.rows}
          initialStatuses={[]}
          canEdit={canEdit}
          onRowsChanged={(rows) => setResult({ rows, error: false })}
        />
      )}

      {batch && (
        <PhotoBatch
          galleryId={galleryId}
          onClose={() => setBatch(false)}
          onSaved={(row) => {
            setResult((current) => ({
              rows: [...(current?.rows ?? []).filter((item) => item.id_media_galerie !== row.id_media_galerie), row],
              error: false,
            }))
            setPhotosVersion((value) => value + 1)
          }}
        />
      )}
    </div>
  )
}

function PhotoBatch({
  galleryId,
  onClose,
  onSaved,
}: {
  galleryId: string
  onClose: () => void
  onSaved: (row: ContentRow) => void
}) {
  const [items, setItems] = useState<PendingPhoto[]>([])
  const [busy, setBusy] = useState(false)
  const [discard, setDiscard] = useState(false)
  const [notice, setNotice] = useState("")
  const [dragging, setDragging] = useState(false)
  const lock = useRef(false)
  const urls = useRef<string[]>([])

  useEffect(
    () => () => {
      for (const url of urls.current) URL.revokeObjectURL(url)
    },
    [],
  )

  const unsaved = items.some((item) => item.state !== "success")

  useEffect(() => {
    if (!unsaved) return
    const leave = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", leave)
    return () => window.removeEventListener("beforeunload", leave)
  }, [unsaved])

  function add(files: FileList | null) {
    const accepted: PendingPhoto[] = []
    const rejected: string[] = []
    for (const file of Array.from(files ?? [])) {
      if (
        !file.size ||
        file.size > 5 * 1024 * 1024 ||
        !["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type)
      ) {
        rejected.push(file.name)
        continue
      }
      const preview = URL.createObjectURL(file)
      urls.current.push(preview)
      accepted.push({
        key: crypto.randomUUID(),
        file,
        preview,
        title: file.name.replace(/\.[^.]+$/, ""),
        caption: "",
        credit: "",
        order: String(items.length + accepted.length + 1),
        state: "pending",
      })
    }
    setItems((current) => [...current, ...accepted])
    setNotice(rejected.length ? `Fichiers refusés (format ou taille) : ${rejected.join(", ")}` : "")
  }

  function update(key: string, values: Partial<PendingPhoto>) {
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...values } : item)))
  }

  function close() {
    if (!busy) {
      if (unsaved) setDiscard(true)
      else onClose()
    }
  }

  async function save() {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setNotice("")
    let successes = 0
    let errors = 0
    for (const item of items.filter((row) => row.state !== "success")) {
      try {
        const asset =
          item.asset ||
          (await sendContentFile({ resource: "photos", field: "fichier_url", requestId: item.key, file: item.file }))
        update(item.key, { asset })
        const row = await persistContent({
          resource: "photos",
          requestId: item.key,
          assets: { fichier_url: asset },
          row: {
            id_galerie: galleryId,
            type_media: "PHOTO",
            titre_media: item.title,
            fichier_url: "",
            legende: item.caption,
            credit: item.credit,
            ordre_affichage: item.order,
          },
        })
        update(item.key, { state: "success", error: "" })
        onSaved(row)
        successes++
      } catch (cause) {
        update(item.key, {
          state: "error",
          error: cause instanceof Error ? cause.message : "Échec de l’envoi.",
          ...(cause instanceof Error && /autorisation.*expir/i.test(cause.message) ? { asset: undefined } : {}),
        })
        errors++
      }
    }
    setNotice(`${successes} photo(s) enregistrée(s), ${errors} échec(s). Les photos réussies sont conservées.`)
    lock.current = false
    setBusy(false)
  }

  return (
    <>
      <Sheet
        open
        onOpenChange={(value) => {
          if (!value) close()
        }}
      >
        <SheetContent
          closeDisabled={busy}
          closeLabel="Fermer l’ajout multiple"
          className="flex w-full flex-col gap-0 border-l border-border/80 bg-background p-0 sm:max-w-2xl"
        >
          <SheetHeader className="shrink-0 border-b border-border/70 bg-card/55 px-6 py-4 pr-14">
            <SheetTitle className="text-lg font-bold tracking-tight text-foreground">
              Ajouter plusieurs photos
            </SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              Une description et un ordre par photo. JPEG, PNG, WebP ou GIF · 5 Mo maximum par fichier.
            </SheetDescription>
          </SheetHeader>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
            <div
              onDragOver={(event) => {
                event.preventDefault()
                if (!busy) setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault()
                setDragging(false)
                if (!busy) add(event.dataTransfer.files)
              }}
              className={cn(
                "flex flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed px-4 py-6 text-center transition-colors",
                dragging
                  ? "border-primary bg-primary/10"
                  : "border-border/80 bg-card/45 hover:border-primary/50",
              )}
            >
              <Upload aria-hidden="true" className="h-6 w-6 text-primary" />
              <div className="space-y-1">
                <Label htmlFor="gallery-multiple" className="cursor-pointer text-sm font-semibold text-foreground">
                  Glissez-déposez des photos ici ou cliquez pour parcourir
                </Label>
                <p className="text-xs text-muted-foreground">JPEG, PNG, WebP ou GIF · 5 Mo max par fichier</p>
              </div>
              <Input
                id="gallery-multiple"
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/gif"
                disabled={busy}
                className="max-w-xs cursor-pointer border-border/70 bg-background/60 text-xs file:mr-3 file:rounded file:border-0 file:bg-primary/15 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-primary"
                onChange={(event) => add(event.target.files)}
              />
            </div>

            {items.map((item) => (
              <fieldset
                key={item.key}
                disabled={busy || item.state === "success"}
                className="space-y-3 rounded-xl border border-border/70 bg-card/45 p-4"
              >
                <div className="flex items-start gap-3.5">
                  <img
                    src={item.preview}
                    alt=""
                    className="h-16 w-22 shrink-0 rounded-lg border border-border/60 object-cover"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="break-words text-sm font-semibold text-foreground">{item.file.name}</p>
                    <div className="flex items-center gap-2">
                      {item.state === "success" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                          <CheckCircle2 aria-hidden="true" className="h-3 w-3" />
                          Enregistrée
                        </span>
                      ) : item.state === "error" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-destructive/40 bg-destructive/15 px-2 py-0.5 text-[11px] font-semibold text-red-200">
                          <AlertCircle aria-hidden="true" className="h-3 w-3" />
                          À réessayer
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-slate-400/25 bg-slate-500/20 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                          En attente
                        </span>
                      )}
                      <span className="text-[11px] text-muted-foreground">
                        {(item.file.size / (1024 * 1024)).toFixed(2)} Mo
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor={`${item.key}-title`} className="text-xs font-semibold">
                    Titre
                  </Label>
                  <Input
                    id={`${item.key}-title`}
                    className="border-border/70 bg-background/55"
                    value={item.title}
                    onChange={(event) => update(item.key, { title: event.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor={`${item.key}-caption`} className="text-xs font-semibold">
                    Description de cette photo
                  </Label>
                  <Textarea
                    id={`${item.key}-caption`}
                    rows={2}
                    className="border-border/70 bg-background/55"
                    value={item.caption}
                    onChange={(event) => update(item.key, { caption: event.target.value })}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor={`${item.key}-credit`} className="text-xs font-semibold">
                      Crédit photo
                    </Label>
                    <Input
                      id={`${item.key}-credit`}
                      className="border-border/70 bg-background/55"
                      value={item.credit}
                      onChange={(event) => update(item.key, { credit: event.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`${item.key}-order`} className="text-xs font-semibold">
                      Ordre d’affichage
                    </Label>
                    <Input
                      id={`${item.key}-order`}
                      type="number"
                      min={0}
                      className="border-border/70 bg-background/55"
                      value={item.order}
                      onChange={(event) => update(item.key, { order: event.target.value })}
                    />
                  </div>
                </div>

                {item.error && (
                  <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-red-200">
                    {item.error}
                  </p>
                )}
              </fieldset>
            ))}

            {notice && (
              <p role="status" className="rounded-lg border border-border/70 bg-card/60 px-4 py-3 text-sm text-foreground">
                {notice}
              </p>
            )}
          </div>

          <SheetFooter className="shrink-0 flex-row items-center justify-end gap-2.5 border-t border-border/70 bg-card/55 px-6 py-3.5">
            <Button variant="outline" className="border-border/70 bg-background/60" disabled={busy} onClick={close}>
              Fermer
            </Button>
            <Button
              className="bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
              disabled={busy || !unsaved}
              onClick={() => void save()}
            >
              {busy && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
              {busy ? "Envoi en cours…" : "Enregistrer les photos restantes"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <AlertDialog open={discard} onOpenChange={setDiscard}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Fermer les envois ?</AlertDialogTitle>
            <AlertDialogDescription>
              Les photos enregistrées sont conservées. Les autres saisies seront abandonnées.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Continuer</AlertDialogCancel>
            <AlertDialogAction onClick={onClose}>Fermer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
