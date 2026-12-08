"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FolderTree,
  Plus,
  RotateCcw,
} from "lucide-react"
import { DocumentForm } from "@/components/dashboard/document-form"
import { Header } from "@/components/dashboard/header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import type { DocumentEntityType, DocumentRecord, DocumentReferences } from "@/lib/documents/types"

type Item = DocumentRecord & { typeLabel: string; linkedLabel: string }

const PAGE_SIZE = 10
const UNLINKED_CATEGORY = "__NON_CLASSE__"

const CATEGORY_META: Record<DocumentEntityType, { code: string; shortLabel: string; label: string }> = {
  ENTITE: { code: "01", shortLabel: "Gouvernance", label: "Gouvernance & entités" },
  COMPETITION: { code: "02", shortLabel: "Compétitions", label: "Compétitions" },
  EQUIPE_NATIONALE: { code: "03", shortLabel: "Équipes nationales", label: "Équipes nationales" },
  FEDERATION: { code: "04", shortLabel: "Fédérations", label: "Fédérations" },
  ACTIVITE: { code: "05", shortLabel: "Activités", label: "Activités" },
  OFFICIEL: { code: "06", shortLabel: "Officiels", label: "Officiels" },
}

const formatSize = (value: string) => {
  const bytes = Number(value)
  if (!Number.isFinite(bytes) || bytes <= 0) return "Non renseigné"
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} Mo` : `${Math.ceil(bytes / 1024)} Ko`
}

export default function DocumentsClient({
  items,
  references,
  canEdit,
  initialCreate = false,
}: {
  items: Item[]
  references: DocumentReferences
  canEdit: boolean
  initialCreate?: boolean
}) {
  const [typeFilter, setTypeFilter] = useState("TOUS")
  const [entityTypeFilter, setEntityTypeFilter] = useState("TOUS")
  const [fileFilter, setFileFilter] = useState<"TOUS" | "DISPONIBLE" | "MANQUANT">("TOUS")
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [createOpen, setCreateOpen] = useState(initialCreate)

  const documentTypes = useMemo(
    () =>
      references.hasDocumentTypeReferential
        ? references.documentTypes
        : [
            ...new Map(
              items
                .filter((item) => item.id_type_document)
                .map((item) => [item.id_type_document, { id: item.id_type_document, label: item.typeLabel }]),
            ).values(),
          ],
    [items, references.documentTypes, references.hasDocumentTypeReferential],
  )

  const storage = items.reduce((sum, item) => sum + (Number(item.taille) || 0), 0)
  const linked = items.filter((item) => item.type_entite_liee && item.id_entite_liee).length
  const unlinked = items.length - linked
  const availableFiles = items.filter((item) => Boolean(item.drive_document_id)).length
  const missingFiles = items.length - availableFiles

  // Catégories et sous-catégories construites depuis les rattachements réels de 06_DOCUMENTS
  const categories = useMemo(() => {
    const orderedKeys: string[] = [
      "ENTITE",
      "COMPETITION",
      "EQUIPE_NATIONALE",
      "FEDERATION",
      "ACTIVITE",
      "OFFICIEL",
      UNLINKED_CATEGORY,
    ]

    return orderedKeys.map((key, index) => {
      const isUnlinked = key === UNLINKED_CATEGORY
      const meta = isUnlinked ? null : CATEGORY_META[key as DocumentEntityType]
      const code = isUnlinked ? "07" : meta?.code || String(index + 1).padStart(2, "0")
      const label = isUnlinked
        ? "Non classés"
        : meta?.label || references.entityTypes.find((item) => item.id === key)?.label || key
      const shortLabel = isUnlinked ? "Non classés" : meta?.shortLabel || label

      const categoryItems = items.filter((item) =>
        isUnlinked ? !item.type_entite_liee : item.type_entite_liee === key,
      )
      const categoryStorage = categoryItems.reduce((sum, item) => sum + (Number(item.taille) || 0), 0)
      const categoryPdfCount = categoryItems.filter((item) => Boolean(item.drive_document_id)).length
      const categoryMissingCount = categoryItems.length - categoryPdfCount

      const subMap = new Map<string, { id: string; label: string; count: number; storage: number }>()
      for (const item of categoryItems) {
        const tId = item.id_type_document || "__SANS_TYPE__"
        const tLabel = item.typeLabel || "Sans type"
        const itemBytes = Number(item.taille) || 0
        const prev = subMap.get(tId)
        if (prev) {
          prev.count += 1
          prev.storage += itemBytes
        } else {
          subMap.set(tId, { id: tId, label: tLabel, count: 1, storage: itemBytes })
        }
      }
      const children = [...subMap.values()].sort((a, b) => a.label.localeCompare(b.label, "fr"))

      return {
        key,
        code,
        shortLabel,
        label,
        count: categoryItems.length,
        storage: categoryStorage,
        pdfCount: categoryPdfCount,
        missingCount: categoryMissingCount,
        children,
        alignRight: index >= 4,
      }
    })
  }, [items, references.entityTypes])

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const matchesType = typeFilter === "TOUS" || item.id_type_document === typeFilter
      const matchesEntity =
        entityTypeFilter === "TOUS" ||
        (entityTypeFilter === UNLINKED_CATEGORY
          ? !item.type_entite_liee
          : item.type_entite_liee === entityTypeFilter)
      const matchesFile =
        fileFilter === "TOUS" ||
        (fileFilter === "DISPONIBLE" ? Boolean(item.drive_document_id) : !item.drive_document_id)
      return matchesType && matchesEntity && matchesFile
    })
  }, [items, typeFilter, entityTypeFilter, fileFilter])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const filteredStorage = filtered.reduce((sum, item) => sum + (Number(item.taille) || 0), 0)

  function resetAllFilters() {
    setTypeFilter("TOUS")
    setEntityTypeFilter("TOUS")
    setFileFilter("TOUS")
    setHoveredCategory(null)
    setPage(1)
  }

  const hasActiveFilters = typeFilter !== "TOUS" || entityTypeFilter !== "TOUS" || fileFilter !== "TOUS"

  const detail = (item: Item) => (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button asChild variant="ghost" size="icon" className="h-8 w-8">
            <Link
              href={`/dashboard/documents/${item.id_document}`}
              aria-label={`Voir les détails de ${item.nom_document}`}
            >
              <Eye className="h-4 w-4" />
            </Link>
          </Button>
        </TooltipTrigger>
        <TooltipContent>Voir les détails</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )

  const pageNumbers = useMemo(() => {
    const start = Math.max(1, currentPage - 1)
    const end = Math.min(pageCount, start + 2)
    const list: number[] = []
    for (let i = Math.max(1, end - 2); i <= end; i += 1) list.push(i)
    return list
  }, [currentPage, pageCount])

  return (
    <div className="min-h-screen min-w-0">
      <Header title="Documents" subtitle="Catégories, classement et pièces documentaires" />
      <main className="min-w-0 space-y-4 p-4 md:p-6">
        {/* 1. Barre d'action principale harmonisée */}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {hasActiveFilters && (
            <Button type="button" size="sm" variant="outline" onClick={resetAllFilters}>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Réinitialiser
            </Button>
          )}
          {canEdit&&<Button onClick={()=>setCreateOpen(true)}><Plus className="mr-2 h-4 w-4"/>Nouveau document</Button>}
        </div>

        {/* 2. Bande horizontale Catégories — hauteur fixe, détails et sous-catégories en survol flottant */}
        <nav
          aria-label="Catégories de documents"
          className="rounded-xl border border-border/80 bg-[#081d33]/90 px-3 py-2"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <FolderTree className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Catégories
            </span>

            {/* Pilule Toutes les catégories avec synthèse au survol */}
            <div
              className="relative"
              onMouseEnter={() => setHoveredCategory("TOUS")}
              onMouseLeave={() => setHoveredCategory((current) => (current === "TOUS" ? null : current))}
              onFocus={() => setHoveredCategory("TOUS")}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                  setHoveredCategory((current) => (current === "TOUS" ? null : current))
                }
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setEntityTypeFilter("TOUS")
                  setTypeFilter("TOUS")
                  setHoveredCategory(null)
                  setPage(1)
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                  entityTypeFilter === "TOUS" && typeFilter === "TOUS"
                    ? "border-primary/80 bg-primary/15 font-semibold text-primary"
                    : "border-border/60 bg-[#0c2742]/60 text-foreground/85 hover:border-border hover:bg-[#102d49]"
                }`}
              >
                <span>Toutes</span>
                <span className="rounded bg-background/40 px-1.5 py-0.5 font-mono text-[10px] tabular-nums opacity-90">
                  {items.length}
                </span>
              </button>

              {hoveredCategory === "TOUS" && (
                <div className="absolute left-0 top-full z-30 w-72 pt-2 sm:w-80">
                  <div className="rounded-xl border border-border bg-[#071a2e] p-3.5 shadow-[0_18px_40px_rgba(0,0,0,0.55)]">
                    <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2">
                      <span className="text-xs font-semibold text-foreground">Toutes les catégories</span>
                      <span className="font-mono text-[11px] text-primary tabular-nums">{items.length} docs</span>
                    </div>
                    <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
                      <div className="rounded-lg border border-border/60 bg-[#0b233d]/80 px-2.5 py-1.5">
                        <p className="text-muted-foreground">Catégories / types</p>
                        <p className="mt-0.5 font-semibold text-foreground tabular-nums">
                          {categories.length} cat. · {documentTypes.length} types
                        </p>
                      </div>
                      <div className="rounded-lg border border-border/60 bg-[#0b233d]/80 px-2.5 py-1.5">
                        <p className="text-muted-foreground">Volume total</p>
                        <p className="mt-0.5 font-semibold text-foreground tabular-nums">
                          {formatSize(String(storage))}
                        </p>
                      </div>
                      <div className="rounded-lg border border-border/60 bg-[#0b233d]/80 px-2.5 py-1.5">
                        <p className="text-muted-foreground">Pièces PDF</p>
                        <p className="mt-0.5 font-semibold text-emerald-300 tabular-nums">
                          {availableFiles} disponibles
                        </p>
                      </div>
                      <div className="rounded-lg border border-border/60 bg-[#0b233d]/80 px-2.5 py-1.5">
                        <p className="text-muted-foreground">À compléter</p>
                        <p className="mt-0.5 font-semibold text-rose-300 tabular-nums">
                          {missingFiles} sans PDF · {unlinked} non classés
                        </p>
                      </div>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-border/60 pt-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          setEntityTypeFilter(UNLINKED_CATEGORY)
                          setTypeFilter("TOUS")
                          setFileFilter("TOUS")
                          setHoveredCategory(null)
                          setPage(1)
                        }}
                        className="text-sky-400 hover:underline"
                      >
                        Non classés ({unlinked})
                      </button>
                      <span className="text-muted-foreground" aria-hidden="true">
                        ·
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setFileFilter("MANQUANT")
                          setEntityTypeFilter("TOUS")
                          setTypeFilter("TOUS")
                          setHoveredCategory(null)
                          setPage(1)
                        }}
                        className="text-sky-400 hover:underline"
                      >
                        Sans PDF ({missingFiles})
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Pilules par catégorie avec arborescence des sous-catégories au survol */}
            {categories.map((node) => {
              const isSelected = entityTypeFilter === node.key
              const isOpen = hoveredCategory === node.key
              return (
                <div
                  key={node.key}
                  className="relative"
                  onMouseEnter={() => setHoveredCategory(node.key)}
                  onMouseLeave={() => setHoveredCategory((current) => (current === node.key ? null : current))}
                  onFocus={() => setHoveredCategory(node.key)}
                  onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                      setHoveredCategory((current) => (current === node.key ? null : current))
                    }
                  }}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => {
                      setEntityTypeFilter(node.key)
                      setTypeFilter("TOUS")
                      setHoveredCategory(null)
                      setPage(1)
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                      isSelected
                        ? "border-primary/80 bg-primary/15 font-semibold text-primary"
                        : "border-border/60 bg-[#0c2742]/60 text-foreground/85 hover:border-border hover:bg-[#102d49]"
                    }`}
                  >
                    <span className="font-mono text-[10px] opacity-70">{node.code}</span>
                    <span>{node.shortLabel}</span>
                    <span className="rounded bg-background/40 px-1.5 py-0.5 font-mono text-[10px] tabular-nums opacity-90">
                      {node.count}
                    </span>
                    {node.children.length > 0 && (
                      <ChevronDown className="h-3 w-3 opacity-60" aria-hidden="true" />
                    )}
                  </button>

                  {isOpen && (
                    <div
                      className={`absolute top-full z-30 w-72 pt-2 sm:w-80 ${
                        node.alignRight ? "right-0" : "left-0"
                      }`}
                    >
                      <div className="rounded-xl border border-border bg-[#071a2e] p-3.5 shadow-[0_18px_40px_rgba(0,0,0,0.55)]">
                        {/* En-tête catégorie */}
                        <div className="flex items-start justify-between gap-2 border-b border-border/60 pb-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-foreground">
                              <span className="mr-1.5 font-mono text-primary">{node.code}</span>
                              {node.label}
                            </p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                              {node.count} document{node.count > 1 ? "s" : ""} · {formatSize(String(node.storage))}
                            </p>
                          </div>
                          <div className="shrink-0 text-right text-[10px] tabular-nums">
                            <p className="text-emerald-300">{node.pdfCount} PDF</p>
                            {node.missingCount > 0 && (
                              <p className="text-rose-300">{node.missingCount} manquant{node.missingCount > 1 ? "s" : ""}</p>
                            )}
                          </div>
                        </div>

                        {/* Sous-catégories (types de documents de cette catégorie) */}
                        {node.children.length > 0 ? (
                          <div className="mt-2 max-h-56 space-y-0.5 overflow-y-auto pr-0.5">
                            {node.children.map((child, idx) => {
                              const childActive = isSelected && typeFilter === child.id
                              return (
                                <button
                                  key={child.id}
                                  type="button"
                                  onClick={() => {
                                    setEntityTypeFilter(node.key)
                                    setTypeFilter(child.id === "__SANS_TYPE__" ? "TOUS" : child.id)
                                    setHoveredCategory(null)
                                    setPage(1)
                                  }}
                                  className={`flex w-full items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-left text-[11px] transition-colors ${
                                    childActive
                                      ? "border-primary/80 bg-primary/15 font-semibold text-primary"
                                      : "border-transparent text-foreground/85 hover:bg-[#102d49]"
                                  }`}
                                >
                                  <span className="min-w-0 break-words">
                                    <span className="mr-1.5 font-mono text-[10px] opacity-70">
                                      {node.code}.{idx + 1}
                                    </span>
                                    {child.label}
                                  </span>
                                  <span className="shrink-0 font-mono text-[10px] text-muted-foreground tabular-nums">
                                    {child.count} · {formatSize(String(child.storage))}
                                  </span>
                                </button>
                              )
                            })}
                          </div>
                        ) : (
                          <p className="mt-2.5 text-[11px] text-muted-foreground">
                            Aucun document classé dans cette catégorie.
                          </p>
                        )}

                        {/* Action rapide sur la catégorie entière */}
                        <div className="mt-2.5 flex items-center justify-between border-t border-border/60 pt-2 text-[11px]">
                          <span className="text-muted-foreground">
                            {node.children.length} type{node.children.length > 1 ? "s" : ""}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEntityTypeFilter(node.key)
                              setTypeFilter("TOUS")
                              setHoveredCategory(null)
                              setPage(1)
                            }}
                            className="font-medium text-sky-400 hover:underline"
                          >
                            Voir toute la catégorie →
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </nav>

        {/* 4. Tableau pleine largeur harmonisé */}
        <Card className="min-w-0 overflow-hidden border-border/80 bg-[#0b233d]">
          <CardContent className="p-0">
            {/* Tableau desktop sans colonne Cote et avec nom complet lisible */}
            <div className="hidden lg:block">
              <Table className="w-full table-fixed">
                <TableHeader>
                  <TableRow className="border-border/70 hover:bg-transparent">
                    <TableHead className="w-[44%] text-[11px] uppercase tracking-wider text-muted-foreground">
                      Contenu
                    </TableHead>
                    <TableHead className="w-[14%] text-[11px] uppercase tracking-wider text-muted-foreground">
                      Type
                    </TableHead>
                    <TableHead className="w-[18%] text-[11px] uppercase tracking-wider text-muted-foreground">
                      Rattachement
                    </TableHead>
                    <TableHead>Taille</TableHead>
                    <TableHead className="w-[9%] text-[11px] uppercase tracking-wider text-muted-foreground">
                      Pièce
                    </TableHead>
                    <TableHead className="w-[7%] text-right text-[11px] uppercase tracking-wider text-muted-foreground">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((item) => {
                    const hasFile = Boolean(item.drive_document_id)
                    return (
                      <TableRow
                        key={item.id_document}
                        className="border-border/60 transition-colors hover:bg-[#102d49]/80"
                      >
                        <TableCell className="whitespace-normal py-2.5">
                          <Link
                            href={`/dashboard/documents/${item.id_document}`}
                            className="block break-words text-sm font-medium leading-snug text-foreground hover:text-primary hover:underline"
                          >
                            {item.nom_document || "Non renseigné"}
                          </Link>
                          {item.note && (
                            <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">{item.note}</p>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-normal py-2.5 text-xs text-foreground/90">
                          {item.typeLabel || "Non renseigné"}
                        </TableCell>
                        <TableCell className="whitespace-normal py-2.5 text-xs text-muted-foreground">
                          {item.type_entite_liee
                            ? item.linkedLabel || item.id_entite_liee || item.type_entite_liee
                            : "Non classé"}
                        </TableCell>
                        <TableCell className="whitespace-nowrap py-2.5 text-xs tabular-nums text-foreground/90">
                          {formatSize(item.taille)}
                        </TableCell>
                        <TableCell className="py-2.5">
                          <Badge
                            variant="outline"
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              hasFile
                                ? "border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
                                : "border-rose-500/40 bg-rose-500/15 text-rose-300"
                            }`}
                          >
                            {hasFile ? "Disponible" : "Manquant"}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-2.5 text-right">
                          <div className="flex items-center justify-end gap-0.5">
                            {detail(item)}
                            {hasFile && (
                              <Button asChild variant="ghost" size="icon" className="h-8 w-8">
                                <a
                                  href={`/api/documents/${encodeURIComponent(item.id_document)}/download`}
                                  aria-label={`Télécharger ${item.nom_document}`}
                                  title="Télécharger le PDF"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                </a>
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                  {!visible.length && (
                    <TableRow>
                      <TableCell colSpan={6} className="h-24 text-center text-sm text-muted-foreground">
                        Aucun document trouvé.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Cartes responsive mobile / tablette */}
            <div className="grid min-w-0 gap-3 p-3 sm:grid-cols-2 lg:hidden">
              {visible.map((item) => {
                const hasFile = Boolean(item.drive_document_id)
                return (
                  <article
                    key={item.id_document}
                    className="min-w-0 rounded-xl border border-border/70 bg-[#082038]/80 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="break-words text-sm font-semibold leading-snug text-foreground">
                          {item.nom_document || "Non renseigné"}
                        </p>
                      </div>
                      {detail(item)}
                    </div>
                    <div className="mt-2 space-y-1.5 text-xs">
                      <p className="text-foreground/90">{item.typeLabel || "Non renseigné"}</p>
                      <p className="break-words text-muted-foreground">
                        {item.linkedLabel || item.id_entite_liee || "Non classé"}
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="tabular-nums text-muted-foreground">{formatSize(item.taille)}</span>
                        <Badge
                          variant="outline"
                          className={`rounded-full text-[11px] ${
                            hasFile
                              ? "border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
                              : "border-rose-500/40 bg-rose-500/15 text-rose-300"
                          }`}
                        >
                          {hasFile ? "Disponible" : "Manquant"}
                        </Badge>
                      </div>
                    </div>
                  </article>
                )
              })}
              {!visible.length && (
                <p className="py-10 text-center text-sm text-muted-foreground sm:col-span-2">
                  Aucun document trouvé.
                </p>
              )}
            </div>

            {/* Pied de tableau avec total, stockage et pagination */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 px-4 py-3 text-xs text-muted-foreground">
              <span>
                {filtered.length} document{filtered.length > 1 ? "s" : ""} · Stockage : {formatSize(String(filteredStorage))}
              </span>
              {pageCount > 1 && (
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    disabled={currentPage === 1}
                    onClick={() => setPage(currentPage - 1)}
                    aria-label="Page précédente"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </Button>
                  {pageNumbers.map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setPage(num)}
                      className={`h-7 min-w-7 rounded-md px-2 text-xs font-medium transition-colors ${
                        num === currentPage
                          ? "bg-accent text-accent-foreground"
                          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    disabled={currentPage === pageCount}
                    onClick={() => setPage(currentPage + 1)}
                    aria-label="Page suivante"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </main>

      <Sheet open={createOpen} onOpenChange={setCreateOpen}>
        <SheetContent className="flex w-full flex-col overflow-hidden p-0 sm:max-w-2xl">
          <SheetHeader className="border-b border-border/80 px-5 py-4">
            <SheetTitle>Nouveau document</SheetTitle>
            <SheetDescription>
              Identifiez le document, sa catégorie de rattachement et joignez le fichier PDF.
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-5 py-4">
            <DocumentForm references={references} onCancel={() => setCreateOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
