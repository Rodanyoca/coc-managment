"use client"

import { apiFetch } from "@/lib/api/client"
import { Building2, CalendarDays, Pencil, Plus, Search, ShieldCheck, UserCheck, Users } from "lucide-react"
import { useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ActorSearchSelect } from "@/components/dashboard/actor-search-select"
import { ListPagination } from "@/components/dashboard/list-pagination"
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
  normalizeActorFamily,
  normalizeCocActorType,
  type AthleteSelection,
  type NationalTeamCampaign,
  type NationalTeamMember,
  type ReferenceOption,
  type TeamSelection,
} from "@/lib/equipes-nationales/types"
import {
  avatarTone,
  campaignShortCode,
  getInitials,
  selectionStatusBadgeClass,
} from "@/lib/equipes-nationales/ui-helpers"

const INSTITUTIONAL_FILTER = "__COC_INSTITUTIONAL__"

const emptyForm = {
  id_type_acteur: "TYPACT001",
  id_acteur: "",
  id_federation: "",
  date_selection: "",
  id_statut_selection: "SELECTIONNE",
  observation: "",
}

function isTypicallyInstitutionalType(actorTypeId: string) {
  const family = normalizeActorFamily(actorTypeId)
  return family === "MEDECIN" || family === "OFFICIEL" || family === "AUTRE"
}

export function TeamSelections({
  teamId,
  teamName,
  delegationFederations,
  campaigns = [],
  athleteAssignments = [],
  staffAssignments = [],
  initialRows,
  actorTypes,
  statuses,
  canEdit,
  onRowsChange,
}: {
  teamId: string
  teamName: string
  delegationFederations: { id: string; label: string }[]
  campaigns?: NationalTeamCampaign[]
  athleteAssignments?: AthleteSelection[]
  staffAssignments?: NationalTeamMember[]
  initialRows: TeamSelection[]
  actorTypes: ReferenceOption[]
  statuses: ReferenceOption[]
  canEdit: boolean
  onRowsChange?: (rows: TeamSelection[]) => void
}) {
  const router = useRouter()
  const [rows, setRows] = useState(initialRows)
  const [query, setQuery] = useState("")
  const [typeFilter, setTypeFilter] = useState("TOUS")
  const [federationFilter, setFederationFilter] = useState("TOUS")
  const [statusFilter, setStatusFilter] = useState("TOUS")
  const [campaignFilter, setCampaignFilter] = useState("TOUS")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState("")
  const [representationMode, setRepresentationMode] = useState<"FEDERATION" | "INSTITUTIONAL">("FEDERATION")
  const [form, setForm] = useState(emptyForm)
  const [actors, setActors] = useState<{ id: string; label: string }[]>([])
  const [actorsLoading, setActorsLoading] = useState(false)
  const [actorsLoadError, setActorsLoadError] = useState("")
  const [submitError, setSubmitError] = useState("")
  const [attemptedSubmit, setAttemptedSubmit] = useState(false)
  const [saving, setSaving] = useState(false)
  const inFlightRef = useRef(false)

  const statusLabel = (id: string) => statuses.find((item) => item.id === id)?.label || id || "Non renseigné"
  const typeLabel = (id: string) => {
    const cocId = normalizeCocActorType(id)
    return actorTypes.find((item) => item.id === cocId)?.label || id || "Non renseigné"
  }
  const fedLabel = (row: TeamSelection) => {
    if (!row.id_federation) return "Institutionnel COC"
    return (
      row.federation_label ||
      delegationFederations.find((item) => item.id === row.id_federation)?.label ||
      row.id_federation
    )
  }

  const campaignMap = useMemo(
    () => new Map(campaigns.map((item) => [item.id_campagne, item])),
    [campaigns],
  )

  const campaignsBySelection = useMemo(() => {
    const map = new Map<string, { id: string; code: string; name: string }[]>()
    const push = (selectionId: string, campaignId: string) => {
      if (!selectionId || !campaignId) return
      const camp = campaignMap.get(campaignId)
      const list = map.get(selectionId) || []
      if (list.some((item) => item.id === campaignId)) return
      list.push({
        id: campaignId,
        code: campaignShortCode(camp?.nom_campagne || "", campaignId),
        name: camp?.nom_campagne || campaignId,
      })
      map.set(selectionId, list)
    }
    for (const item of athleteAssignments) {
      if (item.id_statut_selection === "RETIRE") continue
      if (item.id_selection_equipe) push(item.id_selection_equipe, item.id_campagne)
    }
    for (const item of staffAssignments) {
      if (item.id_selection_equipe && item.id_campagne) push(item.id_selection_equipe, item.id_campagne)
    }
    return map
  }, [athleteAssignments, staffAssignments, campaignMap])

  const quickTabs = useMemo(() => {
    const items: { id: string; label: string; count: number }[] = [
      { id: "TOUS", label: "Tous", count: rows.length },
    ]
    for (const fed of delegationFederations) {
      items.push({
        id: fed.id,
        label: fed.label,
        count: rows.filter((row) => row.id_federation === fed.id).length,
      })
    }
    const institutionalCount = rows.filter((row) => !row.id_federation).length
    if (institutionalCount > 0 || delegationFederations.length > 0) {
      items.push({
        id: INSTITUTIONAL_FILTER,
        label: "Institutionnel COC",
        count: institutionalCount,
      })
    }
    return items
  }, [rows, delegationFederations])

  const visibleRows = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("fr")
    return [...rows]
      .filter((row) => {
        const cocType = normalizeCocActorType(row.id_type_acteur)
        const matchesFed =
          federationFilter === "TOUS" ||
          (federationFilter === INSTITUTIONAL_FILTER ? !row.id_federation : row.id_federation === federationFilter)
        const assignedCampaigns = campaignsBySelection.get(row.id_selection_equipe) || []
        const matchesCamp =
          campaignFilter === "TOUS" || assignedCampaigns.some((camp) => camp.id === campaignFilter)
        const text = [
          row.actor_label,
          row.id_acteur,
          row.actor_type_label,
          fedLabel(row),
          row.observation,
        ]
          .join(" ")
          .toLocaleLowerCase("fr")
        return (
          (!q || text.includes(q)) &&
          (typeFilter === "TOUS" || cocType === typeFilter) &&
          matchesFed &&
          (statusFilter === "TOUS" || row.id_statut_selection === statusFilter) &&
          matchesCamp
        )
      })
      .sort(
        (a, b) =>
          (a.actor_label || a.id_acteur).localeCompare(b.actor_label || b.id_acteur, "fr", { sensitivity: "base" }) ||
          (b.date_selection || "").localeCompare(a.date_selection || ""),
      )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, query, typeFilter, federationFilter, statusFilter, campaignFilter, campaignsBySelection])

  const pageCount = Math.max(1, Math.ceil(visibleRows.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const paginatedRows = visibleRows.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const selectedActorPreview = useMemo(() => {
    if (!form.id_acteur) return null
    const found = actors.find((item) => item.id === form.id_acteur)
    const labelText = found?.label || form.id_acteur
    const fedName =
      representationMode === "INSTITUTIONAL"
        ? "Institutionnel COC"
        : delegationFederations.find((item) => item.id === form.id_federation)?.label || "Fédération représentée"
    return {
      id: form.id_acteur,
      label: labelText,
      type: typeLabel(form.id_type_acteur),
      federation: fedName,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.id_acteur, form.id_type_acteur, form.id_federation, representationMode, actors, delegationFederations])

  async function loadActorsForContext(
    actorTypeId: string,
    mode: "FEDERATION" | "INSTITUTIONAL",
    selectedFederationId: string,
    preserveActor = false,
  ) {
    setActorsLoading(true)
    setActorsLoadError("")
    setActors([])
    setForm((current) => ({
      ...current,
      id_type_acteur: actorTypeId,
      id_federation: mode === "INSTITUTIONAL" ? "" : selectedFederationId,
      id_acteur: preserveActor ? current.id_acteur : "",
    }))
    try {
      const params = new URLSearchParams({ type: actorTypeId })
      if (mode === "FEDERATION") {
        if (selectedFederationId) {
          params.set("federationId", selectedFederationId)
        } else if (delegationFederations.length) {
          params.set("federationIds", delegationFederations.map((f) => f.id).join(","))
        }
      }
      const response = await apiFetch(`/api/equipes-nationales/acteurs?${params.toString()}`, { cache: "no-store" })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Impossible de charger les acteurs.")
      setActors(Array.isArray(result.rows) ? result.rows : [])
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      setActorsLoadError(message)
      toast.error(message)
    } finally {
      setActorsLoading(false)
    }
  }

  function openCreate() {
    const defaultType = actorTypes[0]?.id || "TYPACT001"
    const defaultStatus = statuses.find((item) => item.id === "SELECTIONNE")?.id || statuses[0]?.id || "SELECTIONNE"
    const initialMode: "FEDERATION" | "INSTITUTIONAL" =
      isTypicallyInstitutionalType(defaultType) || !delegationFederations.length ? "INSTITUTIONAL" : "FEDERATION"
    const initialFed = initialMode === "FEDERATION" ? delegationFederations[0]?.id || "" : ""
    setEditing("")
    setSubmitError("")
    setAttemptedSubmit(false)
    setRepresentationMode(initialMode)
    setForm({
      ...emptyForm,
      id_type_acteur: defaultType,
      id_federation: initialFed,
      date_selection: new Date().toISOString().slice(0, 10),
      id_statut_selection: defaultStatus,
    })
    setOpen(true)
    void loadActorsForContext(defaultType, initialMode, initialFed, false)
  }

  function openEdit(row: TeamSelection) {
    const cocType = normalizeCocActorType(row.id_type_acteur) || "TYPACT001"
    const mode: "FEDERATION" | "INSTITUTIONAL" = row.id_federation ? "FEDERATION" : "INSTITUTIONAL"
    setEditing(row.id_selection_equipe)
    setSubmitError("")
    setAttemptedSubmit(false)
    setRepresentationMode(mode)
    setForm({
      id_type_acteur: cocType,
      id_acteur: row.id_acteur,
      id_federation: row.id_federation || "",
      date_selection: row.date_selection,
      id_statut_selection: row.id_statut_selection,
      observation: row.observation,
    })
    setActors([{ id: row.id_acteur, label: row.actor_label || row.id_acteur }])
    setActorsLoadError("")
    setOpen(true)
  }

  function handleTypeChange(nextType: string) {
    const nextMode: "FEDERATION" | "INSTITUTIONAL" =
      isTypicallyInstitutionalType(nextType) || !delegationFederations.length ? "INSTITUTIONAL" : "FEDERATION"
    const nextFed =
      nextMode === "FEDERATION"
        ? delegationFederations.some((f) => f.id === form.id_federation)
          ? form.id_federation
          : delegationFederations[0]?.id || ""
        : ""
    setRepresentationMode(nextMode)
    void loadActorsForContext(nextType, nextMode, nextFed, false)
  }

  function handleModeChange(nextMode: "FEDERATION" | "INSTITUTIONAL") {
    setRepresentationMode(nextMode)
    const nextFed =
      nextMode === "FEDERATION"
        ? delegationFederations.some((f) => f.id === form.id_federation)
          ? form.id_federation
          : delegationFederations[0]?.id || ""
        : ""
    if (editing) {
      setForm((current) => ({ ...current, id_federation: nextFed }))
      return
    }
    void loadActorsForContext(form.id_type_acteur, nextMode, nextFed, false)
  }

  function handleFederationChange(nextFed: string) {
    if (editing) {
      setForm((current) => ({ ...current, id_federation: nextFed }))
      return
    }
    void loadActorsForContext(form.id_type_acteur, "FEDERATION", nextFed, false)
  }

  async function save() {
    setAttemptedSubmit(true)
    setSubmitError("")
    const needsFederation = representationMode === "FEDERATION" && !form.id_federation
    if (!form.id_type_acteur || !form.id_acteur || !form.date_selection || !form.id_statut_selection) {
      setSubmitError("Le type d’acteur, le participant, la date et le statut de sélection sont obligatoires.")
      return
    }
    if (needsFederation) {
      setSubmitError("Sélectionnez une fédération représentée de la délégation ou choisissez « Membre institutionnel du COC ».")
      return
    }
    if (inFlightRef.current) return
    inFlightRef.current = true
    setSaving(true)
    try {
      const payload = {
        ...form,
        id_federation: representationMode === "INSTITUTIONAL" ? "" : form.id_federation,
      }
      const response = await apiFetch(`/api/equipes-nationales/${encodeURIComponent(teamId)}/selections-equipe`, {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editing, row: payload }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Enregistrement impossible.")
      const nextRows = editing
        ? rows.map((item) => (item.id_selection_equipe === editing ? { ...item, ...result.row } : item))
        : [...rows, result.row]
      setRows(nextRows)
      onRowsChange?.(nextRows)
      setOpen(false)
      toast.success(editing ? "Sélection dans la délégation modifiée." : "Participant ajouté à la délégation.")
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
        {/* En-tête de section 01 style DA */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="h-4 w-4 text-primary" aria-hidden="true" />
            <div>
              <h3 className="text-base font-semibold tracking-tight text-foreground">01 - Effectif de la délégation</h3>
              <p className="text-xs text-muted-foreground">
                Participants sélectionnés dans la délégation. Une sélection n’affecte automatiquement à aucune campagne et
                ne prouve jamais une participation effective.
              </p>
            </div>
          </div>
          {canEdit && (
            <Button disabled={!statuses.length} onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" />
              Sélectionner un participant
            </Button>
          )}
        </div>

        {/* Onglets pilules par fédération représentée + Institutionnel COC */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-border/60 pb-3">
          {quickTabs.map((tab) => {
            const active = federationFilter === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFederationFilter(tab.id)
                  setPage(1)
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-accent text-accent-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            )
          })}
        </div>

        {/* Barre de recherche & filtres */}
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[minmax(14rem,1.4fr)_repeat(3,minmax(9rem,1fr))]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(1)
              }}
              placeholder="Rechercher un participant…"
              aria-label="Rechercher un participant dans la délégation"
            />
          </div>

          <Select
            value={typeFilter}
            onValueChange={(value) => {
              setTypeFilter(value)
              setPage(1)
            }}
          >
            <SelectTrigger aria-label="Filtrer par type d’acteur">
              <SelectValue placeholder="Tous les types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="TOUS">Tous les types</SelectItem>
              {actorTypes.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={statusFilter}
            onValueChange={(value) => {
              setStatusFilter(value)
              setPage(1)
            }}
          >
            <SelectTrigger aria-label="Filtrer par statut de sélection">
              <SelectValue placeholder="Tous les statuts" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="TOUS">Tous les statuts</SelectItem>
              {statuses.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={campaignFilter}
            onValueChange={(value) => {
              setCampaignFilter(value)
              setPage(1)
            }}
          >
            <SelectTrigger aria-label="Filtrer par campagne">
              <SelectValue placeholder="Toutes les campagnes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="TOUS">Toutes les campagnes</SelectItem>
              {campaigns.map((camp) => (
                <SelectItem key={camp.id_campagne} value={camp.id_campagne}>
                  {camp.nom_campagne}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Tableau effectif avec avatars initiaux colorés + badges campagnes + statuts sémantiques */}
        <div className="min-w-0 overflow-hidden rounded-xl border border-border/80 bg-[#082038]/60">
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="border-border/70 hover:bg-transparent">
                  <TableHead className="text-[11px] uppercase tracking-wider text-muted-foreground">Participant</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wider text-muted-foreground">Type</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wider text-muted-foreground">Rattachement</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wider text-muted-foreground">Campagnes</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wider text-muted-foreground">Statut</TableHead>
                  <TableHead className="hidden text-[11px] uppercase tracking-wider text-muted-foreground lg:table-cell">
                    Sélectionné le
                  </TableHead>
                  {canEdit && (
                    <TableHead className="w-16 text-right text-[11px] uppercase tracking-wider text-muted-foreground">
                      Actions
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedRows.map((row) => {
                  const name = row.actor_label || row.id_acteur || "Non renseigné"
                  const assignedCampaigns = campaignsBySelection.get(row.id_selection_equipe) || []
                  return (
                    <TableRow key={row.id_selection_equipe} className="border-border/60 hover:bg-[#102d49]/70">
                      <TableCell className="max-w-60 whitespace-normal">
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold tracking-tight ${avatarTone(
                              row.id_acteur || name,
                            )}`}
                            aria-hidden="true"
                          >
                            {getInitials(name)}
                          </span>
                          <div className="min-w-0">
                            <p className="break-words text-sm font-medium text-foreground">{name}</p>
                            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                              {row.id_federation ? fedLabel(row) : "COC"} ·{" "}
                              <span className="font-mono">{row.id_acteur}</span>
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-foreground/90">
                        {row.actor_type_label || typeLabel(row.id_type_acteur)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            row.id_federation
                              ? "border-border/80 bg-[#123653]/70 text-xs font-normal text-foreground"
                              : "border-sky-500/35 bg-sky-500/10 text-xs font-normal text-sky-300"
                          }
                        >
                          {fedLabel(row)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {assignedCampaigns.length ? (
                          <div className="flex flex-wrap gap-1">
                            {assignedCampaigns.map((camp) => (
                              <span
                                key={camp.id}
                                title={camp.name}
                                className="rounded border border-border/80 bg-[#0d2843] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-foreground/90"
                              >
                                {camp.code}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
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
                      <TableCell className="hidden text-xs tabular-nums text-muted-foreground lg:table-cell">
                        {row.date_selection ? formatDateFr(row.date_selection) : "—"}
                      </TableCell>
                      {canEdit && (
                        <TableCell className="text-right">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => openEdit(row)}
                            aria-label={`Modifier la sélection de ${name}`}
                            title="Modifier"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  )
                })}
                {!paginatedRows.length && (
                  <TableRow>
                    <TableCell colSpan={canEdit ? 7 : 6} className="h-24 text-center text-sm text-muted-foreground">
                      {rows.length
                        ? "Aucun participant ne correspond aux filtres."
                        : "Aucun participant sélectionné dans cette délégation."}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          <div className="grid min-w-0 gap-3 p-3 sm:grid-cols-2 md:hidden">
            {paginatedRows.map((row) => {
              const name = row.actor_label || row.id_acteur || "Non renseigné"
              const assignedCampaigns = campaignsBySelection.get(row.id_selection_equipe) || []
              return (
                <article key={row.id_selection_equipe} className="min-w-0 rounded-lg border border-border/70 bg-card/70 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${avatarTone(
                          row.id_acteur || name,
                        )}`}
                        aria-hidden="true"
                      >
                        {getInitials(name)}
                      </span>
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium">{name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {row.actor_type_label || typeLabel(row.id_type_acteur)} · {fedLabel(row)}
                        </p>
                      </div>
                    </div>
                    {canEdit && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => openEdit(row)}
                        aria-label={`Modifier la sélection de ${name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant="outline"
                      className={`rounded-full text-xs ${selectionStatusBadgeClass(row.id_statut_selection)}`}
                    >
                      {statusLabel(row.id_statut_selection)}
                    </Badge>
                    {assignedCampaigns.map((camp) => (
                      <span
                        key={camp.id}
                        className="rounded border border-border/80 bg-[#0d2843] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase"
                      >
                        {camp.code}
                      </span>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Sélectionné le {row.date_selection ? formatDateFr(row.date_selection) : "—"}
                  </p>
                </article>
              )
            })}
            {!paginatedRows.length && (
              <p className="py-8 text-center text-sm text-muted-foreground sm:col-span-2">
                {rows.length
                  ? "Aucun participant ne correspond aux filtres."
                  : "Aucun participant sélectionné dans cette délégation."}
              </p>
            )}
          </div>
        </div>

        {visibleRows.length > 0 && (
          <ListPagination
            total={visibleRows.length}
            pageSize={pageSize}
            currentPage={currentPage}
            pageCount={pageCount}
            pageSizeLabel="Participants par page"
            onPageSizeChange={(size) => {
              setPageSize(size)
              setPage(1)
            }}
            onPageChange={setPage}
          />
        )}
      </div>

      {/* Tiroir latéral harmonisé style Panneau 3 de la DA */}
      <Sheet
        open={open}
        onOpenChange={(nextOpen) => {
          if (!saving) setOpen(nextOpen)
        }}
      >
        <SheetContent className="flex w-full flex-col overflow-hidden p-0 sm:max-w-lg" closeDisabled={saving}>
          <SheetHeader className="border-b border-border/80 px-5 py-4">
            <SheetTitle className="text-lg">
              {editing ? "Modifier la sélection" : "Sélectionner un participant"}
            </SheetTitle>
            <SheetDescription>
              Ajoutez un athlète, un encadrant ou un membre institutionnel du COC à {teamName || teamId}.
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-5 overflow-y-auto px-5 pb-6 pt-4">
            {submitError && (
              <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                {submitError}
              </div>
            )}

            {/* 01 - Identité et rattachement */}
            <section className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <UserCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>01 - Identité du participant</span>
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Type de participant *</Label>
                <Select disabled={Boolean(editing) || saving} value={form.id_type_acteur} onValueChange={handleTypeChange}>
                  <SelectTrigger aria-label="Type d’acteur">
                    <SelectValue placeholder="Sélectionner un type" />
                  </SelectTrigger>
                  <SelectContent>
                    {actorTypes.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Rattachement dans la délégation</Label>
                <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Mode de rattachement">
                  <button
                    type="button"
                    disabled={saving || !delegationFederations.length}
                    role="radio"
                    aria-checked={representationMode === "FEDERATION"}
                    onClick={() => handleModeChange("FEDERATION")}
                    className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      representationMode === "FEDERATION"
                        ? "border-primary bg-primary/15 text-foreground"
                        : "border-border/80 bg-[#082038]/60 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <p className="font-semibold">Fédération représentée</p>
                    <p className="mt-0.5 text-[11px] opacity-80">Parmi les fédérations rattachées</p>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    role="radio"
                    aria-checked={representationMode === "INSTITUTIONAL"}
                    onClick={() => handleModeChange("INSTITUTIONAL")}
                    className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      representationMode === "INSTITUTIONAL"
                        ? "border-primary bg-primary/15 text-foreground"
                        : "border-border/80 bg-[#082038]/60 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <p className="font-semibold">Institutionnel COC</p>
                    <p className="mt-0.5 text-[11px] opacity-80">Sans fédération représentée</p>
                  </button>
                </div>
              </div>

              {representationMode === "FEDERATION" ? (
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Fédération représentée *</Label>
                  <Select disabled={saving} value={form.id_federation} onValueChange={handleFederationChange}>
                    <SelectTrigger aria-label="Fédération représentée">
                      <SelectValue placeholder="Sélectionner une fédération de la délégation" />
                    </SelectTrigger>
                    <SelectContent>
                      {delegationFederations.map((fed) => (
                        <SelectItem key={fed.id} value={fed.id}>
                          {fed.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {attemptedSubmit && !form.id_federation && (
                    <p className="text-xs text-destructive">Choisissez une fédération représentée de la délégation.</p>
                  )}
                </div>
              ) : (
                <p className="flex items-start gap-2 rounded-lg border border-border/70 bg-[#082038]/60 p-2.5 text-xs text-muted-foreground">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span>Membre rattaché directement au COC (médecin, officiel, chef de mission, etc.).</span>
                </p>
              )}

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Rechercher dans le référentiel acteurs *</Label>
                <ActorSearchSelect
                  disabled={Boolean(editing) || saving}
                  loading={actorsLoading}
                  value={form.id_acteur}
                  onValueChange={(value) => setForm({ ...form, id_acteur: value })}
                  options={actors}
                  placeholder="Rechercher un athlète ou un encadrant…"
                />
                {actorsLoadError && (
                  <p role="alert" className="text-xs text-destructive">
                    {actorsLoadError}
                  </p>
                )}
                {attemptedSubmit && !form.id_acteur && (
                  <p className="text-xs text-destructive">Sélectionnez un participant.</p>
                )}
              </div>

              {/* Carte aperçu participant sélectionné (identique au panneau 3 de la DA) */}
              {selectedActorPreview && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-[#0c2742] p-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${avatarTone(
                        selectedActorPreview.id,
                      )}`}
                      aria-hidden="true"
                    >
                      {getInitials(selectedActorPreview.label)}
                    </span>
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold text-foreground">{selectedActorPreview.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {selectedActorPreview.type} · {selectedActorPreview.federation}
                      </p>
                    </div>
                  </div>
                  <span className="hidden shrink-0 text-right text-[11px] text-muted-foreground sm:block">
                    Sélectionné depuis
                    <br />
                    le référentiel acteurs
                  </span>
                </div>
              )}
            </section>

            {/* 02 - Décision de sélection */}
            <section className="space-y-4 border-t border-border/70 pt-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <CalendarDays className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>02 - Décision de sélection</span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Date de sélection *</Label>
                  <Input
                    type="date"
                    disabled={saving}
                    value={form.date_selection}
                    onChange={(event) => setForm({ ...form, date_selection: event.target.value })}
                    aria-invalid={attemptedSubmit && !form.date_selection}
                  />
                  {attemptedSubmit && !form.date_selection && (
                    <p className="text-xs text-destructive">La date de sélection est obligatoire.</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Statut *</Label>
                  <Select
                    disabled={saving}
                    value={form.id_statut_selection}
                    onValueChange={(value) => setForm({ ...form, id_statut_selection: value })}
                  >
                    <SelectTrigger aria-label="Statut de sélection">
                      <SelectValue placeholder="Sélectionner un statut" />
                    </SelectTrigger>
                    <SelectContent>
                      {statuses.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Observation</Label>
                <Textarea
                  disabled={saving}
                  value={form.observation}
                  onChange={(event) => setForm({ ...form, observation: event.target.value })}
                  placeholder="Motif ou précision sur la sélection dans la délégation…"
                />
              </div>

              <div className="rounded-lg border border-border/60 bg-[#082038]/50 p-3 text-xs text-muted-foreground">
                <p className="flex items-center gap-2">
                  <Building2 className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span>
                    L’affectation aux campagnes se fait ensuite explicitement dans les sections 03 et 04.
                  </span>
                </p>
              </div>
            </section>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border/80 bg-background/95 px-5 py-3.5">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}>
              Annuler
            </Button>
            <Button type="button" disabled={saving} onClick={save}>
              {saving ? "Enregistrement…" : editing ? "Enregistrer" : "Ajouter à la délégation"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
