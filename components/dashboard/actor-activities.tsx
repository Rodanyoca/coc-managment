"use client"

import { useCanRead } from "@/components/dashboard/access-context"
import { apiFetch } from "@/lib/api/client"

import Link from "next/link"
import { Eye, Loader2, RefreshCw } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatPeriod } from "@/lib/activites/format"
import type { Activity, ActivityEntity, ActivityParticipant, ActivityReferences } from "@/lib/activites/types"
import { classifySecondaryLoadError, type SecondaryLoadErrorKind } from "@/lib/acteurs/detail-presentation"

type Row = { activity: Activity; participation: ActivityParticipant; entityRelation?: ActivityEntity }
type ActivitiesStore = {
  actorId: string
  status: "idle" | "loading" | "ready" | "error"
  rows: Row[]
  refs: ActivityReferences | null
  errorKind: SecondaryLoadErrorKind | null
  errorMessage: string
}

const IDLE_STORE: Omit<ActivitiesStore, "actorId"> = {
  status: "idle",
  rows: [],
  refs: null,
  errorKind: null,
  errorMessage: "",
}

export function ActorActivities({ actorId }: { actorId: string }) {
  const canReadActivities = useCanRead("AUT-ADM")
  const [store, setStore] = useState<ActivitiesStore>({ actorId, ...IDLE_STORE })
  const controllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      controllerRef.current?.abort()
      controllerRef.current = null
    }
  }, [actorId])

  const load = useCallback(() => {
    if (!canReadActivities) return
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    setStore({ actorId, status: "loading", rows: [], refs: null, errorKind: null, errorMessage: "" })
    void apiFetch(`/api/activites/acteurs/${encodeURIComponent(actorId)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          throw Object.assign(new Error("ACTIVITIES_HTTP_ERROR"), { status: response.status })
        }
        const data = await response.json()
        if (!controller.signal.aborted) {
          setStore({
            actorId,
            status: "ready",
            rows: Array.isArray(data?.rows) ? data.rows : [],
            refs: data?.references ?? null,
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
          refs: null,
          errorKind: classified.kind,
          errorMessage: classified.message,
        })
      })
  }, [actorId, canReadActivities])

  if (!canReadActivities) {
    return (
      <p className="rounded-lg border border-border/60 bg-muted/20 p-4 text-sm text-muted-foreground">
        La consultation des activités nécessite une autorisation active sur le bloc Administration (AUT-ADM).
      </p>
    )
  }

  const current = store.actorId === actorId ? store : { actorId, ...IDLE_STORE }

  if (current.status === "idle") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border/70 bg-muted/15 p-4 text-sm">
        <p className="text-muted-foreground">
          Les participations aux activités sont chargées à la demande.
        </p>
        <Button type="button" size="sm" variant="outline" onClick={load}>
          Charger les activités
        </Button>
      </div>
    )
  }

  if (current.status === "loading") {
    return (
      <p role="status" className="flex items-center gap-2 rounded-lg border border-border/50 p-4 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Chargement des activités…
      </p>
    )
  }

  if (current.status === "error" || !current.refs) {
    return (
      <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        <p>{current.errorMessage || "Impossible de charger les activités."}</p>
        {current.errorKind !== "forbidden" && (
          <Button className="mt-3" size="sm" variant="outline" onClick={load}>
            <RefreshCw className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
            Réessayer
          </Button>
        )}
      </div>
    )
  }

  const refs = current.refs
  const name = (items: ActivityReferences["types"], id: string) => items.find((item) => item.id === id)?.label || "—"
  const sorted = [...current.rows].sort((a, b) => b.activity.date_debut.localeCompare(a.activity.date_debut))

  return (
    <div className="min-w-0 overflow-hidden rounded-lg border">
      <div className="hidden lg:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Activité</TableHead>
              <TableHead>Entité</TableHead>
              <TableHead>Rôle</TableHead>
              <TableHead>Période</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map(({ activity, participation, entityRelation }) => (
              <TableRow key={participation.id_participation}>
                <TableCell className="max-w-64 whitespace-normal font-medium">{activity.nom_activite}</TableCell>
                <TableCell className="whitespace-normal">{entityRelation ? name(refs.entites, entityRelation.id_entite) : "—"}</TableCell>
                <TableCell className="whitespace-normal">{entityRelation ? name(refs.entityRoles, entityRelation.id_role_entite_activite) : "—"}</TableCell>
                <TableCell>{formatPeriod(activity.date_debut, activity.date_fin)}</TableCell>
                <TableCell>
                  <Button asChild variant="ghost" size="icon">
                    <Link href={`/dashboard/activites/${activity.id_activite}`} aria-label={`Voir ${activity.nom_activite}`} title="Voir">
                      <Eye className="h-4 w-4" />
                    </Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!sorted.length && (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                  Aucune activité enregistrée.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="grid min-w-0 gap-3 p-3 sm:grid-cols-2 lg:hidden">
        {sorted.map(({ activity, participation, entityRelation }) => (
          <article key={participation.id_participation} className="min-w-0 rounded-lg border p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="break-words font-medium">{activity.nom_activite}</p>
              <Button asChild variant="ghost" size="icon">
                <Link href={`/dashboard/activites/${activity.id_activite}`} aria-label={`Voir ${activity.nom_activite}`} title="Voir">
                  <Eye className="h-4 w-4" />
                </Link>
              </Button>
            </div>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Entité</dt><dd className="break-words text-right">{entityRelation ? name(refs.entites, entityRelation.id_entite) : "—"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Rôle</dt><dd className="break-words text-right">{entityRelation ? name(refs.entityRoles, entityRelation.id_role_entite_activite) : "—"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Période</dt><dd className="text-right">{formatPeriod(activity.date_debut, activity.date_fin)}</dd></div>
            </dl>
          </article>
        ))}
        {!sorted.length && (
          <p className="py-10 text-center text-sm text-muted-foreground sm:col-span-2">
            Aucune activité enregistrée.
          </p>
        )}
      </div>
    </div>
  )
}
