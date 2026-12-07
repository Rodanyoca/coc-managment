"use client"

import { apiFetch } from "@/lib/api/client"

import Link from "next/link"
import { Eye, Loader2, RefreshCw } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatDateFr } from "@/lib/competitions/format"
import type { AthleteSportHistory } from "@/lib/athletes/sport-history"
import { classifySecondaryLoadError, type SecondaryLoadErrorKind } from "@/lib/acteurs/detail-presentation"

const missing = (value: string, feminine = false) => value || `Non renseign${feminine ? "ée" : "é"}`

type HistoryStatus = "idle" | "loading" | "ready" | "error"
type HistoryStore = {
  actorId: string
  status: HistoryStatus
  data: AthleteSportHistory | null
  errorKind: SecondaryLoadErrorKind | null
  errorMessage: string
}

const IDLE_STORE: Omit<HistoryStore, "actorId"> = {
  status: "idle",
  data: null,
  errorKind: null,
  errorMessage: "",
}

export function useAthleteSportHistory(athleteId: string) {
  const [store, setStore] = useState<HistoryStore>({ actorId: athleteId, ...IDLE_STORE })
  const controllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      controllerRef.current?.abort()
      controllerRef.current = null
    }
  }, [athleteId])

  const load = useCallback(() => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    setStore({
      actorId: athleteId,
      status: "loading",
      data: null,
      errorKind: null,
      errorMessage: "",
    })
    void apiFetch(`/api/athletes/${encodeURIComponent(athleteId)}/sport-history`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          throw Object.assign(new Error("SPORT_HISTORY_HTTP_ERROR"), { status: response.status })
        }
        const body = (await response.json()) as AthleteSportHistory
        if (!controller.signal.aborted) {
          setStore({
            actorId: athleteId,
            status: "ready",
            data: body,
            errorKind: null,
            errorMessage: "",
          })
        }
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return
        const status = typeof cause === "object" && cause && "status" in cause
          ? Number((cause as { status?: unknown }).status)
          : undefined
        const classified = classifySecondaryLoadError(status)
        setStore({
          actorId: athleteId,
          status: "error",
          data: null,
          errorKind: classified.kind,
          errorMessage: classified.message,
        })
      })
  }, [athleteId])

  const current = store.actorId === athleteId ? store : { actorId: athleteId, ...IDLE_STORE }
  return {
    status: current.status,
    data: current.data,
    loading: current.status === "loading",
    error: current.status === "error",
    errorKind: current.errorKind,
    errorMessage: current.errorMessage,
    load,
    retry: load,
  }
}

type State = ReturnType<typeof useAthleteSportHistory>

function LoadState({ state, label }: { state: State; label: string }) {
  if (state.status === "idle") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border/70 bg-muted/15 p-4 text-sm">
        <p className="text-muted-foreground">
          Chargement à la demande pour préserver la fluidité de la fiche ({label}). Une seule lecture alimente les équipes nationales et les participations.
        </p>
        <Button type="button" size="sm" variant="outline" onClick={state.load}>
          Charger l’historique sportif
        </Button>
      </div>
    )
  }
  if (state.loading) {
    return (
      <p role="status" className="flex items-center gap-2 rounded-lg border border-border/50 p-4 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Chargement {label}…
      </p>
    )
  }
  if (state.error) {
    return (
      <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        <p>{state.errorMessage || `Impossible de charger ${label}.`}</p>
        {state.errorKind !== "forbidden" && (
          <Button className="mt-3" size="sm" variant="outline" onClick={state.retry}>
            <RefreshCw className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
            Réessayer
          </Button>
        )}
      </div>
    )
  }
  return null
}

export function AthleteNationalTeams({ state }: { state: State }) {
  if (state.status !== "ready") return <LoadState state={state} label="les équipes nationales" />
  const rows = state.data?.teams || []
  const action = (row: AthleteSportHistory["teams"][number]) => (
    <Button asChild variant="ghost" size="icon">
      <Link href={`/dashboard/equipes-nationales/${row.id_equipe_nationale}`} aria-label={`Voir ${row.nom_equipe_nationale}`}>
        <Eye className="h-4 w-4" />
      </Link>
    </Button>
  )
  return (
    <div className="min-w-0 overflow-hidden rounded-lg border">
      <div className="hidden lg:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Équipe nationale</TableHead>
              <TableHead>Rôle</TableHead>
              <TableHead>Début</TableHead>
              <TableHead>Fin</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id_equipe_nationale}>
                <TableCell className="whitespace-normal font-medium">{missing(row.nom_equipe_nationale)}</TableCell>
                <TableCell>{row.role_equipe}</TableCell>
                <TableCell>{row.date_debut ? formatDateFr(row.date_debut) : "Non renseignée"}</TableCell>
                <TableCell>{row.date_fin ? formatDateFr(row.date_fin) : "Non renseignée"}</TableCell>
                <TableCell><Badge variant="outline">{missing(row.statut)}</Badge></TableCell>
                <TableCell>{action(row)}</TableCell>
              </TableRow>
            ))}
            {!rows.length && (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                  Aucune appartenance à une équipe nationale.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="grid min-w-0 gap-3 p-3 sm:grid-cols-2 lg:hidden">
        {rows.map((row) => (
          <article key={row.id_equipe_nationale} className="min-w-0 rounded-lg border p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="break-words font-medium">{missing(row.nom_equipe_nationale)}</p>
              {action(row)}
            </div>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Rôle</dt><dd>{row.role_equipe}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Début</dt><dd>{row.date_debut ? formatDateFr(row.date_debut) : "Non renseignée"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Fin</dt><dd>{row.date_fin ? formatDateFr(row.date_fin) : "Non renseignée"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Statut</dt><dd><Badge variant="outline">{missing(row.statut)}</Badge></dd></div>
            </dl>
          </article>
        ))}
        {!rows.length && (
          <p className="py-10 text-center text-sm text-muted-foreground sm:col-span-2">
            Aucune appartenance à une équipe nationale.
          </p>
        )}
      </div>
    </div>
  )
}

const fields = [
  ["competition", "Compétition"], ["edition", "Édition"], ["discipline", "Discipline"], ["equipe", "Équipe nationale"], ["campagne", "Campagne"], ["statutSelection", "Statut de sélection"], ["dateSelection", "Date de sélection"], ["effective", "Participation effective"], ["statutParticipation", "Statut de participation"], ["dateParticipation", "Date de participation"],
] as const

export function AthleteSelections({ state }: { state: State }) {
  if (state.status !== "ready") return <LoadState state={state} label="les participations aux compétitions" />
  const rows = state.data?.participations || []
  return (
    <div className="min-w-0">
      <div className="min-w-0 space-y-3">
        <p className="text-xs text-muted-foreground">
          Une sélection reste visible même si aucune participation effective n’est enregistrée.
        </p>
        <div className="grid min-w-0 gap-2">
          {rows.map((row) => (
            <article key={row.id} className="w-full min-w-0 rounded-lg border bg-card p-3">
              <dl className="grid min-w-0 gap-x-4 gap-y-2 text-sm sm:grid-cols-2 xl:grid-cols-5">
                {fields.map(([key, label]) => {
                  const raw = row[key]
                  const value = key === "effective"
                    ? (raw ? "OUI" : "NON")
                    : key === "dateSelection" || key === "dateParticipation"
                      ? (raw ? formatDateFr(String(raw)) : "Non renseignée")
                      : missing(String(raw || ""), key === "competition" || key === "edition")
                  return (
                    <div key={key} className="flex min-w-0 items-start justify-between gap-3 border-b border-border/40 pb-1.5 sm:block sm:border-b-0 sm:pb-0">
                      <dt className="text-xs text-muted-foreground">{label}</dt>
                      <dd className="break-words text-right font-medium sm:mt-0.5 sm:text-left">
                        {key === "effective" ? <Badge variant={raw ? "default" : "outline"}>{value}</Badge> : value}
                      </dd>
                    </div>
                  )
                })}
              </dl>
            </article>
          ))}
          {!rows.length && (
            <p className="rounded-lg border p-6 text-center text-sm text-muted-foreground">
              Aucune campagne engagée pour cet athlète.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
