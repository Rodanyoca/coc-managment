"use client"

import { apiFetch } from "@/lib/api/client"
import { ClipboardCheck, Pencil, Plus } from "lucide-react"
import { useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ActorSearchSelect } from "@/components/dashboard/actor-search-select"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { formatDateFr } from "@/lib/competitions/format"
import {
  isActiveSelectionStatus,
  isAthleteActorType,
  type AthleteSelection,
  type NationalTeamCampaign,
  type NationalTeamMember,
  type TeamSelection,
} from "@/lib/equipes-nationales/types"
import {
  avatarTone,
  formatShortDateFr,
  getInitials,
  selectionStatusBadgeClass,
} from "@/lib/equipes-nationales/ui-helpers"

type Option = { id: string; label: string }

const empty = {
  id_campagne: "",
  id_selection_equipe: "",
  id_athlete: "",
  id_poste: "",
  id_categorie_poids: "",
  id_grade_sportif: "",
  date_selection: "",
  id_statut_selection: "SELECTIONNE",
  observation: "",
}

export function CampaignSelections({
  teamId,
  campaigns,
  teamSelections = [],
  staffAssignments = [],
  initialRows,
  references,
  canEdit,
  onRowsChange,
}: {
  teamId: string
  campaigns: NationalTeamCampaign[]
  teamSelections?: TeamSelection[]
  staffAssignments?: NationalTeamMember[]
  initialRows: AthleteSelection[]
  references: { statuses: Option[]; athletes?: Option[] }
  canEdit: boolean
  onRowsChange?: (rows: AthleteSelection[]) => void
}) {
  const router = useRouter()
  const [rows, setRows] = useState(initialRows)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState("")
  const [form, setForm] = useState(empty)
  const [submitError, setSubmitError] = useState("")
  const [attemptedSubmit, setAttemptedSubmit] = useState(false)
  const [saving, setSaving] = useState(false)
  const inFlightRef = useRef(false)

  const campaign = campaigns.find((item) => item.id_campagne === form.id_campagne)

  const chronologicalCampaigns = useMemo(
    () =>
      [...campaigns].sort(
        (a, b) =>
          (a.date_debut || "9999-12-31").localeCompare(b.date_debut || "9999-12-31") ||
          a.nom_campagne.localeCompare(b.nom_campagne, "fr", { sensitivity: "base" }),
      ),
    [campaigns],
  )

  const sortedRows = useMemo(
    () =>
      [...rows].sort((a, b) =>
        (a.athlete_label || a.id_athlete).localeCompare(b.athlete_label || b.id_athlete, "fr", { sensitivity: "base" }),
      ),
    [rows],
  )

  const eligibleTeamSelections = useMemo(
    () =>
      [...teamSelections]
        .filter((item) => isAthleteActorType(item.id_type_acteur) && isActiveSelectionStatus(item.id_statut_selection))
        .sort(
          (a, b) =>
            (a.actor_label || a.id_acteur).localeCompare(b.actor_label || b.id_acteur, "fr", { sensitivity: "base" }) ||
            (b.date_selection || "").localeCompare(a.date_selection || ""),
        ),
    [teamSelections],
  )

  const matrixParticipants = useMemo(
    () =>
      [...teamSelections]
        .filter((item) => isActiveSelectionStatus(item.id_statut_selection))
        .sort((a, b) =>
          (a.actor_label || a.id_acteur).localeCompare(b.actor_label || b.id_acteur, "fr", { sensitivity: "base" }),
        ),
    [teamSelections],
  )

  const athleteOptions = useMemo(
    () =>
      eligibleTeamSelections.map((item) => {
        const fedPart = item.federation_label || (item.id_federation ? item.id_federation : "COC")
        return {
          id: item.id_selection_equipe,
          label: `${item.actor_label || item.id_acteur} · ${fedPart} · ${item.date_selection ? formatDateFr(item.date_selection) : item.id_selection_equipe}`,
        }
      }),
    [eligibleTeamSelections],
  )

  const statusLabel = (id: string) => references.statuses.find((item) => item.id === id)?.label || id || "Non renseigné"

  const show = (row?: AthleteSelection, preset?: { campaignId?: string; selection?: TeamSelection }) => {
    setEditing(row?.id_selection || "")
    setSubmitError("")
    setAttemptedSubmit(false)
    const defaultStatus =
      references.statuses.find((item) => item.id === "SELECTIONNE")?.id || references.statuses[0]?.id || "SELECTIONNE"
    setForm(
      row
        ? {
            ...empty,
            ...row,
          }
        : {
            ...empty,
            id_campagne: preset?.campaignId || chronologicalCampaigns[0]?.id_campagne || "",
            id_selection_equipe: preset?.selection?.id_selection_equipe || "",
            id_athlete: preset?.selection?.id_acteur || "",
            date_selection: new Date().toISOString().slice(0, 10),
            id_statut_selection: defaultStatus,
          },
    )
    setOpen(true)
  }

  function handleTeamSelectionChange(selectionId: string) {
    const picked = eligibleTeamSelections.find((item) => item.id_selection_equipe === selectionId)
    setForm((current) => ({
      ...current,
      id_selection_equipe: selectionId,
      id_athlete: picked?.id_acteur || "",
    }))
  }

  function matrixCellFor(participant: TeamSelection, campId: string) {
    if (isAthleteActorType(participant.id_type_acteur)) {
      const found = rows.find(
        (item) =>
          item.id_campagne === campId &&
          (item.id_selection_equipe === participant.id_selection_equipe || item.id_athlete === participant.id_acteur),
      )
      if (!found) return { kind: "FREE" as const, label: "Libre", row: undefined }
      const st = found.id_statut_selection.toUpperCase()
      if (st === "SELECTIONNE") return { kind: "ASSIGNED" as const, label: "Affecté", row: found }
      if (st === "PRESELECTIONNE") return { kind: "PRE" as const, label: "Présélectionné", row: found }
      if (st === "REMPLACANT") return { kind: "SUB" as const, label: "Remplaçant", row: found }
      return { kind: "OUT" as const, label: statusLabel(st), row: found }
    }
    const staffFound = staffAssignments.find(
      (item) =>
        item.id_campagne === campId &&
        (item.id_selection_equipe === participant.id_selection_equipe || item.id_acteur_coc === participant.id_acteur),
    )
    if (staffFound) return { kind: "ASSIGNED" as const, label: "Affecté", row: undefined }
    return { kind: "FREE" as const, label: "Libre", row: undefined }
  }

  async function save() {
    setAttemptedSubmit(true)
    setSubmitError("")
    const missingAthleteSelection = !editing && !form.id_selection_equipe
    if (!form.id_campagne || missingAthleteSelection || !form.id_statut_selection || !form.date_selection) {
      setSubmitError("La campagne, l’athlète sélectionné dans la délégation, le statut et la date sont obligatoires.")
      return
    }
    if (inFlightRef.current) return
    inFlightRef.current = true
    setSaving(true)
    try {
      const response = await apiFetch(`/api/equipes-nationales/${encodeURIComponent(teamId)}/selections`, {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editing, row: form }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Enregistrement impossible.")
      const nextRows = editing
        ? rows.map((item) => (item.id_selection === editing ? { ...item, ...result.row } : item))
        : [...rows, result.row]
      setRows(nextRows)
      onRowsChange?.(nextRows)
      setOpen(false)
      toast.success(editing ? "Affectation d’athlète modifiée." : "Athlète affecté à la campagne.")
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

  const shownMatrixCampaigns = chronologicalCampaigns.slice(0, 4)

  return (
    <>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ClipboardCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            <div>
              <h3 className="text-base font-semibold tracking-tight text-foreground">03 - Affectations aux campagnes</h3>
              <p className="text-xs text-muted-foreground">
                Affecte aux campagnes les participants déjà sélectionnés dans cette délégation. Une affectation ne prouve jamais une participation effective.
              </p>
            </div>
          </div>
          {canEdit && (
            <Button
              disabled={!campaigns.length || !references.statuses.length || !eligibleTeamSelections.length}
              onClick={() => show()}
            >
              <Plus className="mr-2 h-4 w-4" />
              Affecter un athlète
            </Button>
          )}
        </div>

        {canEdit && (!campaigns.length || !eligibleTeamSelections.length) && (
          <p className="rounded-lg border border-dashed border-border/80 bg-[#082038]/50 p-3 text-sm text-muted-foreground">
            {!eligibleTeamSelections.length
              ? "Sélectionnez d’abord au moins un athlète dans la délégation avant de l’affecter à une campagne."
              : "Créez d’abord une campagne pour pouvoir y affecter des athlètes sélectionnés."}
          </p>
        )}

        {/* Matrice visuelle Participants × Campagnes (style DA Panneau 2 — Section 03) */}
        {matrixParticipants.length > 0 && shownMatrixCampaigns.length > 0 && (
          <div className="space-y-2.5">
            <div className="hidden overflow-hidden rounded-xl border border-border/80 bg-[#082038]/60 md:block">
              <div
                className="grid border-b border-border/70 bg-[#0b233c]/70 px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground"
                style={{
                  gridTemplateColumns: `minmax(12rem, 1.4fr) repeat(${shownMatrixCampaigns.length}, minmax(7rem, 1fr))`,
                }}
              >
                <div>Participant</div>
                {shownMatrixCampaigns.map((camp) => (
                  <div key={camp.id_campagne} className="text-center">
                    <p className="truncate font-semibold normal-case text-foreground">{camp.nom_campagne}</p>
                    <p className="text-[10px] tabular-nums text-muted-foreground">
                      {formatShortDateFr(camp.date_debut)} — {formatShortDateFr(camp.date_fin)}
                    </p>
                  </div>
                ))}
              </div>
              <div className="divide-y divide-border/60">
                {matrixParticipants.slice(0, 8).map((participant) => {
                  const name = participant.actor_label || participant.id_acteur
                  const isAthlete = isAthleteActorType(participant.id_type_acteur)
                  return (
                    <div
                      key={participant.id_selection_equipe}
                      className="grid items-center px-4 py-2.5 transition-colors hover:bg-[#102d49]/60"
                      style={{
                        gridTemplateColumns: `minmax(12rem, 1.4fr) repeat(${shownMatrixCampaigns.length}, minmax(7rem, 1fr))`,
                      }}
                    >
                      <div className="min-w-0 pr-3">
                        <p className="truncate text-sm font-medium text-foreground">{name}</p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {participant.actor_type_label || participant.id_type_acteur} ·{" "}
                          {participant.federation_label || "COC"}
                        </p>
                      </div>
                      {shownMatrixCampaigns.map((camp) => {
                        const cell = matrixCellFor(participant, camp.id_campagne)
                        const pillStyle =
                          cell.kind === "ASSIGNED"
                            ? "border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
                            : cell.kind === "PRE"
                              ? "border-sky-500/40 bg-sky-500/20 text-sky-300"
                              : cell.kind === "SUB"
                                ? "border-amber-500/40 bg-amber-500/20 text-amber-300"
                                : cell.kind === "OUT"
                                  ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                                  : "border-border/70 bg-[#0c2742]/70 text-muted-foreground hover:border-primary/50 hover:text-foreground"
                        const dotStyle =
                          cell.kind === "ASSIGNED"
                            ? "bg-emerald-400"
                            : cell.kind === "PRE"
                              ? "bg-sky-400"
                              : cell.kind === "SUB"
                                ? "bg-amber-400"
                                : cell.kind === "OUT"
                                  ? "bg-rose-400"
                                  : ""
                        const interactive = canEdit && isAthlete
                        return (
                          <div key={camp.id_campagne} className="flex justify-center px-1">
                            {interactive ? (
                              <button
                                type="button"
                                onClick={() =>
                                  cell.row
                                    ? show(cell.row)
                                    : show(undefined, { campaignId: camp.id_campagne, selection: participant })
                                }
                                title={
                                  cell.row
                                    ? `Modifier l’affectation de ${name} (${camp.nom_campagne})`
                                    : `Affecter ${name} à ${camp.nom_campagne}`
                                }
                                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${pillStyle}`}
                              >
                                {dotStyle && <span className={`h-1.5 w-1.5 rounded-full ${dotStyle}`} aria-hidden="true" />}
                                <span>{cell.label}</span>
                              </button>
                            ) : (
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${pillStyle}`}
                              >
                                {dotStyle && <span className={`h-1.5 w-1.5 rounded-full ${dotStyle}`} aria-hidden="true" />}
                                <span>{cell.label}</span>
                              </span>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
              <div className="flex flex-wrap items-center gap-4 border-t border-border/60 bg-[#06182c]/60 px-4 py-2 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" /> Affecté
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-sky-400" /> Présélectionné
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-amber-400" /> Remplaçant
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-slate-500" /> Libre
                </span>
                {campaigns.length > 4 && (
                  <span className="ml-auto text-muted-foreground">
                    4 premières campagnes affichées dans la matrice ({campaigns.length} au total)
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tableau détaillé des affectations d'athlètes (SELECTIONS_ATHLETES) */}
        <div className="min-w-0 overflow-hidden rounded-xl border border-border/80 bg-[#082038]/60">
          <Table>
            <TableHeader>
              <TableRow className="border-border/70 hover:bg-transparent">
                <TableHead className="text-[11px] uppercase tracking-wider text-muted-foreground">Athlète</TableHead>
                <TableHead className="hidden sm:table-cell text-[11px] uppercase tracking-wider text-muted-foreground">
                  Campagne
                </TableHead>
                <TableHead className="text-[11px] uppercase tracking-wider text-muted-foreground">Statut</TableHead>
                <TableHead className="hidden text-[11px] uppercase tracking-wider text-muted-foreground md:table-cell">
                  Date de décision
                </TableHead>
                <TableHead className="hidden lg:table-cell text-[11px] uppercase tracking-wider text-muted-foreground">Observation</TableHead>
                {canEdit && <TableHead className="w-12" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedRows.map((row) => {
                const name = row.athlete_label || row.id_athlete
                return (
                  <TableRow key={row.id_selection} className="border-border/60 hover:bg-[#102d49]/70">
                    <TableCell className="max-w-56 whitespace-normal">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${avatarTone(
                            row.id_athlete || name,
                          )}`}
                          aria-hidden="true"
                        >
                          {getInitials(name)}
                        </span>
                        <div className="min-w-0">
                          <p className="break-words text-sm font-medium text-foreground">{name}</p>
                          <p className="font-mono text-xs text-muted-foreground sm:hidden">
                            {row.campaign_label || row.id_campagne}
                          </p>
                          {row.id_selection_equipe && (
                            <p className="font-mono text-[11px] text-muted-foreground">
                              Sélection : {row.id_selection_equipe}
                            </p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden max-w-52 whitespace-normal text-sm sm:table-cell">
                      {row.campaign_label || row.id_campagne}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${selectionStatusBadgeClass(
                          row.id_statut_selection,
                        )}`}
                      >
                        {statusLabel(row.id_statut_selection)}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden text-xs tabular-nums text-muted-foreground md:table-cell">
                      {row.date_selection ? formatDateFr(row.date_selection) : "—"}
                    </TableCell>
                    <TableCell className="hidden max-w-64 whitespace-normal text-xs text-muted-foreground lg:table-cell">
                      {row.observation || "—"}
                    </TableCell>
                    {canEdit && (
                      <TableCell>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => show(row)}
                          aria-label={`Modifier l’affectation de ${name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                )
              })}
              {!rows.length && (
                <TableRow>
                  <TableCell colSpan={canEdit ? 6 : 5} className="h-20 text-center text-sm text-muted-foreground">
                    Aucune affectation d’athlète en campagne enregistrée.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <Sheet
        open={open}
        onOpenChange={(nextOpen) => {
          if (!saving) setOpen(nextOpen)
        }}
      >
        <SheetContent className="flex w-full flex-col overflow-hidden p-0 sm:max-w-lg" closeDisabled={saving}>
          <SheetHeader className="border-b border-border/80 px-5 py-4">
            <SheetTitle>
              {editing ? "Modifier l’affectation en campagne" : "Affecter un athlète à une campagne"}
            </SheetTitle>
            <SheetDescription>
              La campagne et la sélection initiale deviennent immuables après création.
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-6 pt-4">
            {submitError && (
              <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                {submitError}
              </div>
            )}

            <Field label="Campagne *">
              <Select
                disabled={Boolean(editing) || saving}
                value={form.id_campagne}
                onValueChange={(value) => setForm({ ...form, id_campagne: value })}
              >
                <SelectTrigger aria-label="Campagne">
                  <SelectValue placeholder="Sélectionner une campagne" />
                </SelectTrigger>
                <SelectContent>
                  {chronologicalCampaigns.map((item) => (
                    <SelectItem key={item.id_campagne} value={item.id_campagne}>
                      {item.nom_campagne}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {campaign && (
                <p className="text-xs text-muted-foreground">
                  Période : {campaign.date_debut ? formatDateFr(campaign.date_debut) : "—"} —{" "}
                  {campaign.date_fin ? formatDateFr(campaign.date_fin) : "—"}
                </p>
              )}
            </Field>

            <Field label="Athlète sélectionné dans la délégation *">
              {editing ? (
                <Input
                  value={rows.find((item) => item.id_selection === editing)?.athlete_label || form.id_athlete}
                  readOnly
                  className="bg-muted"
                />
              ) : (
                <ActorSearchSelect
                  value={form.id_selection_equipe}
                  onValueChange={handleTeamSelectionChange}
                  options={athleteOptions}
                  placeholder="Choisir parmi les athlètes sélectionnés"
                />
              )}
              {attemptedSubmit && !editing && !form.id_selection_equipe && (
                <p className="text-xs text-destructive">Sélectionnez un athlète déjà retenu dans la délégation.</p>
              )}
            </Field>

            <Field label="Statut d’affectation *">
              <Select
                disabled={saving}
                value={form.id_statut_selection}
                onValueChange={(value) => setForm({ ...form, id_statut_selection: value })}
              >
                <SelectTrigger aria-label="Statut d’affectation">
                  <SelectValue placeholder="Sélectionner" />
                </SelectTrigger>
                <SelectContent>
                  {references.statuses.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field label="Date de décision *">
              <Input
                type="date"
                disabled={saving}
                value={form.date_selection}
                onChange={(event) => setForm({ ...form, date_selection: event.target.value })}
                aria-invalid={attemptedSubmit && !form.date_selection}
              />
              <p className="text-xs text-muted-foreground">
                Une date préparatoire antérieure au début de la campagne est autorisée.
              </p>
            </Field>

            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Poste">
                <Input
                  disabled={saving}
                  value={form.id_poste}
                  onChange={(event) => setForm({ ...form, id_poste: event.target.value })}
                  placeholder="Facultatif"
                />
              </Field>
              <Field label="Catégorie poids">
                <Input
                  disabled={saving}
                  value={form.id_categorie_poids}
                  onChange={(event) => setForm({ ...form, id_categorie_poids: event.target.value })}
                  placeholder="Facultatif"
                />
              </Field>
              <Field label="Grade sportif">
                <Input
                  disabled={saving}
                  value={form.id_grade_sportif}
                  onChange={(event) => setForm({ ...form, id_grade_sportif: event.target.value })}
                  placeholder="Facultatif"
                />
              </Field>
            </div>

            <Field label="Observation">
              <Textarea
                disabled={saving}
                value={form.observation}
                onChange={(event) => setForm({ ...form, observation: event.target.value })}
                placeholder="Remarques sur l’affectation…"
              />
            </Field>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border/80 bg-background/95 px-5 py-3.5">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}>
              Annuler
            </Button>
            <Button type="button" disabled={saving} onClick={save}>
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
