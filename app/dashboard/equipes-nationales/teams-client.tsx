"use client"

import { apiFetch } from "@/lib/api/client"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Eye, Plus, Search } from "lucide-react"
import { useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { Header } from "@/components/dashboard/header"
import { ListPagination } from "@/components/dashboard/list-pagination"
import {
  NationalTeamForm,
  emptyNationalTeamForm,
  type PartialDelegationRecovery,
} from "@/components/dashboard/national-team-form"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type {
  NationalTeam,
  NationalTeamReferences,
  TeamSummaryCounts,
} from "@/lib/equipes-nationales/types"
import { delegationStatusBadgeClass } from "@/lib/equipes-nationales/ui-helpers"

const neutral = (value?: string) => value || "Non renseigné"

type SummaryPayload = {
  byTeam: Record<string, TeamSummaryCounts>
  totalSelectedMembers: number
  totalCampaigns: number
  totalStaff: number
}

export default function Client({
  teams,
  summary,
  references,
  canEdit,
  initialCreate = false,
  loadError,
}: {
  teams: NationalTeam[]
  summary: SummaryPayload
  references: NationalTeamReferences
  canEdit: boolean
  initialCreate?: boolean
  loadError?: string
}) {
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [seasonFilter, setSeasonFilter] = useState("tous")
  const [competitionFilter, setCompetitionFilter] = useState("tous")
  const [federationFilter, setFederationFilter] = useState("tous")
  const [statusFilter, setStatusFilter] = useState("tous")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [createOpen, setCreateOpen] = useState(initialCreate)
  const [form, setForm] = useState(() => ({
    ...emptyNationalTeamForm,
    id_saison: references.currentSeasonId || "",
  }))
  const [submitError, setSubmitError] = useState("")
  const [partialRecovery, setPartialRecovery] = useState<PartialDelegationRecovery | null>(null)
  const [saving, setSaving] = useState(false)
  const inFlightRef = useRef(false)

  const seasonLabel = (team: NationalTeam) => {
    if (team.season_label) return team.season_label
    const found = references.seasons?.find((item) => item.id === team.id_saison)
    if (found) return found.label
    return team.id_saison ? `Référence introuvable (${team.id_saison})` : "Non renseignée"
  }

  // Limité strictement au nom de la compétition (sans date ni édition accolée)
  const competitionName = (team: NationalTeam) => {
    if (team.competition_label) return team.competition_label
    const found = references.competitions?.find((item) => item.id === team.id_competition)
    if (found) return found.label
    return team.id_competition ? "Référence introuvable" : "Non renseignée"
  }

  const rows = useMemo(
    () =>
      teams
        .filter((team) => {
          const fedText = (team.federations || [])
            .map((item) => item.federation_label || item.id_federation)
            .join(" ")
          const text = [
            team.id_equipe_nationale,
            team.nom_equipe_nationale,
            seasonLabel(team),
            competitionName(team),
            fedText,
            team.statut,
          ]
            .join(" ")
            .toLocaleLowerCase("fr")
          return (
            (!query || text.includes(query.toLocaleLowerCase("fr"))) &&
            (seasonFilter === "tous" || team.id_saison === seasonFilter) &&
            (competitionFilter === "tous" || team.id_competition === competitionFilter) &&
            (federationFilter === "tous" || team.federation_ids.includes(federationFilter)) &&
            (statusFilter === "tous" || team.statut === statusFilter)
          )
        })
        .sort(
          (a, b) =>
            a.nom_equipe_nationale.localeCompare(b.nom_equipe_nationale, "fr", { sensitivity: "base" }) ||
            a.id_equipe_nationale.localeCompare(b.id_equipe_nationale, "fr"),
        ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [teams, query, seasonFilter, competitionFilter, federationFilter, statusFilter, references],
  )

  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const visible = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const changeFilter = (action: () => void) => {
    action()
    setPage(1)
  }

  const countsFor = (teamId: string): TeamSummaryCounts =>
    summary.byTeam[teamId] || { selectedMembers: 0, campaigns: 0, staff: 0, federations: 0 }

  const detailButton = (team: NationalTeam) => (
    <Button asChild variant="ghost" size="icon" className="h-8 w-8">
      <Link
        href={`/dashboard/equipes-nationales/${encodeURIComponent(team.id_equipe_nationale)}`}
        aria-label={`Ouvrir ${team.nom_equipe_nationale}`}
        title="Ouvrir la délégation"
      >
        <Eye className="h-4 w-4" />
      </Link>
    </Button>
  )

  function openCreateSheet() {
    setForm({
      ...emptyNationalTeamForm,
      id_saison: references.currentSeasonId || "",
    })
    setSubmitError("")
    setPartialRecovery(null)
    setCreateOpen(true)
  }

  async function createTeam() {
    if (inFlightRef.current) return
    inFlightRef.current = true
    setSubmitError("")
    setSaving(true)
    try {
      const payload = {
        ...form,
        resume_team_id: partialRecovery?.partialTeamId || form.resume_team_id || "",
      }
      const response = await apiFetch("/api/equipes-nationales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ row: payload }),
      })
      const result = await response.json()
      if (!response.ok) {
        if (result.code === "PARTIAL_DELEGATION_CREATION" && result.details?.partialTeamId) {
          setPartialRecovery(result.details as PartialDelegationRecovery)
          setForm((current) => ({ ...current, resume_team_id: result.details.partialTeamId }))
        }
        throw new Error(result.error || "Création impossible.")
      }
      toast.success(partialRecovery ? "Rattachements fédéraux complétés." : "Délégation créée.")
      setPartialRecovery(null)
      setCreateOpen(false)
      router.push(`/dashboard/equipes-nationales/${encodeURIComponent(result.row.id_equipe_nationale)}`)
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
    <div className="min-w-0">
      <Header
        title="Équipes nationales"
        subtitle="Délégations constituées par compétition, sélections et campagnes"
      />
      <main className="min-w-0 space-y-4 p-4 md:p-6">
        {loadError ? (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-destructive">
            {loadError}
          </p>
        ) : (
          <>
            {/* Barre unique : recherche, filtres et bouton principal */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[14rem] flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  className="pl-9"
                  aria-label="Rechercher une délégation"
                  placeholder="Rechercher une délégation ou une compétition…"
                  value={query}
                  onChange={(event) => changeFilter(() => setQuery(event.target.value))}
                />
              </div>

              <Select value={seasonFilter} onValueChange={(value) => changeFilter(() => setSeasonFilter(value))}>
                <SelectTrigger className="w-full sm:w-36" aria-label="Filtrer par saison">
                  <SelectValue placeholder="Saison" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tous">Toutes saisons</SelectItem>
                  {(references.seasons || []).map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={competitionFilter}
                onValueChange={(value) => changeFilter(() => setCompetitionFilter(value))}
              >
                <SelectTrigger className="w-full sm:w-44" aria-label="Filtrer par compétition">
                  <SelectValue placeholder="Compétition" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tous">Toutes compétitions</SelectItem>
                  {(references.competitions || []).map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={federationFilter}
                onValueChange={(value) => changeFilter(() => setFederationFilter(value))}
              >
                <SelectTrigger className="w-full sm:w-40" aria-label="Filtrer par fédération">
                  <SelectValue placeholder="Fédération" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tous">Toutes fédérations</SelectItem>
                  {references.federations.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={statusFilter} onValueChange={(value) => changeFilter(() => setStatusFilter(value))}>
                <SelectTrigger className="w-full sm:w-36" aria-label="Filtrer par statut">
                  <SelectValue placeholder="Statut" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tous">Tous statuts</SelectItem>
                  <SelectItem value="ACTIF">Actif</SelectItem>
                  <SelectItem value="INACTIF">Inactif</SelectItem>
                </SelectContent>
              </Select>

              {canEdit && (
                <Button className="w-full sm:ml-auto sm:w-auto" onClick={openCreateSheet}>
                  <Plus className="mr-2 h-4 w-4" />
                  Nouvelle délégation
                </Button>
              )}
            </div>

            <Card className="min-w-0 overflow-hidden border-border/80 bg-[#0b233d]">
              <CardContent className="p-0">
                <div className="hidden lg:block">
                  <Table className="w-full table-fixed">
                    <TableHeader>
                      <TableRow className="border-border/70 hover:bg-transparent">
                        <TableHead className="w-[30%] text-[11px] uppercase tracking-wider text-muted-foreground">
                          Délégation
                        </TableHead>
                        <TableHead className="w-[11%] text-[11px] uppercase tracking-wider text-muted-foreground">
                          Saison
                        </TableHead>
                        <TableHead className="w-[27%] text-[11px] uppercase tracking-wider text-muted-foreground">
                          Compétition de référence
                        </TableHead>
                        <TableHead className="w-[10%] text-right text-[11px] uppercase tracking-wider text-muted-foreground">
                          Participants
                        </TableHead>
                        <TableHead className="w-[9%] text-right text-[11px] uppercase tracking-wider text-muted-foreground">
                          Campagnes
                        </TableHead>
                        <TableHead className="w-[8%] text-[11px] uppercase tracking-wider text-muted-foreground">
                          Statut
                        </TableHead>
                        <TableHead className="w-[5%] text-right" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {visible.map((team) => {
                        const counts = countsFor(team.id_equipe_nationale)
                        const compTitle = competitionName(team)
                        return (
                          <TableRow key={team.id_equipe_nationale} className="border-border/60 hover:bg-[#102d49]/70">
                            <TableCell className="py-2.5">
                              <Link
                                href={`/dashboard/equipes-nationales/${encodeURIComponent(team.id_equipe_nationale)}`}
                                title={neutral(team.nom_equipe_nationale)}
                                className="block truncate font-semibold text-foreground hover:text-primary hover:underline"
                              >
                                {neutral(team.nom_equipe_nationale)}
                              </Link>
                              <p className="truncate font-mono text-[11px] text-muted-foreground">
                                {neutral(team.id_equipe_nationale)}
                              </p>
                            </TableCell>
                            <TableCell className="truncate py-2.5 text-sm">{seasonLabel(team)}</TableCell>
                            <TableCell className="py-2.5 text-sm" title={compTitle}>
                              <span className="block truncate text-foreground/90">{compTitle}</span>
                            </TableCell>
                            <TableCell className="py-2.5 text-right text-sm font-semibold tabular-nums">
                              {counts.selectedMembers}
                            </TableCell>
                            <TableCell className="py-2.5 text-right text-sm font-semibold tabular-nums">
                              {counts.campaigns}
                            </TableCell>
                            <TableCell className="py-2.5">
                              <Badge
                                variant="outline"
                                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${delegationStatusBadgeClass(
                                  team.statut,
                                )}`}
                              >
                                {team.statut === "ACTIF" ? "Actif" : neutral(team.statut)}
                              </Badge>
                            </TableCell>
                            <TableCell className="py-2.5 text-right">{detailButton(team)}</TableCell>
                          </TableRow>
                        )
                      })}
                      {!visible.length && (
                        <TableRow>
                          <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                            {teams.length
                              ? "Aucune délégation ne correspond aux filtres sélectionnés."
                              : "Aucune délégation enregistrée pour le moment."}
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>

                <div className="grid min-w-0 gap-2.5 p-3 sm:grid-cols-2 lg:hidden">
                  {visible.map((team) => {
                    const counts = countsFor(team.id_equipe_nationale)
                    return (
                      <article
                        key={team.id_equipe_nationale}
                        className="min-w-0 rounded-xl border border-border/70 bg-[#082038]/70 p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <Link
                              href={`/dashboard/equipes-nationales/${encodeURIComponent(team.id_equipe_nationale)}`}
                              className="block truncate font-semibold hover:text-primary hover:underline"
                            >
                              {neutral(team.nom_equipe_nationale)}
                            </Link>
                            <p className="truncate font-mono text-[11px] text-muted-foreground">
                              {neutral(team.id_equipe_nationale)} · {seasonLabel(team)}
                            </p>
                          </div>
                          {detailButton(team)}
                        </div>
                        <p className="mt-2 truncate text-xs text-muted-foreground">{competitionName(team)}</p>
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                          <Badge
                            variant="outline"
                            className={`rounded-full text-xs ${delegationStatusBadgeClass(team.statut)}`}
                          >
                            {team.statut === "ACTIF" ? "Actif" : neutral(team.statut)}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {counts.selectedMembers} participant(s) · {counts.campaigns} campagne(s)
                          </span>
                        </div>
                      </article>
                    )
                  })}
                  {!visible.length && (
                    <p className="py-10 text-center text-sm text-muted-foreground sm:col-span-2">
                      {teams.length
                        ? "Aucune délégation ne correspond aux filtres sélectionnés."
                        : "Aucune délégation enregistrée pour le moment."}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>

            <ListPagination
              total={rows.length}
              pageSize={pageSize}
              currentPage={currentPage}
              pageCount={pageCount}
              pageSizeLabel="Délégations par page"
              onPageSizeChange={(size) => changeFilter(() => setPageSize(size))}
              onPageChange={setPage}
            />
          </>
        )}

        <Sheet
          open={createOpen}
          onOpenChange={(nextOpen) => {
            if (!saving) setCreateOpen(nextOpen)
          }}
        >
          <SheetContent
            className="flex w-full flex-col overflow-hidden p-0 sm:max-w-2xl"
            closeDisabled={saving}
          >
            <SheetHeader className="border-b border-border/80 px-5 py-4">
              <SheetTitle>Nouvelle délégation</SheetTitle>
              <SheetDescription>
                Constituer une délégation pour une compétition précise et rattacher les fédérations représentées.
              </SheetDescription>
            </SheetHeader>
            <NationalTeamForm
              value={form}
              onChange={setForm}
              references={references}
              saving={saving}
              onSubmit={createTeam}
              onCancel={() => setCreateOpen(false)}
              submitError={submitError}
              partialRecovery={partialRecovery}
            />
          </SheetContent>
        </Sheet>
      </main>
    </div>
  )
}
