"use client"

import { apiFetch } from "@/lib/api/client"

import Link from "next/link"
import { Eye, Loader2, RefreshCw } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatDateFr } from "@/lib/competitions/format"
import type { NationalTeam, NationalTeamMember } from "@/lib/equipes-nationales/types"
import { classifySecondaryLoadError, type SecondaryLoadErrorKind } from "@/lib/acteurs/detail-presentation"

type Row = { team: NationalTeam; member: NationalTeamMember }
type TeamsStore = {
  actorId: string
  status: "idle" | "loading" | "ready" | "error"
  rows: Row[]
  errorKind: SecondaryLoadErrorKind | null
  errorMessage: string
}

const IDLE_STORE: Omit<TeamsStore, "actorId"> = {
  status: "idle",
  rows: [],
  errorKind: null,
  errorMessage: "",
}

export function ActorNationalTeams({ actorId }: { actorId: string }) {
  const [store, setStore] = useState<TeamsStore>({ actorId, ...IDLE_STORE })
  const controllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      controllerRef.current?.abort()
      controllerRef.current = null
    }
  }, [actorId])

  const load = useCallback(() => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    setStore({ actorId, status: "loading", rows: [], errorKind: null, errorMessage: "" })
    void apiFetch(`/api/equipes-nationales/acteurs/${encodeURIComponent(actorId)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          throw Object.assign(new Error("NATIONAL_TEAMS_HTTP_ERROR"), { status: response.status })
        }
        const data = await response.json()
        if (!controller.signal.aborted) {
          setStore({
            actorId,
            status: "ready",
            rows: Array.isArray(data?.rows) ? data.rows : [],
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
          actorId,
          status: "error",
          rows: [],
          errorKind: classified.kind,
          errorMessage: classified.message,
        })
      })
  }, [actorId])

  const current = store.actorId === actorId ? store : { actorId, ...IDLE_STORE }

  if (current.status === "idle") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border/70 bg-muted/15 p-4 text-sm">
        <p className="text-muted-foreground">
          Les appartenances aux équipes nationales sont chargées à la demande.
        </p>
        <Button type="button" size="sm" variant="outline" onClick={load}>
          Charger les équipes nationales
        </Button>
      </div>
    )
  }

  if (current.status === "loading") {
    return (
      <p role="status" className="flex items-center gap-2 rounded-lg border border-border/50 p-4 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Chargement des équipes nationales…
      </p>
    )
  }

  if (current.status === "error") {
    return (
      <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        <p>{current.errorMessage || "Impossible de charger les équipes nationales."}</p>
        {current.errorKind !== "forbidden" && (
          <Button className="mt-3" size="sm" variant="outline" onClick={load}>
            <RefreshCw className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
            Réessayer
          </Button>
        )}
      </div>
    )
  }

  const sorted = [...current.rows].sort((a, b) => b.member.date_debut.localeCompare(a.member.date_debut))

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
            {sorted.map(({ team, member }) => (
              <TableRow key={member.id_membre_equipe_nationale}>
                <TableCell className="whitespace-normal font-medium">{team.nom_equipe_nationale || "Non renseigné"}</TableCell>
                <TableCell className="whitespace-normal">{member.role_equipe || "Non renseigné"}</TableCell>
                <TableCell>{member.date_debut ? formatDateFr(member.date_debut) : "Non renseignée"}</TableCell>
                <TableCell>{member.date_fin ? formatDateFr(member.date_fin) : "Non renseignée"}</TableCell>
                <TableCell><Badge variant="outline">{member.statut || "Non renseigné"}</Badge></TableCell>
                <TableCell>
                  <Button asChild variant="ghost" size="icon">
                    <Link href={`/dashboard/equipes-nationales/${team.id_equipe_nationale}`} aria-label={`Voir ${team.nom_equipe_nationale}`} title="Voir">
                      <Eye className="h-4 w-4" />
                    </Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!sorted.length && (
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
        {sorted.map(({ team, member }) => (
          <article key={member.id_membre_equipe_nationale} className="min-w-0 rounded-lg border p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="break-words font-medium">{team.nom_equipe_nationale || "Non renseigné"}</p>
              <Button asChild variant="ghost" size="icon">
                <Link href={`/dashboard/equipes-nationales/${team.id_equipe_nationale}`} aria-label={`Voir ${team.nom_equipe_nationale}`} title="Voir">
                  <Eye className="h-4 w-4" />
                </Link>
              </Button>
            </div>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Rôle</dt><dd className="break-words text-right">{member.role_equipe || "Non renseigné"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Début</dt><dd>{member.date_debut ? formatDateFr(member.date_debut) : "Non renseignée"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Fin</dt><dd>{member.date_fin ? formatDateFr(member.date_fin) : "Non renseignée"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Statut</dt><dd><Badge variant="outline">{member.statut || "Non renseigné"}</Badge></dd></div>
            </dl>
          </article>
        ))}
        {!sorted.length && (
          <p className="py-10 text-center text-sm text-muted-foreground sm:col-span-2">
            Aucune appartenance à une équipe nationale.
          </p>
        )}
      </div>
    </div>
  )
}
