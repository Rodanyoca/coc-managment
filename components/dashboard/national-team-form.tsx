"use client"

import { useMemo, useState } from "react"
import { AlertTriangle, Building2, Check, FileText, Search, Trophy, X } from "lucide-react"
import { ActorSearchSelect } from "@/components/dashboard/actor-search-select"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { formatDateFr } from "@/lib/competitions/format"
import type { NationalTeam, NationalTeamReferences } from "@/lib/equipes-nationales/types"
import { proposeDelegationName } from "@/lib/equipes-nationales/validation"

export const emptyNationalTeamForm = {
  id_saison: "",
  id_competition: "",
  nom_equipe_nationale: "",
  federation_ids: [] as string[],
  statut: "ACTIF",
  observation: "",
  observations: "",
  resume_team_id: "",
}

export type NationalTeamFormValue = typeof emptyNationalTeamForm

export type PartialDelegationRecovery = {
  partialTeamId: string
  attachedFederationIds: string[]
  missingFederationIds: string[]
}

export const nationalTeamToForm = (team: NationalTeam): NationalTeamFormValue => ({
  id_saison: team.id_saison || "",
  id_competition: team.id_competition || "",
  nom_equipe_nationale: team.nom_equipe_nationale || "",
  federation_ids: [...(team.federation_ids || [])],
  statut: team.statut || "ACTIF",
  observation: team.observation || team.observations || "",
  observations: team.observation || team.observations || "",
  resume_team_id: "",
})

export function NationalTeamForm({
  value,
  onChange,
  references,
  saving,
  onSubmit,
  onCancel,
  editing = false,
  submitError,
  partialRecovery,
}: {
  value: NationalTeamFormValue
  onChange: (value: NationalTeamFormValue) => void
  references: NationalTeamReferences
  saving: boolean
  onSubmit: () => void
  onCancel?: () => void
  editing?: boolean
  submitError?: string
  partialRecovery?: PartialDelegationRecovery | null
}) {
  const [nameEditedManually, setNameEditedManually] = useState(editing)
  const [attemptedSubmit, setAttemptedSubmit] = useState(false)
  const [federationSearch, setFederationSearch] = useState("")

  const competitionOptions = useMemo(
    () =>
      (references.competitions || []).map((item) => {
        const meta = [
          item.edition,
          item.dateStart ? formatDateFr(item.dateStart) : "",
          item.location,
        ]
          .filter(Boolean)
          .join(" · ")
        return {
          id: item.id,
          label: meta ? `${item.label} (${meta})` : item.label,
        }
      }),
    [references.competitions],
  )

  const selectedCompetition = (references.competitions || []).find((item) => item.id === value.id_competition)

  const federationLabel = (id: string) => {
    const found = references.federations.find((item) => item.id === id)
    if (!found) return id
    return found.secondary && found.secondary !== found.label ? `${found.label} — ${found.secondary}` : found.label
  }

  const federationShortLabel = (id: string) => {
    const found = references.federations.find((item) => item.id === id)
    return found?.label || id
  }

  const filteredFederations = useMemo(() => {
    const query = federationSearch.trim().toLocaleLowerCase("fr")
    const list = references.federations
    if (!query) return list
    return list.filter((item) =>
      `${item.label} ${item.secondary || ""} ${item.id}`.toLocaleLowerCase("fr").includes(query),
    )
  }, [references.federations, federationSearch])

  const selectedFedSet = useMemo(() => new Set(value.federation_ids), [value.federation_ids])

  const seasonMissing = attemptedSubmit && !value.id_saison.trim()
  const competitionMissing = attemptedSubmit && !value.id_competition.trim()
  const nameMissing = attemptedSubmit && !value.nom_equipe_nationale.trim()
  const federationsMissing = attemptedSubmit && value.federation_ids.length < 1

  function handleCompetitionChange(nextCompetitionId: string) {
    const selected = (references.competitions || []).find((item) => item.id === nextCompetitionId)
    const suggestedName = proposeDelegationName(selected)
    const shouldAutofill = !editing && (!nameEditedManually || !value.nom_equipe_nationale.trim())
    onChange({
      ...value,
      id_competition: nextCompetitionId,
      nom_equipe_nationale: shouldAutofill ? suggestedName : value.nom_equipe_nationale,
    })
  }

  function handleNameChange(nextName: string) {
    setNameEditedManually(nextName.trim().length > 0)
    onChange({ ...value, nom_equipe_nationale: nextName })
  }

  function toggleFederation(federationId: string) {
    const exists = selectedFedSet.has(federationId)
    const next = exists
      ? value.federation_ids.filter((id) => id !== federationId)
      : [...value.federation_ids, federationId]
    onChange({ ...value, federation_ids: next })
  }

  function handleObservationChange(nextObservation: string) {
    onChange({ ...value, observation: nextObservation, observations: nextObservation })
  }

  function handleSubmit() {
    setAttemptedSubmit(true)
    if (
      !value.id_saison.trim() ||
      !value.id_competition.trim() ||
      !value.nom_equipe_nationale.trim() ||
      value.federation_ids.length < 1
    ) {
      return
    }
    onSubmit()
  }

  const recoveryLocked = Boolean(partialRecovery?.partialTeamId)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-5 overflow-y-auto px-4 pb-6 pt-2">
        {partialRecovery && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm text-amber-900 dark:text-amber-200"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-medium">
                Délégation créée ({partialRecovery.partialTeamId}), rattachements fédéraux incomplets.
              </p>
              <p className="text-xs">
                Vos saisies sont conservées. Cliquez sur « Compléter les rattachements » pour enregistrer uniquement les
                fédérations manquantes ({partialRecovery.missingFederationIds.map(federationShortLabel).join(", ")}) sans
                créer de doublon.
              </p>
            </div>
          </div>
        )}

        {submitError && !partialRecovery && (
          <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-sm text-destructive">
            {submitError}
          </div>
        )}

        {/* Section 01 — Contexte et identification */}
        <section className="space-y-4 rounded-xl border border-border/80 bg-card/60 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Trophy className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>01 Contexte et identification</span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label className="text-sm font-medium text-muted-foreground">Saison *</Label>
              <Select
                disabled={saving || recoveryLocked}
                value={value.id_saison}
                onValueChange={(next) => onChange({ ...value, id_saison: next })}
              >
                <SelectTrigger className="w-full" aria-label="Saison" aria-invalid={seasonMissing}>
                  <SelectValue placeholder="Sélectionner une saison" />
                </SelectTrigger>
                <SelectContent>
                  {(references.seasons || []).map((season) => (
                    <SelectItem key={season.id} value={season.id}>
                      {season.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {seasonMissing && <p className="text-xs text-destructive">La saison est obligatoire.</p>}
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label className="text-sm font-medium text-muted-foreground">Compétition de référence *</Label>
              <ActorSearchSelect
                disabled={saving || recoveryLocked}
                value={value.id_competition}
                onValueChange={handleCompetitionChange}
                options={competitionOptions}
                placeholder="Rechercher et sélectionner une compétition"
              />
              {competitionMissing && (
                <p className="text-xs text-destructive">La compétition de référence est obligatoire.</p>
              )}
              {selectedCompetition && (
                <p className="text-xs text-muted-foreground">
                  Période :{" "}
                  <span className="font-medium text-foreground">
                    {selectedCompetition.dateStart ? formatDateFr(selectedCompetition.dateStart) : "—"} —{" "}
                    {selectedCompetition.dateEnd ? formatDateFr(selectedCompetition.dateEnd) : "—"}
                  </span>
                  {selectedCompetition.location ? ` · ${selectedCompetition.location}` : ""}
                </p>
              )}
              {!competitionOptions.length && (
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  Aucune compétition disponible dans le référentiel Compétitions. Créez d’abord une compétition.
                </p>
              )}
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label className="text-sm font-medium text-muted-foreground">Nom de la délégation *</Label>
              <Input
                disabled={saving || recoveryLocked}
                value={value.nom_equipe_nationale}
                onChange={(event) => handleNameChange(event.target.value)}
                placeholder="Ex. TEAM LÉOPARD — JA ACCRA 2024"
                aria-invalid={nameMissing}
              />
              {nameMissing ? (
                <p className="text-xs text-destructive">Le nom de la délégation est obligatoire.</p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Proposition automatique basée sur la compétition choisie, librement modifiable.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Section 02 — Fédérations représentées */}
        <section className="space-y-4 rounded-xl border border-border/80 bg-card/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <Building2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>02 Fédérations représentées *</span>
            </div>
            <Badge variant="outline" className="tabular-nums">
              {value.federation_ids.length} sélectionnée{value.federation_ids.length > 1 ? "s" : ""}
            </Badge>
          </div>

          <p className="text-xs text-muted-foreground">
            Une délégation peut regrouper plusieurs fédérations nationales pour la même compétition. Chaque fédération est
            enregistrée distinctement.
          </p>

          {value.federation_ids.length > 0 && (
            <div className="flex flex-wrap gap-1.5" aria-label="Fédérations sélectionnées">
              {value.federation_ids.map((fedId) => (
                <Badge key={fedId} variant="secondary" className="gap-1.5 py-1 pl-2.5 pr-1.5">
                  <span>{federationShortLabel(fedId)}</span>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => toggleFederation(fedId)}
                    aria-label={`Retirer ${federationShortLabel(fedId)}`}
                    className="rounded-full p-0.5 transition-colors hover:bg-background/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              value={federationSearch}
              onChange={(event) => setFederationSearch(event.target.value)}
              placeholder="Filtrer les fédérations…"
              aria-label="Rechercher une fédération à rattacher"
              disabled={saving}
            />
          </div>

          <div
            role="group"
            aria-label="Liste des fédérations représentées"
            className="max-h-52 space-y-1 overflow-y-auto rounded-lg border border-border/70 bg-background/40 p-2"
          >
            {filteredFederations.map((fed) => {
              const checked = selectedFedSet.has(fed.id)
              return (
                <button
                  key={fed.id}
                  type="button"
                  disabled={saving}
                  onClick={() => toggleFederation(fed.id)}
                  aria-pressed={checked}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors ${
                    checked
                      ? "bg-primary/15 font-medium text-foreground ring-1 ring-primary/40"
                      : "hover:bg-muted/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span className="min-w-0 break-words">{federationLabel(fed.id)}</span>
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                      checked ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"
                    }`}
                    aria-hidden="true"
                  >
                    {checked && <Check className="h-3 w-3" />}
                  </span>
                </button>
              )
            })}
            {!filteredFederations.length && (
              <p className="py-4 text-center text-xs text-muted-foreground">Aucune fédération ne correspond à la recherche.</p>
            )}
          </div>

          {federationsMissing && (
            <p className="text-xs text-destructive">
              Sélectionnez au moins une fédération représentée pour enregistrer la délégation.
            </p>
          )}
        </section>

        {/* Section 03 — Statut et observations */}
        <section className="space-y-4 rounded-xl border border-border/80 bg-card/60 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>03 Statut et observations</span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-muted-foreground">Statut *</Label>
              <Select
                disabled={saving || recoveryLocked}
                value={value.statut}
                onValueChange={(next) => onChange({ ...value, statut: next })}
              >
                <SelectTrigger className="w-full" aria-label="Statut de la délégation">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIF">Actif</SelectItem>
                  <SelectItem value="INACTIF">Inactif</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label className="text-sm font-medium text-muted-foreground">Observation</Label>
              <Textarea
                disabled={saving || recoveryLocked}
                value={value.observation}
                onChange={(event) => handleObservationChange(event.target.value)}
                placeholder="Précisions éventuelles sur la délégation, les objectifs ou le cadre de participation…"
              />
            </div>
          </div>
        </section>
      </div>

      {/* Pied de tiroir fixe */}
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/80 bg-background/95 px-4 py-3 backdrop-blur">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
            Annuler
          </Button>
        )}
        <Button type="button" disabled={saving} onClick={handleSubmit}>
          {saving
            ? "Enregistrement…"
            : recoveryLocked
              ? "Compléter les rattachements"
              : editing
                ? "Enregistrer les modifications"
                : "Enregistrer la délégation"}
        </Button>
      </div>
    </div>
  )
}
