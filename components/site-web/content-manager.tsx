/* eslint-disable @next/next/no-img-element */
"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  AlignLeft,
  Archive,
  ArrowLeft,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  ImageIcon,
  ImageOff,
  Images,
  Info,
  LoaderCircle,
  Pencil,
  Plus,
  RotateCw,
  Search,
  Star,
  Upload,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import Link from "next/link"
import { Header } from "@/components/dashboard/header"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { apiFetch } from "@/lib/api/client"
import {
  CONTENT_SCHEMAS,
  isTrue,
  type ContentField,
  type ContentRow,
  type PublicationStatus,
  type RelationOptions,
  type Resource,
} from "@/lib/site-web/schema"
import { safeLink } from "@/lib/site-web/validation"
import { persistContent, sendContentFile } from "@/lib/site-web/client-upload"
import { cn } from "@/lib/utils"
import { GalleryPhotos } from "./gallery-photos"

const RESOURCE_META: Record<
  Resource,
  { subtitle: string; searchPlaceholder: string; saveLabel: string; infoBanner?: string }
> = {
  sliders: {
    subtitle: "Bannières de l’accueil du site",
    searchPlaceholder: "Rechercher un slider…",
    saveLabel: "Enregistrer le slider",
  },
  actualites: {
    subtitle: "Articles et brèves publiés sur le site",
    searchPlaceholder: "Rechercher une actualité…",
    saveLabel: "Enregistrer l’actualité",
  },
  communiques: {
    subtitle: "Communications officielles du Comité",
    searchPlaceholder: "Rechercher un communiqué…",
    saveLabel: "Enregistrer le communiqué",
  },
  evenements: {
    subtitle: "Agenda et manifestations du Comité",
    searchPlaceholder: "Rechercher un événement…",
    saveLabel: "Enregistrer l’événement",
  },
  galeries: {
    subtitle: "Albums de photos du site",
    searchPlaceholder: "Rechercher une galerie…",
    saveLabel: "Enregistrer la galerie",
  },
  photos: {
    subtitle: "Photographies de la galerie",
    searchPlaceholder: "Rechercher une photo…",
    saveLabel: "Enregistrer la photo",
  },
  documents: {
    subtitle: "Publications et textes officiels du site",
    searchPlaceholder: "Rechercher un document…",
    saveLabel: "Enregistrer le document",
  },
  athletes: {
    subtitle: "Fiches publiques des athlètes sélectionnés",
    searchPlaceholder: "Rechercher un athlète…",
    saveLabel: "Enregistrer l’athlète",
    infoBanner:
      "Cette liste pilote l’affichage public sur le site. Les fiches restent indépendantes des dossiers privés de la rubrique Acteurs.",
  },
  categories: {
    subtitle: "Organiser les contenus du site",
    searchPlaceholder: "Rechercher une catégorie…",
    saveLabel: "Enregistrer la catégorie",
  },
}

const dateLabel = (value: string) => (value ? value.split("-").reverse().join("/") : "—")

export function mediaPreview(value: string) {
  if (!value || !safeLink(value)) return ""
  const url = new URL(value)
  return url.pathname.startsWith("/api/site-web/media/") ? url.pathname + url.search : value
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return "?"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

function StatusPill({ statusId, label }: { statusId: string; label: string }) {
  const styles =
    statusId === "PUB002"
      ? "border-emerald-500/35 bg-emerald-500/20 text-emerald-300"
      : statusId === "PUB003"
        ? "border-amber-500/35 bg-amber-500/20 text-amber-300"
        : "border-slate-400/25 bg-slate-500/20 text-slate-300"
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold", styles)}>
      {label || "—"}
    </span>
  )
}

function IconAction({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:bg-primary/10 hover:text-primary"
          title={label}
          aria-label={label}
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

type FieldSection = {
  code: string
  title: string
  icon: LucideIcon
  fields: ContentField[]
}

function buildFieldSections(resource: Resource, allFields: ContentField[]): FieldSection[] {
  const visibleFields = allFields.filter(
    (f) => f.key !== "type_media" && !(resource === "photos" && f.key === "id_galerie"),
  )

  const mediaFields = visibleFields.filter((f) => f.type === "image" || f.type === "pdf")
  const publicationFields = visibleFields.filter(
    (f) =>
      f.type === "status" ||
      f.key === "est_mis_en_avant" ||
      f.key === "ordre_affichage" ||
      f.key === "date_debut_publication" ||
      f.key === "date_fin_publication",
  )
  const contentFields = visibleFields.filter((f) => f.type === "long")
  const takenKeys = new Set([...mediaFields, ...publicationFields, ...contentFields].map((f) => f.key))
  const generalFields = visibleFields.filter((f) => !takenKeys.has(f.key))

  const raw: { title: string; icon: LucideIcon; fields: ContentField[] }[] = [
    {
      title: resource === "categories" || resource === "sliders" ? "Identification" : "Informations générales",
      icon: Info,
      fields: generalFields,
    },
    {
      title: resource === "actualites" || resource === "communiques" ? "Contenu" : "Description",
      icon: AlignLeft,
      fields: contentFields,
    },
    {
      title: resource === "documents" ? "Fichier" : mediaFields.length > 1 ? "Médias" : "Visuel",
      icon: resource === "documents" ? FileText : ImageIcon,
      fields: mediaFields,
    },
    {
      title: "Publication",
      icon: Globe,
      fields: publicationFields,
    },
  ].filter((section) => section.fields.length > 0)

  return raw.map((section, index) => ({
    ...section,
    code: String(index + 1).padStart(2, "0"),
  }))
}

export default function ContentManager({
  resource,
  initialRows,
  initialStatuses,
  canEdit,
  initialError = false,
  embedded = false,
  galleryId,
  onRowsChanged,
}: {
  resource: Resource
  initialRows: ContentRow[]
  initialStatuses: PublicationStatus[]
  canEdit: boolean
  initialError?: boolean
  embedded?: boolean
  galleryId?: string
  onRowsChanged?: (rows: ContentRow[]) => void
}) {
  const schema = CONTENT_SCHEMAS[resource]
  const meta = RESOURCE_META[resource]
  const [rows, setRows] = useState(initialRows)
  const [statuses, setStatuses] = useState(initialStatuses)
  const [failed, setFailed] = useState(initialError)
  const [loading, setLoading] = useState(false)
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState("all")
  const [secondaryFilter, setSecondaryFilter] = useState("all")
  const [featuredFilter, setFeaturedFilter] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const [open, setOpen] = useState(false)
  const [view, setView] = useState(false)
  const [selected, setSelected] = useState<ContentRow | null>(null)
  const [draft, setDraft] = useState<ContentRow>({})
  const [original, setOriginal] = useState("")
  const [options, setOptions] = useState<RelationOptions>({})
  const [files, setFiles] = useState<Record<string, File>>({})
  const [previews, setPreviews] = useState<Record<string, string>>({})
  const [assets, setAssets] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [discard, setDiscard] = useState(false)
  const [optionError, setOptionError] = useState(false)
  const [optionLoading, setOptionLoading] = useState(false)
  const [progress, setProgress] = useState("")

  const submission = useRef(false)
  const requestId = useRef("")
  const previewUrls = useRef<string[]>([])
  const panelGeneration = useRef(0)

  const dirty = open && !view && (JSON.stringify(draft) !== original || Object.keys(files).length > 0)

  useEffect(
    () => () => {
      for (const url of previewUrls.current) URL.revokeObjectURL(url)
    },
    [],
  )

  useEffect(() => {
    if (!dirty) return
    const leave = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", leave)
    return () => window.removeEventListener("beforeunload", leave)
  }, [dirty])

  async function loadOptions() {
    const generation = ++panelGeneration.current
    setOptionLoading(true)
    setOptionError(false)
    try {
      const response = await apiFetch(`/api/site-web/${resource}?options=1`)
      const data = await response.json()
      if (!response.ok) throw new Error()
      if (generation === panelGeneration.current) setOptions(data.options)
    } catch {
      if (generation === panelGeneration.current) setOptionError(true)
    } finally {
      if (generation === panelGeneration.current) setOptionLoading(false)
    }
  }

  function start(row: ContentRow | null, readonly = false) {
    const next = row
      ? { ...row }
      : Object.fromEntries(
          schema.fields.map((field) => [
            field.key,
            field.key === "id_galerie"
              ? galleryId || ""
              : field.type === "boolean"
                ? "FALSE"
                : field.type === "status"
                  ? "PUB001"
                  : field.type === "number"
                    ? resource === "sliders"
                      ? "1"
                      : "0"
                    : field.key === "type_media"
                      ? "PHOTO"
                      : "",
          ]),
        )
    requestId.current = crypto.randomUUID()
    setDraft(next)
    setOriginal(JSON.stringify(next))
    setSelected(row)
    setView(readonly)
    setFiles({})
    setAssets({})
    setPreviews({})
    setError("")
    setOptionError(false)
    setOpen(true)
    if (schema.fields.some((f) => f.relation && !(resource === "photos" && f.key === "id_galerie"))) {
      void loadOptions()
    }
  }

  function close() {
    if (saving) return
    if (dirty) setDiscard(true)
    else {
      panelGeneration.current++
      setOpen(false)
    }
  }

  function change(key: string, value: string) {
    setDraft((current) => ({
      ...current,
      [key]: value,
      ...(key === "id_document_public" && value ? { fichier_url: "" } : {}),
    }))
    setError("")
  }

  function chooseFile(key: string, file?: File) {
    if (!file) return
    const definition = schema.fields.find((f) => f.key === key)!
    const max = definition.type === "pdf" ? 25 : 5
    if (file.size > max * 1024 * 1024 || !file.size) {
      setError(`Le fichier doit être non vide et ne pas dépasser ${max} Mo.`)
      return
    }
    const url = URL.createObjectURL(file)
    previewUrls.current.push(url)
    setFiles((current) => ({ ...current, [key]: file }))
    setPreviews((current) => ({ ...current, [key]: url }))
    setAssets((current) => {
      const next = { ...current }
      delete next[key]
      return next
    })
    setError("")
  }

  function updateRows(next: ContentRow[]) {
    setRows(next)
    onRowsChanged?.(next)
  }

  async function retry() {
    setLoading(true)
    try {
      const response = await apiFetch(
        `/api/site-web/${resource}${galleryId ? `?galerie=${encodeURIComponent(galleryId)}` : ""}`,
      )
      const result = await response.json()
      if (!response.ok) throw new Error(result.error)
      updateRows(result.rows)
      setStatuses(result.statuses)
      setFailed(false)
      setError("")
    } catch {
      setFailed(true)
      setError("La rubrique ne peut pas être chargée. Réessayez.")
    } finally {
      setLoading(false)
    }
  }

  async function save() {
    if (submission.current || view || !canEdit) return
    submission.current = true
    setSaving(true)
    setError("")
    setMessage("")
    const prepared = { ...assets }
    try {
      for (const [field, file] of Object.entries(files)) {
        if (!prepared[field]) {
          prepared[field] = await sendContentFile({
            resource,
            rowId: selected?.[schema.id],
            field,
            requestId: requestId.current,
            file,
            progress: (percentage) => setProgress(`${file.name} : ${percentage} %`),
          })
          setAssets({ ...prepared })
        }
      }
      setProgress("Enregistrement de la fiche…")
      const row = await persistContent({
        resource,
        row: draft,
        id: selected?.[schema.id],
        requestId: requestId.current,
        assets: prepared,
      })
      updateRows(selected ? rows.map((current) => (current[schema.id] === row[schema.id] ? row : current)) : [...rows, row])
      setOpen(false)
      setMessage("Le contenu a été enregistré.")
      setFailed(false)
    } catch (cause) {
      if (cause instanceof Error && /autorisation.*expir/i.test(cause.message)) setAssets({})
      setError(cause instanceof Error ? cause.message : "Enregistrement impossible.")
    } finally {
      submission.current = false
      setSaving(false)
      setProgress("")
    }
  }

  const imageField = resource === "evenements" ? "logo_url" : schema.fields.find((f) => f.type === "image")?.key
  const dateFields = schema.fields.filter((f) => f.type === "date")
  const hasStatus = schema.fields.some((f) => f.type === "status")
  const hasOrder = schema.fields.some((f) => f.type === "number")
  const hasFeatured = schema.fields.some((f) => f.key === "est_mis_en_avant")

  const secondaryOptions = useMemo(() => {
    const key = resource === "documents" ? "type_document" : resource === "athletes" ? "sport" : null
    if (!key) return []
    return Array.from(new Set(rows.map((r) => (r[key] || "").trim()).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b, "fr"),
    )
  }, [resource, rows])

  const filtered = rows
    .filter((row) => {
      const matchesQuery =
        !query ||
        [row[schema.label], row.description, row.extrait, row.sport, row.type_document, row.nom_categorie_actualite, row.lieu, row.observation]
          .join(" ")
          .toLocaleLowerCase("fr")
          .includes(query.toLocaleLowerCase("fr"))
      const matchesStatus = filter === "all" || row.id_statut_publication === filter
      const matchesSecondary =
        secondaryFilter === "all" ||
        (resource === "documents" && (row.type_document || "").trim() === secondaryFilter) ||
        (resource === "athletes" && (row.sport || "").trim() === secondaryFilter)
      const matchesFeatured = !featuredFilter || isTrue(row.est_mis_en_avant || "")
      return matchesQuery && matchesStatus && matchesSecondary && matchesFeatured
    })
    .sort(
      (a, b) =>
        Number(a.ordre_affichage || 0) - Number(b.ordre_affichage || 0) ||
        (b.date_publication || b.date_document || b.date_debut || b.date_evenement || "").localeCompare(
          a.date_publication || a.date_document || a.date_debut || a.date_evenement || "",
        ),
    )

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const statusLabel = (id: string) => statuses.find((status) => status.id === id)?.label || id
  const sections = useMemo(() => buildFieldSections(resource, schema.fields), [resource, schema.fields])

  const columnCount =
    2 +
    Number(Boolean(imageField)) +
    Number(resource === "documents" ? 2 : 0) +
    Number(resource === "communiques" ? 1 : 0) +
    Number(resource === "categories" ? 1 : 0) +
    Number(resource === "evenements" ? 1 : 0) +
    (resource === "athletes" ? 2 : 0) +
    Number(dateFields.length > 0) +
    Number(hasStatus) +
    Number(hasFeatured) +
    Number(hasOrder)

  const hasFilters = Boolean(query || filter !== "all" || secondaryFilter !== "all" || featuredFilter)

  const formatReadValue = (f: ContentField, value: string) => {
    if (f.type === "boolean") return isTrue(value) ? "Oui" : "Non"
    if (f.type === "date") return dateLabel(value)
    if (f.type === "relation") {
      return (
        options[f.relation!]?.find((item) => item.id === value)?.label ||
        (value ? "Contenu lié (chargement…)" : "—")
      )
    }
    return value || "—"
  }

  const content = (
    <>
      {meta.infoBanner && !embedded && (
        <div className="flex items-start gap-3 rounded-xl border border-sky-500/25 bg-sky-500/10 px-4 py-3 text-sm text-sky-100">
          <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
          <p className="leading-relaxed">{meta.infoBanner}</p>
        </div>
      )}

      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-72">
            <Search
              aria-hidden="true"
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              aria-label={`Rechercher dans ${schema.title}`}
              placeholder={meta.searchPlaceholder}
              className="border-border/70 bg-card/60 pl-9"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(1)
              }}
            />
          </div>

          {secondaryOptions.length > 0 && (
            <Select
              value={secondaryFilter}
              onValueChange={(value) => {
                setSecondaryFilter(value)
                setPage(1)
              }}
            >
              <SelectTrigger
                aria-label={resource === "documents" ? "Filtrer par type" : "Filtrer par sport"}
                className="w-full border-border/70 bg-card/60 sm:w-44"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {resource === "documents" ? "Tous les types" : "Tous les sports"}
                </SelectItem>
                {secondaryOptions.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {hasStatus && (
            <Select
              value={filter}
              onValueChange={(value) => {
                setFilter(value)
                setPage(1)
              }}
            >
              <SelectTrigger
                aria-label="Filtrer par publication"
                className="w-full border-border/70 bg-card/60 sm:w-44"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les statuts</SelectItem>
                {statuses.map((status) => (
                  <SelectItem key={status.id} value={status.id}>
                    {status.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {hasFeatured && (
            <div className="flex min-h-9 items-center gap-2 rounded-md border border-border/60 bg-card/40 px-3">
              <Checkbox
                id={`featured-${resource}`}
                checked={featuredFilter}
                onCheckedChange={(value) => {
                  setFeaturedFilter(value === true)
                  setPage(1)
                }}
              />
              <Label htmlFor={`featured-${resource}`} className="cursor-pointer text-xs font-medium text-foreground/90">
                À la une uniquement
              </Label>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="border-border/70 bg-card/60 hover:border-primary/50 hover:text-primary"
            disabled={loading || saving}
            aria-label="Actualiser cette rubrique"
            title="Actualiser cette rubrique"
            onClick={() => void retry()}
          >
            <RotateCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
          {canEdit && (
            <Button
              className="flex-1 bg-primary font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 sm:flex-none"
              disabled={failed || loading}
              onClick={() => start(null)}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Ajouter {schema.singular}
            </Button>
          )}
        </div>
      </div>

      {message && (
        <p
          role="status"
          className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-200"
        >
          {message}
        </p>
      )}
      {error && !open && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm text-red-200"
        >
          {error}
        </p>
      )}

      {failed ? (
        <Card className="border-border/70 bg-card/50">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <p role="alert" className="text-sm text-muted-foreground">
              Impossible de charger cette rubrique pour le moment.
            </p>
            <Button variant="outline" disabled={loading} onClick={() => void retry()}>
              Réessayer
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card className="min-w-0 gap-0 overflow-hidden rounded-xl border-border/70 bg-card/50 py-0 shadow-[0_12px_32px_rgba(2,12,23,0.18)]">
          <CardContent className="p-0">
            <Table
              aria-label={schema.title}
              aria-busy={loading}
              className={resource === "categories" ? "min-w-[30rem]" : "min-w-[50rem]"}
            >
              <TableHeader>
                <TableRow className="border-b border-border/70 bg-muted/60 hover:bg-muted/60">
                  {imageField && (
                    <TableHead className="w-20 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                      {resource === "athletes" ? "Photo" : resource === "galeries" ? "Couverture" : "Visuel"}
                    </TableHead>
                  )}
                  <TableHead className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    {resource === "athletes"
                      ? "Nom"
                      : resource === "categories"
                        ? "Nom"
                        : resource === "evenements"
                          ? "Nom"
                          : "Titre"}
                  </TableHead>
                  {resource === "categories" && (
                    <TableHead className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                      Description
                    </TableHead>
                  )}
                  {resource === "documents" && (
                    <>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                        Type
                      </TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                        Fichier
                      </TableHead>
                    </>
                  )}
                  {resource === "athletes" && (
                    <>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                        Sport
                      </TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                        Distinction
                      </TableHead>
                    </>
                  )}
                  {dateFields.length > 0 && (
                    <TableHead className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                      {dateFields.length > 1 ? "Période" : "Date"}
                    </TableHead>
                  )}
                  {resource === "evenements" && (
                    <TableHead className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                      Lieu
                    </TableHead>
                  )}
                  {resource === "communiques" && (
                    <TableHead className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                      Pièce jointe
                    </TableHead>
                  )}
                  {hasStatus && (
                    <TableHead className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                      Statut
                    </TableHead>
                  )}
                  {hasFeatured && (
                    <TableHead className="text-center text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                      En avant
                    </TableHead>
                  )}
                  {hasOrder && (
                    <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                      Ordre
                    </TableHead>
                  )}
                  <TableHead className="w-32 text-right text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((row) => {
                  const previewUrl = imageField ? mediaPreview(row[imageField]) : ""
                  const hasAttachment = Boolean(row.id_document_public || row.fichier_url)
                  return (
                    <TableRow
                      key={row[schema.id]}
                      className="border-b border-border/40 transition-colors hover:bg-primary/[0.04]"
                    >
                      {imageField && (
                        <TableCell className="w-20 py-3">
                          {resource === "athletes" ? (
                            previewUrl ? (
                              <img
                                src={previewUrl}
                                alt=""
                                loading="lazy"
                                className="h-10 w-10 rounded-lg border border-border/60 object-cover"
                              />
                            ) : (
                              <span
                                className="flex h-10 w-10 items-center justify-center rounded-lg border border-sky-400/25 bg-sky-500/20 text-xs font-bold text-sky-200"
                                title="Sans photo"
                              >
                                {getInitials(row[schema.label] || "")}
                              </span>
                            )
                          ) : previewUrl ? (
                            <img
                              src={previewUrl}
                              alt=""
                              loading="lazy"
                              className="h-11 w-16 rounded-md border border-border/60 object-cover"
                            />
                          ) : (
                            <span
                              className="flex h-11 w-16 items-center justify-center rounded-md border border-border/60 bg-muted/40 text-muted-foreground"
                              title="Sans visuel"
                            >
                              <ImageOff aria-hidden="true" className="h-4 w-4" />
                              <span className="sr-only">Sans visuel</span>
                            </span>
                          )}
                        </TableCell>
                      )}

                      <TableCell className="min-w-48 max-w-80 whitespace-normal py-3">
                        <button
                          type="button"
                          className="text-left text-sm font-semibold leading-5 text-foreground transition-colors hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          onClick={() => start(row, true)}
                        >
                          {row[schema.label]}
                        </button>
                      </TableCell>

                      {resource === "categories" && (
                        <TableCell className="max-w-md whitespace-normal text-sm text-muted-foreground">
                          {row.observation || "—"}
                        </TableCell>
                      )}

                      {resource === "documents" && (
                        <>
                          <TableCell>
                            {row.type_document ? (
                              <span className="inline-flex items-center rounded-md border border-sky-400/25 bg-sky-500/15 px-2 py-0.5 text-xs font-medium text-sky-200">
                                {row.type_document}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell>
                            {row.fichier_url ? (
                              <span className="inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-background/50 px-2 py-0.5 text-xs font-medium text-foreground/90">
                                <FileText aria-hidden="true" className="h-3.5 w-3.5 text-sky-300" />
                                PDF
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        </>
                      )}

                      {resource === "athletes" && (
                        <>
                          <TableCell className="text-sm text-foreground/90">{row.sport || "—"}</TableCell>
                          <TableCell className="max-w-56 whitespace-normal">
                            {row.distinction ? (
                              <span className="inline-flex items-center rounded-md border border-primary/30 bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary">
                                {row.distinction}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        </>
                      )}

                      {dateFields.length > 0 && (
                        <TableCell className="text-xs tabular-nums text-muted-foreground">
                          {dateFields.some((f) => row[f.key])
                            ? dateFields.length === 2 && row[dateFields[0].key] && row[dateFields[1].key]
                              ? `${dateLabel(row[dateFields[0].key])} – ${dateLabel(row[dateFields[1].key])}`
                              : dateFields
                                  .filter((f) => row[f.key])
                                  .map((f) => <div key={f.key}>{dateLabel(row[f.key])}</div>)
                            : "—"}
                        </TableCell>
                      )}

                      {resource === "evenements" && (
                        <TableCell className="max-w-44 truncate text-sm text-muted-foreground">
                          {row.lieu || "—"}
                        </TableCell>
                      )}

                      {resource === "communiques" && (
                        <TableCell>
                          {hasAttachment ? (
                            <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-400/25 bg-sky-500/15 px-2 py-0.5 text-xs font-medium text-sky-200">
                              <FileText aria-hidden="true" className="h-3.5 w-3.5" />
                              PDF
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      )}

                      {hasStatus && (
                        <TableCell>
                          <StatusPill statusId={row.id_statut_publication} label={statusLabel(row.id_statut_publication)} />
                        </TableCell>
                      )}

                      {hasFeatured && (
                        <TableCell className="text-center">
                          <span className="inline-flex items-center justify-center" title={isTrue(row.est_mis_en_avant) ? "Mis en avant" : "Standard"}>
                            <Star
                              aria-hidden="true"
                              className={cn(
                                "h-4 w-4",
                                isTrue(row.est_mis_en_avant)
                                  ? "fill-primary text-primary"
                                  : "text-muted-foreground/35",
                              )}
                            />
                            <span className="sr-only">{isTrue(row.est_mis_en_avant) ? "Oui" : "Non"}</span>
                          </span>
                        </TableCell>
                      )}

                      {hasOrder && (
                        <TableCell className="text-right text-sm tabular-nums text-muted-foreground">
                          {row.ordre_affichage || "0"}
                        </TableCell>
                      )}

                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <IconAction label={`Consulter ${row[schema.label]}`} onClick={() => start(row, true)}>
                            <Eye className="h-4 w-4" />
                          </IconAction>
                          {resource === "galeries" && (
                            <IconAction label={`Gérer les photos de ${row[schema.label]}`} onClick={() => start(row, true)}>
                              <Images className="h-4 w-4" />
                            </IconAction>
                          )}
                          {canEdit && (
                            <IconAction label={`Modifier ${row[schema.label]}`} onClick={() => start(row)}>
                              <Pencil className="h-4 w-4" />
                            </IconAction>
                          )}
                          {canEdit && hasStatus && row.id_statut_publication !== "PUB003" && (
                            <IconAction
                              label={`Archiver ${row[schema.label]}`}
                              onClick={() => {
                                start(row)
                                setDraft({ ...row, id_statut_publication: "PUB003" })
                              }}
                            >
                              <Archive className="h-4 w-4" />
                            </IconAction>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
                {!visible.length && (
                  <TableRow>
                    <TableCell colSpan={columnCount} className="h-32 text-center text-muted-foreground">
                      {hasFilters ? "Aucun résultat pour ces filtres." : "Aucun contenu enregistré."}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 bg-background/35 px-4 py-3">
            <p role="status" className="text-xs text-muted-foreground">
              {filtered.length
                ? `Affichage de ${(currentPage - 1) * pageSize + 1} à ${Math.min(currentPage * pageSize, filtered.length)} sur ${filtered.length} résultat${filtered.length > 1 ? "s" : ""}`
                : "0 résultat"}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>Éléments par page</span>
                <Select
                  value={String(pageSize)}
                  onValueChange={(value) => {
                    setPageSize(Number(value))
                    setPage(1)
                  }}
                >
                  <SelectTrigger aria-label="Éléments par page" className="h-8 w-16 border-border/70 bg-card/60 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[10, 25, 50].map((size) => (
                      <SelectItem key={size} value={String(size)}>
                        {size}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 border-border/70 bg-card/60"
                  aria-label="Page précédente"
                  disabled={currentPage <= 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-md border border-primary/40 bg-primary/15 px-2.5 text-xs font-semibold text-primary">
                  {currentPage} / {pageCount}
                </span>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 border-border/70 bg-card/60"
                  aria-label="Page suivante"
                  disabled={currentPage >= pageCount}
                  onClick={() => setPage(currentPage + 1)}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </Card>
      )}
    </>
  )

  return (
    <div className={embedded ? "min-w-0" : "min-h-screen min-w-0"}>
      {!embedded && <Header title={schema.title} subtitle={meta.subtitle} />}
      <div className={embedded ? "min-w-0 space-y-4" : "min-w-0 space-y-5 p-4 sm:p-6"}>
        {!embedded && (
          <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground hover:text-primary">
            <Link href="/dashboard/site-web">
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Retour au Site web
            </Link>
          </Button>
        )}
        {content}
      </div>

      <Sheet
        open={open}
        onOpenChange={(value) => {
          if (!value) close()
        }}
      >
        <SheetContent
          closeDisabled={saving}
          closeLabel="Fermer le panneau"
          className="flex w-full flex-col gap-0 border-l border-border/80 bg-background p-0 sm:max-w-2xl"
        >
          <SheetHeader className="shrink-0 border-b border-border/70 bg-card/55 px-6 py-4 pr-14">
            <SheetTitle className="text-lg font-bold tracking-tight text-foreground">
              {view ? "Consulter" : selected ? "Modifier" : "Ajouter"} {schema.singular}
            </SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              {view
                ? "Fiche complète et paramètres de publication."
                : "Les champs marqués * sont obligatoires. Les fichiers restent privés jusqu’à publication."}
            </SheetDescription>
          </SheetHeader>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {optionLoading && (
              <p role="status" className="text-sm text-muted-foreground">
                Chargement des sélecteurs…
              </p>
            )}
            {optionError && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-red-200"
              >
                <p>Les sélecteurs liés sont indisponibles.</p>
                <Button variant="outline" size="sm" onClick={() => void loadOptions()}>
                  Réessayer
                </Button>
              </div>
            )}

            {view && selected && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border/70 bg-card/65 p-4">
                <div className="flex min-w-0 items-center gap-3.5">
                  {imageField && (
                    mediaPreview(draft[imageField]) ? (
                      <img
                        src={mediaPreview(draft[imageField])}
                        alt=""
                        className="h-14 w-20 shrink-0 rounded-lg border border-border/60 object-cover"
                      />
                    ) : (
                      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-muted/40 text-sm font-bold text-muted-foreground">
                        {resource === "athletes" ? getInitials(draft[schema.label] || "") : <ImageOff className="h-5 w-5" />}
                      </span>
                    )
                  )}
                  <div className="min-w-0 space-y-1">
                    <h3 className="break-words text-base font-bold text-foreground">
                      {draft[schema.label] || "Sans titre"}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      {hasStatus && (
                        <StatusPill statusId={draft.id_statut_publication} label={statusLabel(draft.id_statut_publication)} />
                      )}
                      {hasFeatured && isTrue(draft.est_mis_en_avant) && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-primary/35 bg-primary/15 px-2.5 py-0.5 text-xs font-medium text-primary">
                          <Star aria-hidden="true" className="h-3 w-3 fill-primary" />
                          À la une
                        </span>
                      )}
                      {dateFields[0] && draft[dateFields[0].key] && (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <CalendarDays aria-hidden="true" className="h-3.5 w-3.5" />
                          {dateLabel(draft[dateFields[0].key])}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                {canEdit && (
                  <Button
                    size="sm"
                    className="bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
                    onClick={() => start(selected, false)}
                  >
                    <Pencil className="mr-1.5 h-3.5 w-3.5" />
                    Modifier
                  </Button>
                )}
              </div>
            )}

            {sections.map((section) => {
              const SectionIcon = section.icon
              if (view) {
                return (
                  <section
                    key={section.code}
                    className="space-y-3 rounded-xl border border-border/60 bg-card/40 p-4"
                  >
                    <div className="flex items-center gap-2 border-b border-border/50 pb-2.5">
                      <span className="rounded bg-primary/15 px-1.5 py-0.5 font-mono text-[11px] font-bold text-primary">
                        {section.code}
                      </span>
                      <SectionIcon aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
                      <h2 className="text-sm font-semibold text-foreground">{section.title}</h2>
                    </div>

                    <dl className="grid gap-x-6 gap-y-3.5 sm:grid-cols-2">
                      {section.fields.map((f) => {
                        const isFull = f.type === "long" || f.type === "image" || f.type === "pdf"
                        const url = mediaPreview(draft[f.key])
                        return (
                          <div key={f.key} className={cn("min-w-0 space-y-1", isFull && "sm:col-span-2")}>
                            <dt className="text-xs font-medium text-muted-foreground">{f.label}</dt>
                            <dd className="min-w-0 text-sm text-foreground">
                              {f.type === "status" ? (
                                <StatusPill statusId={draft[f.key]} label={statusLabel(draft[f.key])} />
                              ) : f.type === "image" ? (
                                url ? (
                                  <img
                                    src={url}
                                    alt={draft[schema.label] || "Aperçu"}
                                    className="mt-1 max-h-60 rounded-lg border border-border/60 object-contain"
                                  />
                                ) : (
                                  <span className="text-muted-foreground">Aucun visuel</span>
                                )
                              ) : f.type === "pdf" ? (
                                url ? (
                                  <div className="mt-1 flex flex-wrap items-center gap-3 rounded-lg border border-border/60 bg-background/50 p-3">
                                    <FileText aria-hidden="true" className="h-5 w-5 text-sky-300" />
                                    <a
                                      className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                                      href={url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      Ouvrir le PDF
                                      <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                                    </a>
                                    <a
                                      className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-300 hover:underline"
                                      href={url + (url.startsWith("/api/site-web/media/") ? "&download=1" : "")}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      Télécharger
                                      <Download aria-hidden="true" className="h-3.5 w-3.5" />
                                    </a>
                                  </div>
                                ) : (
                                  <span className="text-muted-foreground">Aucun PDF joint</span>
                                )
                              ) : f.type === "long" ? (
                                <p className="whitespace-pre-wrap break-words leading-relaxed text-foreground/95">
                                  {draft[f.key] || "—"}
                                </p>
                              ) : (
                                <span className="break-words font-medium">{formatReadValue(f, draft[f.key] || "")}</span>
                              )}
                            </dd>
                          </div>
                        )
                      })}
                    </dl>
                  </section>
                )
              }

              return (
                <section key={section.code} className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-border/60 pb-2">
                    <span className="rounded bg-primary/15 px-1.5 py-0.5 font-mono text-[11px] font-bold text-primary">
                      {section.code}
                    </span>
                    <SectionIcon aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
                    <h2 className="text-sm font-semibold text-foreground">{section.title}</h2>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    {section.fields.map((f) => {
                      const isFull =
                        f.type === "long" ||
                        f.type === "image" ||
                        f.type === "pdf" ||
                        f.type === "status" ||
                        f.key === "titre" ||
                        f.key === "nom_complet" ||
                        f.key === "nom_categorie_actualite"
                      const fileUrl = previews[f.key] || mediaPreview(draft[f.key])
                      const pendingFile = files[f.key]

                      return (
                        <div key={f.key} className={cn("min-w-0 space-y-2", isFull && "sm:col-span-2")}>
                          <Label
                            htmlFor={`content-${resource}-${f.key}`}
                            className="text-xs font-semibold text-foreground/95"
                          >
                            {f.label}
                            {f.required && <span className="ml-0.5 text-primary">*</span>}
                          </Label>

                          {f.type === "image" || f.type === "pdf" ? (
                            <div className="space-y-3 rounded-xl border border-border/70 bg-card/45 p-3.5">
                              {fileUrl && (
                                f.type === "image" ? (
                                  <div className="flex items-center gap-3">
                                    <img
                                      src={fileUrl}
                                      alt={draft[schema.label] || "Aperçu"}
                                      className="h-16 w-24 shrink-0 rounded-md border border-border/60 object-cover"
                                    />
                                    <div className="min-w-0 flex-1 text-xs">
                                      <p className="truncate font-medium text-foreground">
                                        {pendingFile ? pendingFile.name : "Visuel actuel"}
                                      </p>
                                      {pendingFile && (
                                        <p className="text-muted-foreground">
                                          {(pendingFile.size / (1024 * 1024)).toFixed(2)} Mo
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border/60 bg-background/50 px-3 py-2 text-xs">
                                    <FileText aria-hidden="true" className="h-4 w-4 text-sky-300" />
                                    <span className="truncate font-medium text-foreground">
                                      {pendingFile ? pendingFile.name : "Document PDF actuel"}
                                    </span>
                                    <a
                                      className="ml-auto text-primary hover:underline"
                                      href={fileUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      Ouvrir
                                    </a>
                                  </div>
                                )
                              )}

                              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                <Input
                                  id={`content-${resource}-${f.key}`}
                                  disabled={saving}
                                  type="file"
                                  className="cursor-pointer border-border/70 bg-background/60 text-xs file:mr-3 file:rounded file:border-0 file:bg-primary/15 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-primary"
                                  accept={
                                    f.type === "pdf"
                                      ? "application/pdf"
                                      : "image/png,image/jpeg,image/webp,image/gif"
                                  }
                                  onChange={(event) => chooseFile(f.key, event.target.files?.[0])}
                                />
                              </div>
                              <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                                <Upload aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                                {f.type === "pdf"
                                  ? "Format PDF · 25 Mo maximum. Un nouvel envoi remplace le lien sans supprimer l’ancien fichier."
                                  : "Formats JPEG, PNG, WebP ou GIF · 5 Mo maximum. Un nouvel envoi remplace le lien sans supprimer l’ancien fichier."}
                              </p>
                            </div>
                          ) : f.type === "relation" ? (
                            <select
                              id={`content-${resource}-${f.key}`}
                              className="h-10 w-full rounded-md border border-border/70 bg-card/60 px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                              disabled={saving || optionLoading || optionError}
                              value={draft[f.key] || ""}
                              onChange={(event) => change(f.key, event.target.value)}
                            >
                              <option value="">{f.required ? "Sélectionner…" : "Aucun"}</option>
                              {options[f.relation!]?.map((item) => (
                                <option key={item.id} value={item.id}>
                                  {item.label}
                                  {item.status && item.status !== "PUB002" ? " (non publié)" : ""}
                                </option>
                              ))}
                            </select>
                          ) : f.type === "status" ? (
                            statuses.length > 0 && statuses.length <= 4 ? (
                              <div
                                id={`content-${resource}-${f.key}`}
                                role="radiogroup"
                                aria-label={f.label}
                                className="grid grid-cols-3 gap-2"
                              >
                                {statuses.map((item) => {
                                  const active = draft[f.key] === item.id
                                  return (
                                    <button
                                      key={item.id}
                                      type="button"
                                      role="radio"
                                      aria-checked={active}
                                      disabled={saving}
                                      onClick={() => change(f.key, item.id)}
                                      className={cn(
                                        "rounded-lg border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
                                        active
                                          ? item.id === "PUB002"
                                            ? "border-primary bg-primary text-primary-foreground shadow-sm"
                                            : item.id === "PUB003"
                                              ? "border-amber-400/60 bg-amber-500/20 text-amber-200"
                                              : "border-sky-400/50 bg-sky-500/20 text-sky-100"
                                          : "border-border/70 bg-card/50 text-muted-foreground hover:border-border hover:text-foreground",
                                      )}
                                    >
                                      {item.label}
                                    </button>
                                  )
                                })}
                              </div>
                            ) : (
                              <select
                                id={`content-${resource}-${f.key}`}
                                className="h-10 w-full rounded-md border border-border/70 bg-card/60 px-3 text-sm text-foreground"
                                disabled={saving}
                                value={draft[f.key]}
                                onChange={(event) => change(f.key, event.target.value)}
                              >
                                {statuses.map((item) => (
                                  <option key={item.id} value={item.id}>
                                    {item.label}
                                  </option>
                                ))}
                              </select>
                            )
                          ) : f.type === "boolean" ? (
                            <div className="flex h-10 items-center justify-between rounded-lg border border-border/70 bg-card/45 px-3.5">
                              <span className="text-xs text-muted-foreground">
                                {isTrue(draft[f.key]) ? "Activé" : "Désactivé"}
                              </span>
                              <Switch
                                id={`content-${resource}-${f.key}`}
                                disabled={saving}
                                checked={isTrue(draft[f.key])}
                                onCheckedChange={(checked) => change(f.key, checked ? "TRUE" : "FALSE")}
                              />
                            </div>
                          ) : f.type === "long" ? (
                            <Textarea
                              id={`content-${resource}-${f.key}`}
                              disabled={saving}
                              rows={f.key === "contenu" ? 10 : 4}
                              className="border-border/70 bg-card/55"
                              value={draft[f.key] || ""}
                              onChange={(event) => change(f.key, event.target.value)}
                            />
                          ) : (
                            <Input
                              id={`content-${resource}-${f.key}`}
                              disabled={saving || (f.key === "fichier_url" && Boolean(draft.id_document_public))}
                              className="border-border/70 bg-card/55"
                              type={f.type === "date" ? "date" : f.type === "number" ? "number" : "text"}
                              min={f.type === "number" ? 0 : undefined}
                              value={draft[f.key] || ""}
                              onChange={(event) => change(f.key, event.target.value)}
                            />
                          )}
                        </div>
                      )
                    })}
                  </div>
                </section>
              )
            })}

            {view && resource === "galeries" && selected && (
              <section className="space-y-4 rounded-xl border border-border/60 bg-card/40 p-4">
                <div className="flex items-center gap-2 border-b border-border/50 pb-2.5">
                  <span className="rounded bg-primary/15 px-1.5 py-0.5 font-mono text-[11px] font-bold text-primary">
                    {String(sections.length + 1).padStart(2, "0")}
                  </span>
                  <Images aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
                  <h2 className="text-sm font-semibold text-foreground">Photos et descriptions</h2>
                </div>
                <GalleryPhotos galleryId={selected.id_galerie} canEdit={canEdit} />
              </section>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-red-200"
              >
                {error} La saisie est conservée. En cas d’incertitude, rechargez la rubrique avant de recommencer.
              </p>
            )}
            {progress && (
              <p role="status" className="flex items-center gap-2 text-xs text-primary">
                <LoaderCircle aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                {progress}
              </p>
            )}
          </div>

          <SheetFooter className="shrink-0 flex-row items-center justify-end gap-2.5 border-t border-border/70 bg-card/55 px-6 py-3.5">
            <Button
              variant="outline"
              className="border-border/70 bg-background/60"
              disabled={saving}
              onClick={close}
            >
              {view ? "Fermer" : "Annuler"}
            </Button>
            {!view && (
              <Button
                className="bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
                disabled={saving || optionLoading || optionError}
                onClick={() => void save()}
              >
                {saving && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
                {saving ? "Enregistrement…" : meta.saveLabel}
              </Button>
            )}
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <AlertDialog open={discard} onOpenChange={setDiscard}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Abandonner les modifications ?</AlertDialogTitle>
            <AlertDialogDescription>
              La saisie non enregistrée sera perdue. Les fichiers déjà envoyés ne seront pas supprimés automatiquement.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Continuer la saisie</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                panelGeneration.current++
                setOpen(false)
                setDiscard(false)
              }}
            >
              Abandonner
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
