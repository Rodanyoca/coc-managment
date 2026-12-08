"use client"

import { apiFetch } from "@/lib/api/client"
import { CalendarRange, ChevronDown, ChevronRight, MapPin, Pencil, Plus } from "lucide-react"
import { Fragment, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { formatDateFr } from "@/lib/competitions/format"
import type {
  AthleteSelection,
  CampaignReferences,
  NationalTeamCampaign,
  NationalTeamMember,
} from "@/lib/equipes-nationales/types"
import { campaignStatusBadgeClass, formatShortDateFr } from "@/lib/equipes-nationales/ui-helpers"
import { countCampaignAssignments } from "@/lib/equipes-nationales/campaign-counts"

const NONE = "__NONE__"

const empty = {
  nom_campagne: "",
  date_debut: "",
  date_fin: "",
  lieu: "",
  objectif: "",
  id_statut_campagne: "PLANIFIEE",
  observation: "",
  id_discipline: "",
  id_categorie_age: "",
  id_sexe: "",
}

export function NationalTeamCampaigns({
  teamId,
  delegationSeasonLabel,
  delegationSportIds,
  delegationRosterCount = 0,
  athleteAssignments = [],
  staffAssignments = [],
  initialRows,
  references,
  canEdit,
  onRowsChange,
}: {
  teamId: string
  delegationSeasonLabel?: string
  delegationSportIds?: string[]
  delegationRosterCount?: number
  athleteAssignments?: AthleteSelection[]
  staffAssignments?: NationalTeamMember[]
  initialRows: NationalTeamCampaign[]
  references: CampaignReferences
  canEdit: boolean
  onRowsChange?: (rows: NationalTeamCampaign[]) => void
}) {
  const router = useRouter()
  const [rows, setRows] = useState(initialRows)
  const [expandedId, setExpandedId] = useState<string>(initialRows[0]?.id_campagne || "")
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState("")
  const [editingHadLieu, setEditingHadLieu] = useState(true)
  const [form, setForm] = useState(empty)
  const [submitError, setSubmitError] = useState("")
  const [attemptedSubmit, setAttemptedSubmit] = useState(false)
  const [saving, setSaving] = useState(false)
  const inFlightRef = useRef(false)

  const chronologicalRows = useMemo(
    () =>
      [...rows].sort(
        (a, b) =>
          (a.date_debut || "9999-12-31").localeCompare(b.date_debut || "9999-12-31") ||
          a.nom_campagne.localeCompare(b.nom_campagne, "fr", { sensitivity: "base" }),
      ),
    [rows],
  )

  const assignmentCounts = useMemo(
    () => countCampaignAssignments(rows, athleteAssignments, staffAssignments),
    [rows, athleteAssignments, staffAssignments],
  )

  const disciplineOptions = useMemo(() => {
    const all = references.disciplines || []
    if (!delegationSportIds?.length) return all
    const sportSet = new Set(delegationSportIds)
    const scoped = all.filter((item) => !item.parentId || sportSet.has(item.parentId))
    return scoped.length ? scoped : all
  }, [references.disciplines, delegationSportIds])

  const ageCategoryOptions = useMemo(() => {
    const all = references.ageCategories || []
    if (!form.id_discipline && !delegationSportIds?.length) return all
    const sportSet = new Set(delegationSportIds || [])
    const scoped = all.filter(
      (item) =>
        !item.parentId ||
        (form.id_discipline && item.parentId === form.id_discipline) ||
        sportSet.has(item.parentId),
    )
    return scoped.length ? scoped : all
  }, [references.ageCategories, form.id_discipline, delegationSportIds])

  const labelOf = (items: { id: string; label: string }[] | undefined, id: string) =>
    items?.find((item) => item.id === id)?.label || id

  function show(row?: NationalTeamCampaign) {
    setEditing(row?.id_campagne || "")
    setEditingHadLieu(row ? Boolean(row.lieu) : true)
    setSubmitError("")
    setAttemptedSubmit(false)
    setForm(
      row
        ? {
            nom_campagne: row.nom_campagne,
            date_debut: row.date_debut,
            date_fin: row.date_fin,
            lieu: row.lieu || "",
            objectif: row.objectif,
            id_statut_campagne: row.id_statut_campagne,
            observation: row.observation,
            id_discipline: row.id_discipline || "",
            id_categorie_age: row.id_categorie_age || "",
            id_sexe: row.id_sexe || "",
          }
        : empty,
    )
    setOpen(true)
  }

  const lieuRequired = !editing || editingHadLieu
  const dateRangeInvalid = Boolean(form.date_debut && form.date_fin && form.date_fin < form.date_debut)

  async function save() {
    setAttemptedSubmit(true)
    setSubmitError("")
    if (!form.nom_campagne.trim() || !form.date_debut || !form.date_fin || !form.id_statut_campagne) {
      setSubmitError("L’intitulé, les dates de début et de fin ainsi que le statut sont obligatoires.")
      return
    }
    if (lieuRequired && !form.lieu.trim()) {
      setSubmitError("Le lieu de la campagne est obligatoire.")
      return
    }
    if (dateRangeInvalid) {
      setSubmitError("La date de fin doit être postérieure ou égale à la date de début.")
      return
    }
    if (inFlightRef.current) return
    inFlightRef.current = true
    setSaving(true)
    try {
      const response = await apiFetch(`/api/equipes-nationales/${encodeURIComponent(teamId)}/campagnes`, {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editing, row: form }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.message || result.error || "Enregistrement impossible.")
      const nextRows = editing
        ? rows.map((row) => (row.id_campagne === editing ? result.row : row))
        : [...rows, result.row]
      setRows(nextRows)
      onRowsChange?.(nextRows)
      setOpen(false)
      toast.success(editing ? "Campagne modifiée." : "Campagne créée.")
      router.refresh()
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      setSubmitError(message)
      toast.error(message)
    } finally {
      inFlightRef.current = false
      setSaving(false)
    }
  }

  return (
    <>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CalendarRange className="h-4 w-4 text-primary" aria-hidden="true" />
            <div>
              <h3 className="text-base font-semibold tracking-tight text-foreground">02 - Campagnes de la délégation</h3>
              <p className="text-xs text-muted-foreground">
                Préparations, stages, déplacements et opérations. Les dates de préparation peuvent précéder la compétition.
              </p>
            </div>
          </div>
          {canEdit && (
            <Button disabled={!references.statuses.length} onClick={() => show()}>
              <Plus className="mr-2 h-4 w-4" />
              Ajouter une campagne
            </Button>
          )}
        </div>

        {/* Tableau campagnes style DA Panneau 2 avec jauge de couverture + détail dépliable */}
        <div className="min-w-0 overflow-hidden rounded-xl border border-border/80 bg-[#082038]/60">
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="border-border/70 hover:bg-transparent">
                  <TableHead className="text-[11px] uppercase tracking-wider text-muted-foreground">Campagne</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wider text-muted-foreground">Période</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wider text-muted-foreground">Lieu</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wider text-muted-foreground">Affectés</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wider text-muted-foreground">Couverture</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wider text-muted-foreground">Statut</TableHead>
                  {canEdit && (
                    <TableHead className="w-20 text-right text-[11px] uppercase tracking-wider text-muted-foreground">
                      Actions
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {chronologicalRows.map((row) => {
                  const counts = assignmentCounts.get(row.id_campagne) || { athletes: 0, staff: 0, total: 0 }
                  const denominator = Math.max(delegationRosterCount, counts.total)
                  const ratio = denominator > 0 ? Math.min(100, Math.round((counts.total / denominator) * 100)) : 0
                  const barColor = ratio >= 100 ? "bg-emerald-400" : ratio > 0 ? "bg-primary" : "bg-muted-foreground/30"
                  const isExpanded = expandedId === row.id_campagne
                  const statusText =
                    references.statuses.find((x) => x.id === row.id_statut_campagne)?.label ||
                    row.id_statut_campagne ||
                    "Non renseigné"
                  return (
                    <Fragment key={row.id_campagne}>
                      <TableRow className="border-border/60 hover:bg-[#102d49]/70">
                        <TableCell className="max-w-60 whitespace-normal">
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? "" : row.id_campagne)}
                            className="flex items-start gap-2 text-left"
                            aria-expanded={isExpanded}
                          >
                            {isExpanded ? (
                              <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                            ) : (
                              <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                            )}
                            <div className="min-w-0">
                              <p className="break-words text-sm font-medium text-foreground">{row.nom_campagne}</p>
                              <p className="font-mono text-[11px] text-muted-foreground">{row.id_campagne}</p>
                            </div>
                          </button>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs tabular-nums text-foreground/90">
                          {row.date_debut ? formatShortDateFr(row.date_debut) : "—"} —{" "}
                          {row.date_fin ? formatDateFr(row.date_fin) : "—"}
                        </TableCell>
                        <TableCell className="max-w-44 whitespace-normal text-sm text-foreground/90">
                          {row.lieu || "—"}
                        </TableCell>
                        <TableCell className="text-sm font-semibold tabular-nums">{counts.total}</TableCell>
                        <TableCell className="w-40">
                          <div className="flex items-center gap-2.5">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-border/60">
                              <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${ratio}%` }} />
                            </div>
                            <span className="text-xs tabular-nums text-muted-foreground">
                              {counts.total}/{delegationRosterCount}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${campaignStatusBadgeClass(
                              row.id_statut_campagne,
                            )}`}
                          >
                            {statusText}
                          </Badge>
                        </TableCell>
                        {canEdit && (
                          <TableCell className="text-right">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => show(row)}
                              aria-label={`Modifier ${row.nom_campagne}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                      {isExpanded && (
                        <TableRow className="border-border/60 bg-[#06182c]/70 hover:bg-[#06182c]/70">
                          <TableCell colSpan={canEdit ? 7 : 6} className="py-3">
                            <div className="flex flex-wrap items-center justify-between gap-3 pl-6 text-xs">
                              <div className="flex flex-wrap items-center gap-3">
                                <span className="font-medium text-foreground">
                                  Affectations ({counts.total})
                                </span>
                                <span className="text-muted-foreground">
                                  {counts.athletes} athlète{counts.athletes > 1 ? "s" : ""} · {counts.staff} encadrant
                                  {counts.staff > 1 ? "s" : ""}
                                </span>
                                {row.id_discipline && (
                                  <Badge variant="secondary" className="text-[11px] font-normal">
                                    {labelOf(references.disciplines, row.id_discipline)}
                                  </Badge>
                                )}
                                {row.id_categorie_age && (
                                  <Badge variant="secondary" className="text-[11px] font-normal">
                                    {labelOf(references.ageCategories, row.id_categorie_age)}
                                  </Badge>
                                )}
                                {row.id_sexe && (
                                  <Badge variant="secondary" className="text-[11px] font-normal">
                                    {labelOf(references.sexes, row.id_sexe)}
                                  </Badge>
                                )}
                                {row.objectif && <span className="text-muted-foreground">— {row.objectif}</span>}
                              </div>
                              <a
                                href="#mobilisations"
                                className="font-medium text-sky-400 transition-colors hover:text-sky-300"
                              >
                                Voir les affectations →
                              </a>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  )
                })}
                {!chronologicalRows.length && (
                  <TableRow>
                    <TableCell colSpan={canEdit ? 7 : 6} className="h-24 text-center text-sm text-muted-foreground">
                      Aucune campagne enregistrée pour cette délégation.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          <div className="grid gap-3 p-3 sm:grid-cols-2 md:hidden">
            {chronologicalRows.map((row) => {
              const counts = assignmentCounts.get(row.id_campagne) || { athletes: 0, staff: 0, total: 0 }
              const statusText =
                references.statuses.find((x) => x.id === row.id_statut_campagne)?.label ||
                row.id_statut_campagne ||
                "Non renseigné"
              return (
                <article key={row.id_campagne} className="space-y-2.5 rounded-lg border border-border/70 bg-card/70 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold">{row.nom_campagne}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">{row.id_campagne}</p>
                    </div>
                    {canEdit && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => show(row)}
                        aria-label={`Modifier ${row.nom_campagne}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant="outline"
                      className={`rounded-full text-xs ${campaignStatusBadgeClass(row.id_statut_campagne)}`}
                    >
                      {statusText}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {counts.athletes} athlète(s) · {counts.staff} encadrant(s)
                    </span>
                  </div>
                  <p className="text-xs text-foreground/90">
                    {row.date_debut ? formatDateFr(row.date_debut) : "—"} —{" "}
                    {row.date_fin ? formatDateFr(row.date_fin) : "—"}
                  </p>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{row.lieu || "Lieu non renseigné"}</span>
                  </p>
                </article>
              )
            })}
            {!chronologicalRows.length && (
              <p className="py-8 text-center text-sm text-muted-foreground sm:col-span-2">
                Aucune campagne enregistrée pour cette délégation.
              </p>
            )}
          </div>
        </div>
      </div>

      <Sheet
        open={open}
        onOpenChange={(nextOpen) => {
          if (!saving) setOpen(nextOpen)
        }}
      >
        <SheetContent className="flex w-full flex-col overflow-hidden p-0 sm:max-w-xl" closeDisabled={saving}>
          <SheetHeader className="border-b border-border/80 px-5 py-4">
            <SheetTitle>{editing ? "Modifier la campagne" : "Ajouter une campagne"}</SheetTitle>
            <SheetDescription>
              Une campagne hérite automatiquement de la saison de la délégation et n’affecte automatiquement aucun
              participant.
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-5 overflow-y-auto px-5 pb-6 pt-4">
            {submitError && (
              <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                {submitError}
              </div>
            )}

            <section className="space-y-4 rounded-xl border border-border/70 bg-card/60 p-4">
              <h4 className="text-sm font-semibold">1. Objet</h4>
              <Field label="Intitulé de la campagne *">
                <Input
                  value={form.nom_campagne}
                  onChange={(e) => setForm({ ...form, nom_campagne: e.target.value })}
                  placeholder="Ex. Stage préparatoire Kinshasa"
                  aria-invalid={attemptedSubmit && !form.nom_campagne.trim()}
                />
                {attemptedSubmit && !form.nom_campagne.trim() && (
                  <p className="text-xs text-destructive">L’intitulé est obligatoire.</p>
                )}
              </Field>
              <Field label="Objectif">
                <Textarea
                  value={form.objectif}
                  onChange={(e) => setForm({ ...form, objectif: e.target.value })}
                  placeholder="Objectif sportif, préparatoire ou logistique visé…"
                />
              </Field>
              <Field label="Statut *">
                <Select value={form.id_statut_campagne} onValueChange={(v) => setForm({ ...form, id_statut_campagne: v })}>
                  <SelectTrigger aria-label="Statut de campagne">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {references.statuses.map((x) => (
                      <SelectItem key={x.id} value={x.id}>
                        {x.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </section>

            <section className="space-y-4 rounded-xl border border-border/70 bg-card/60 p-4">
              <h4 className="text-sm font-semibold">2. Période et lieu</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Date de début *">
                  <Input
                    type="date"
                    value={form.date_debut}
                    onChange={(e) => setForm({ ...form, date_debut: e.target.value })}
                    aria-invalid={attemptedSubmit && !form.date_debut}
                  />
                </Field>
                <Field label="Date de fin *">
                  <Input
                    type="date"
                    min={form.date_debut || undefined}
                    value={form.date_fin}
                    onChange={(e) => setForm({ ...form, date_fin: e.target.value })}
                    aria-invalid={Boolean(dateRangeInvalid || (attemptedSubmit && !form.date_fin))}
                  />
                </Field>
              </div>
              {dateRangeInvalid && (
                <p className="text-xs text-destructive">
                  La date de fin doit être postérieure ou égale à la date de début.
                </p>
              )}
              <Field label={lieuRequired ? "Lieu *" : "Lieu (non renseigné historiquement)"}>
                <Input
                  value={form.lieu}
                  onChange={(e) => setForm({ ...form, lieu: e.target.value })}
                  placeholder="Ex. Kinshasa, Stade des Martyrs"
                  aria-invalid={attemptedSubmit && lieuRequired && !form.lieu.trim()}
                />
                {attemptedSubmit && lieuRequired && !form.lieu.trim() && (
                  <p className="text-xs text-destructive">Le lieu de la campagne est obligatoire.</p>
                )}
              </Field>
              <p className="text-xs text-muted-foreground">
                Les dates d’une campagne de préparation peuvent précéder la date de début de la compétition.
              </p>
            </section>

            <section className="space-y-4 rounded-xl border border-border/70 bg-card/60 p-4">
              <div>
                <h4 className="text-sm font-semibold">3. Précisions sportives</h4>
                <p className="text-xs text-muted-foreground">
                  La saison est héritée de la délégation ; les précisions sportives ci-dessous sont facultatives.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Saison (héritée de la délégation)">
                  <Input value={delegationSeasonLabel || "Non renseignée"} readOnly className="bg-muted" />
                </Field>

                <Field label="Discipline">
                  <Select
                    value={form.id_discipline || NONE}
                    onValueChange={(v) =>
                      setForm({ ...form, id_discipline: v === NONE ? "" : v, id_categorie_age: "" })
                    }
                  >
                    <SelectTrigger aria-label="Discipline">
                      <SelectValue placeholder="Non renseignée" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>Non renseignée</SelectItem>
                      {disciplineOptions.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field label="Catégorie d’âge">
                  <Select
                    value={form.id_categorie_age || NONE}
                    onValueChange={(v) => setForm({ ...form, id_categorie_age: v === NONE ? "" : v })}
                  >
                    <SelectTrigger aria-label="Catégorie d’âge">
                      <SelectValue placeholder="Non renseignée" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>Non renseignée</SelectItem>
                      {ageCategoryOptions.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field label="Sexe">
                  <Select
                    value={form.id_sexe || NONE}
                    onValueChange={(v) => setForm({ ...form, id_sexe: v === NONE ? "" : v })}
                  >
                    <SelectTrigger aria-label="Sexe">
                      <SelectValue placeholder="Non renseigné" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>Non renseigné</SelectItem>
                      {(references.sexes || []).map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
            </section>

            <section className="space-y-4 rounded-xl border border-border/70 bg-card/60 p-4">
              <h4 className="text-sm font-semibold">4. Informations complémentaires</h4>
              <Field label="Observation">
                <Textarea
                  value={form.observation}
                  onChange={(e) => setForm({ ...form, observation: e.target.value })}
                  placeholder="Remarques complémentaires…"
                />
              </Field>
            </section>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border/80 bg-background/95 px-5 py-3.5">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}>
              Annuler
            </Button>
            <Button type="button" disabled={saving || dateRangeInvalid} onClick={save}>
              {saving ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  )
}
