"use client"

import { useId, useRef, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { federationChanges, FederationEditError, validateFederationChanges, type FederationEditReferences } from "@/lib/federations/edit-model"
import { MapPin, Building2, Globe2, LoaderCircle, NotebookPen, Pencil, ShieldCheck, type LucideIcon } from "lucide-react"
import { toast } from "sonner"
import { apiFetch } from "@/lib/api/client"
import type { Federation } from "@/lib/federations/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { FederationOrganismSelect, useFederationOrganisms } from "@/components/dashboard/federation-organism-select"

type Session = { original: Federation; draft: Federation }
export function FederationEditSheet({ federation, references, triggerLabel = "Modifier", onSaved }: {
  federation: Federation; references?: FederationEditReferences; triggerLabel?: string; onSaved?: (updated: Federation) => void
}) {
  const router = useRouter()
  const prefix = useId()
  const [session, setSession] = useState<Session | null>(null)
  const [selectedId, setSelectedId] = useState(federation.id_federation)
  const [saving, setSaving] = useState(false)
  const [creatingOrganism, setCreatingOrganism] = useState(false)
  const organismGuard = useRef(false)
  const [error, setError] = useState("")
  const [fieldError, setFieldError] = useState<keyof Federation | null>(null)
  const guard = useRef(false)
  const saved = useRef<{ source: Federation; draft: Federation } | null>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const errorBox = useRef<HTMLParagraphElement>(null)
  const open = session !== null && session.draft.id_federation === federation.id_federation
  const row = session?.draft
  const organismSource = useFederationOrganisms(open)
  function organismBusy(busy: boolean) { organismGuard.current = busy; setCreatingOrganism(busy) }

  // Reset only on a different record, never on a refresh of the same record.
  // Updating this guarded state before commit also prevents an A → B → A revival.
  if (selectedId !== federation.id_federation) {
    setSelectedId(federation.id_federation)
    setSession(null)
    setError("")
    setFieldError(null)
  }

  function changeOpen(next: boolean) {
    if (guard.current || organismGuard.current) return
    setError("")
    setFieldError(null)
    if (!next) { setSession(null); return }
    const initial = saved.current?.source === federation ? saved.current.draft : federation
    setSession({ original: initial, draft: { ...initial } })
  }
  function update(key: keyof Federation, value: string) {
    setSession(current => current ? { ...current, draft: { ...current.draft, [key]: value } } : null)
    setError("")
    setFieldError(null)
  }
  function fail(message: string, field: keyof Federation | null = null) {
    setError(message)
    setFieldError(field)
    requestAnimationFrame(() => {
      const target = field ? document.getElementById(prefix + field) : errorBox.current
      target?.focus()
      ;(field ? target?.parentElement : target)?.scrollIntoView({ block: "nearest" })
    })
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (guard.current || organismGuard.current || !session || !open) return
    const normalized = Object.fromEntries(Object.entries(federationChanges(session.original, session.draft)).map(([key,value])=>[key,String(value).trim()]))
    const submitted = { ...session, draft: { ...session.draft, ...normalized } }
    const changes = federationChanges(submitted.original, submitted.draft)
    try { validateFederationChanges(Object.fromEntries(Object.entries(changes).map(([key,value])=>[key,String(value).trim()]))) }
    catch(cause) { if(cause instanceof FederationEditError) fail(cause.message,cause.field); return }
    guard.current = true
    setSaving(true)
    setError("")
    setFieldError(null)
    try {
      let response: Response
      try {
        response = await apiFetch("/api/federations/identification", {
          method: "PUT", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: submitted.draft.id_federation, row: changes }),
        })
      } catch {
        fail("Connexion interrompue. La sauvegarde n’a pas pu être confirmée. Vérifiez la fiche avant de réessayer.")
        return
      }
      const result = await response.json().catch(() => null) as { ok?: boolean; error?: string; refreshWarning?: boolean; field?: keyof Federation } | null
      if (!response.ok) {
        fail(response.status === 400 ? result?.error || "Vérifiez les informations saisies."
          : response.status === 403 ? "Vous n’êtes pas autorisé à modifier cette fédération."
          : "Le service est momentanément indisponible. Vos saisies sont conservées.",
          response.status === 400 && result?.field ? result.field
          : response.status === 400 && result?.error === "Entité continentale inconnue" ? "id_entite_continentale"
          : response.status === 400 && result?.error === "Entité internationale inconnue" ? "id_entite_internationale" : null)
        return
      }
      if (result?.ok !== true) {
        fail("La sauvegarde n’a pas pu être confirmée. Vérifiez la fiche avant de réessayer.")
        return
      }
      saved.current = { source: federation, draft: submitted.draft }
      setSession(null)
      let refreshWarning = result.refreshWarning === true
      try { onSaved?.(submitted.draft); router.refresh() }
      catch { refreshWarning = true }
      if (refreshWarning) toast.warning("Modifications enregistrées. Actualisation de l’affichage indisponible : rechargez la fiche.")
      else toast.success("Modifications de la fédération enregistrées.")
    } finally { guard.current = false; setSaving(false) }
  }
  const field = (key: keyof Federation, label: string, date = false) => {
    const value = row?.[key] ?? ""
    const historicalDate = date && value !== "" && !/^\d{4}-\d{2}-\d{2}$/.test(value)
    return <div className="min-w-0 space-y-2"><Label htmlFor={prefix + key}>{label}</Label>
      <Input id={prefix + key} type={date && !historicalDate ? "date" : key === "email" ? "email" : key === "telephone" ? "tel" : "text"} value={value} onChange={event => update(key, event.target.value)} aria-invalid={fieldError === key} aria-describedby={fieldError === key ? prefix + key + "-error" : historicalDate ? prefix + key + "-help" : undefined} />
      {fieldError === key && <p id={prefix + key + "-error"} role="alert" className="text-sm text-destructive">{error}</p>}
      {historicalDate && <p id={prefix + key + "-help"} className="text-xs text-muted-foreground">Date historique conservée telle quelle.</p>}
    </div>
  }
  const choice = (key: keyof Federation, label: string, options: [string, string][]) => {
    const value = row?.[key] ?? ""
    const historical = value !== "" && !options.some(([id]) => id === value)
    return <div className="min-w-0 space-y-2"><Label htmlFor={prefix + key}>{label}</Label>
      <Select value={value || "__empty__"} onValueChange={next => update(key, next === "__empty__" ? "" : next)} disabled={saving}>
        <SelectTrigger id={prefix + key} className="w-full" aria-invalid={fieldError === key} aria-describedby={fieldError === key ? prefix + key + "-error" : historical ? prefix + key + "-help" : undefined}><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="__empty__">Non renseigné</SelectItem>{historical && <SelectItem value={value}>{value} — valeur conservée</SelectItem>}{options.map(([id, text]) => <SelectItem key={id} value={id}>{text}</SelectItem>)}</SelectContent>
      </Select>
      {fieldError === key && <p id={prefix + key + "-error"} role="alert" className="text-sm text-destructive">{error}</p>}
      {historical && <p id={prefix + key + "-help"} className="text-xs text-muted-foreground">Valeur historique absente des options proposées. Elle reste conservée tant que vous ne la modifiez pas.</p>}
    </div>
  }
  return <Sheet open={open} onOpenChange={changeOpen}>
    <SheetTrigger asChild><Button variant="outline" size="sm" disabled={saving}><Pencil className="size-4" aria-hidden="true" />{triggerLabel}</Button></SheetTrigger>
    <SheetContent side="right" className="w-full gap-0 overflow-hidden sm:max-w-2xl" closeLabel="Fermer le formulaire" closeDisabled={saving || creatingOrganism}
      onOpenAutoFocus={event => { event.preventDefault(); titleRef.current?.focus({ preventScroll: true }) }}>
      <SheetHeader className="max-h-[30dvh] shrink-0 overflow-y-auto border-b pr-12"><SheetTitle ref={titleRef} tabIndex={-1}>Modifier la fédération</SheetTitle><SheetDescription className="break-words [overflow-wrap:anywhere]">{row?.nom_federation || federation.nom_federation} · {row?.sigle_federation || row?.id_federation}. Modifiez les informations de la fédération et les coordonnées de son entité nationale.</SheetDescription></SheetHeader>
      {row && <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col" aria-busy={saving || creatingOrganism}>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6">
          <fieldset disabled={saving} className="min-w-0 space-y-6">
            <FormSection prefix={prefix} number="01" title="Identification" icon={Building2}>
              <dl className="grid min-w-0 gap-4 sm:grid-cols-2">{[["Identifiant", row.id_federation], ["Entité nationale", row.id_entite], ["Sport", row.nom_sport || row.id_sport]].map(([label,value])=><div key={label} className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="break-words text-sm font-medium">{value || "Non renseigné"}</dd></div>)}</dl>
              <p className="text-xs text-muted-foreground">Les identifiants et le sport sont protégés. Un changement de sport nécessiterait la vérification des structures et affiliations existantes.</p>
              <p className="text-xs text-muted-foreground">En cas de modification, le nom officiel est obligatoire. Le sigle est facultatif.</p>
              <div className="grid min-w-0 gap-4 sm:grid-cols-2">{field("nom_federation", "Nom officiel")}{field("sigle_federation", "Sigle")}{choice("id_categorie_entite", "Catégorie de fédération", (references?.categories || []).map(item=>[item.id,item.label]))}</div>
              {!references?.categories.length && <p className="text-xs text-muted-foreground">Référentiel des catégories indisponible. La valeur enregistrée est conservée.</p>}
            </FormSection>
            <FormSection prefix={prefix} number="02" title="Reconnaissance nationale" icon={ShieldCheck}>
              <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                {choice("statut_reconnaissance_ministere", "Reconnaissance ministérielle", [["RECONNUE", "Reconnue"], ["NON_RECONNUE", "Non reconnue"], ["EN_ATTENTE", "En attente"]])}
                {field("date_reconnaissance_nationale", "Date de reconnaissance nationale", true)}
                {choice("statut_affiliation_coc", "Affiliation au COC", [["AFFILIEE", "Affiliée"], ["NON_AFFILIEE", "Non affiliée"], ["SUSPENDUE", "Suspendue"]])}
                {field("date_affiliation_coc", "Date d’affiliation au COC", true)}
              </div>
            </FormSection>
            <FormSection prefix={prefix} number="03" title="Rattachements" icon={Globe2}>
              <p className="text-xs text-muted-foreground">Recherchez un organisme par son nom ou son sigle. Un champ vide indique l’absence de rattachement.</p>
              <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                <div className="min-w-0"><FederationOrganismSelect id={prefix + "id_entite_continentale"} kind="continental" value={row.id_entite_continentale} fallbackName={row.nom_entite_continentale} source={organismSource} disabled={saving || creatingOrganism} invalid={fieldError === "id_entite_continentale"} errorId={fieldError === "id_entite_continentale" ? prefix + "id_entite_continentale-error" : undefined} onBusy={organismBusy} onChange={(id, label) => { update("id_entite_continentale", id); update("nom_entite_continentale", label) }} />{fieldError === "id_entite_continentale" && <p id={prefix + "id_entite_continentale-error"} role="alert" className="text-sm text-destructive">{error}</p>}</div>{field("date_affiliation_continentale", "Date d’affiliation continentale", true)}
                <div className="min-w-0"><FederationOrganismSelect id={prefix + "id_entite_internationale"} kind="international" value={row.id_entite_internationale} fallbackName={row.nom_entite_internationale} source={organismSource} disabled={saving || creatingOrganism} invalid={fieldError === "id_entite_internationale"} errorId={fieldError === "id_entite_internationale" ? prefix + "id_entite_internationale-error" : undefined} onBusy={organismBusy} onChange={(id, label) => { update("id_entite_internationale", id); update("nom_entite_internationale", label) }} />{fieldError === "id_entite_internationale" && <p id={prefix + "id_entite_internationale-error"} role="alert" className="text-sm text-destructive">{error}</p>}</div>{field("date_affiliation_internationale", "Date d’affiliation internationale", true)}
              </div>
            </FormSection>
            <FormSection prefix={prefix} number="04" title="Coordonnées" icon={MapPin}>
              <p className="text-xs text-muted-foreground">Coordonnées de l’entité nationale, distinctes de celles des personnes de contact.</p>
              {field("adresse_siege", "Adresse du siège")}
              <div className="grid min-w-0 gap-4 sm:grid-cols-2">{field("telephone", "Téléphone")}{field("email", "E-mail")}</div>
              {field("site_web", "Site web")}
            </FormSection>
            <FormSection prefix={prefix} number="05" title="Informations administratives" icon={NotebookPen}>
              {choice("statut", "Statut", [["Actif", "Actif"], ["Inactif", "Inactif"]])}
              <div className="space-y-2"><Label htmlFor={prefix + "observations"}>Observations</Label><Textarea id={prefix + "observations"} value={row.observations} onChange={event => update("observations", event.target.value)} className="min-h-32 [overflow-wrap:anywhere]" /></div>
            </FormSection>
            <p className="text-sm text-muted-foreground">Le logo et les désignations de contact se gèrent dans les <Link className="text-primary underline underline-offset-4" href={`/dashboard/federations/${encodeURIComponent(federation.id_federation)}/parametres`} onClick={event=>{if(guard.current || organismGuard.current) event.preventDefault()}}>paramètres de la fédération</Link>. Les coordonnées personnelles restent dans les fiches Acteur.</p>
          </fieldset>
          {error && !fieldError && <p id={prefix + "-error"} ref={errorBox} tabIndex={-1} role="alert" className="mt-5 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground focus-visible:outline-2">{error}</p>}
        </div>
        <SheetFooter className="shrink-0 border-t sm:flex-row sm:justify-end"><Button type="button" variant="outline" disabled={saving || creatingOrganism} onClick={() => changeOpen(false)}>Annuler</Button><Button type="submit" disabled={saving || creatingOrganism}>{saving && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}{saving ? "Enregistrement…" : "Enregistrer les modifications"}</Button></SheetFooter>
      </form>}
    </SheetContent>
  </Sheet>
}

function FormSection({ prefix, number, title, icon: Icon, children }: { prefix: string; number: string; title: string; icon: LucideIcon; children: ReactNode }) {
  return <section className="min-w-0 space-y-4 border-t border-border/70 pt-4" aria-labelledby={prefix + number}>
    <h3 id={prefix + number} className="flex items-center gap-3 text-base font-semibold"><span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40"><Icon className="size-4" aria-hidden="true" /></span><span className="font-mono text-sm text-muted-foreground" aria-hidden="true">{number}</span>{title}</h3>{children}
  </section>
}
