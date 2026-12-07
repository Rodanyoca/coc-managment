"use client"

import { useEffect, useRef, useState } from "react"
import { Check, ChevronsUpDown, LoaderCircle, Plus } from "lucide-react"
import { toast } from "sonner"
import { apiFetch } from "@/lib/api/client"
import { filterOrganisms, organismCategories, organismLabel, type OrganismKind, type OrganismOption, type OrganismReferences } from "@/lib/federations/organisms-model"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command"

export function useFederationOrganisms(open: boolean) {
  const [references, setReferences] = useState<OrganismReferences | null>(null)
  const [error, setError] = useState("")
  const [attempt, setAttempt] = useState(0)
  const loading = open && !references && !error
  useEffect(() => {
    if (!open || references || error) return
    const controller = new AbortController()
    void (async () => {
      try {
        // This read belongs to the open panel. Do not share an aborted request
        // with a panel reopened before the previous response has completed.
        const response = await apiFetch("/api/federations/organismes", { signal: controller.signal, deduplicate: false })
        const result = await response.json()
        if (!response.ok || !Array.isArray(result.organisms)) throw Error()
        if (!controller.signal.aborted) setReferences(result)
      } catch {
        if (!controller.signal.aborted) setError("Référentiel des organismes indisponible. Les rattachements enregistrés sont conservés.")
      }
    })()
    return () => controller.abort()
  }, [open, attempt, references, error])
  return { references, loading, error, retry: () => { setError(""); setReferences(null); setAttempt(value => value + 1) }, add: (item: OrganismOption) => setReferences(current => current ? { ...current, organisms: [...current.organisms.filter(other => other.id !== item.id), item] } : current) }
}

export function FederationOrganismSelect({ id, kind, value, fallbackName, onChange, source, disabled, invalid, errorId, onBusy }: {
  id: string; kind: OrganismKind; value: string; fallbackName?: string
  onChange: (id: string, label: string) => void
  source: ReturnType<typeof useFederationOrganisms>; disabled: boolean; invalid: boolean; errorId?: string
  onBusy: (busy: boolean) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState("")
  const [acronym, setAcronym] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [existing, setExisting] = useState<OrganismOption | null>(null)
  const lock = useRef(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const { references, loading } = source
  const selected = references?.organisms.find(item => item.id === value)
  const options = filterOrganisms(references?.organisms || [], kind, query)
  const adjective = kind === "continental" ? "continental" : "international"
  const label = `Organisme ${adjective}`
  const missing = value && references && !loading && !source.error && (!selected || selected.categoryId !== organismCategories[kind])
  const choose = (item?: OrganismOption) => { onChange(item?.id || "", item ? organismLabel(item) : ""); setOpen(false); setQuery(""); setCreating(false); setError(""); requestAnimationFrame(() => trigger.current?.focus()) }
  const endCreation = () => { setCreating(false); setError(""); setExisting(null); requestAnimationFrame(() => trigger.current?.focus()) }

  async function create() {
    if (lock.current || disabled) return
    if (!name.trim()) { setError("Saisissez le nom officiel de l’organisme."); return }
    lock.current = true
    setSaving(true)
    onBusy(true)
    setError("")
    setExisting(null)
    try {
      const response = await apiFetch("/api/federations/organismes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, name, acronym }) })
      const result = await response.json()
      if (!response.ok || result.ok !== true || !result.organism?.id) {
        setError(result.error || "La création n’a pas pu être confirmée. Vos saisies sont conservées.")
        if (response.status === 409 && result.existing?.categoryId === organismCategories[kind]) { source.add(result.existing); setExisting(result.existing) }
        return
      }
      source.add(result.organism)
      choose(result.organism)
      toast.success("Organisme créé. Enregistrez les modifications pour rattacher la fédération.")
      requestAnimationFrame(() => trigger.current?.focus())
    } catch { setError("Connexion interrompue. La création n’a pas pu être confirmée. Vos saisies sont conservées ; recherchez l’organisme avant de réessayer.") }
    finally { lock.current = false; setSaving(false); onBusy(false) }
  }

  return <div className="min-w-0 space-y-2">
    <Label htmlFor={id}>{label}</Label>
    <Popover open={open} onOpenChange={next => { setOpen(next); if (!next) setQuery("") }}>
      <PopoverTrigger asChild><Button ref={trigger} id={id} type="button" variant="outline" role="combobox" aria-expanded={open} aria-invalid={invalid} aria-describedby={errorId || (missing ? `${id}-missing` : undefined)} disabled={disabled || saving} className="h-auto min-h-9 w-full justify-between whitespace-normal text-left font-normal">
        <span className="min-w-0 break-words">{selected ? organismLabel(selected) : value ? fallbackName || "Rattachement enregistré à résoudre" : "Choisir un organisme"}</span><ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" aria-hidden="true" />
      </Button></PopoverTrigger>
      <PopoverContent align="start" className="z-[60] w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-2rem)] p-0" onOpenAutoFocus={event => { event.preventDefault(); requestAnimationFrame(() => document.getElementById(`${id}-search`)?.focus()) }} onCloseAutoFocus={event => { if (creating) { event.preventDefault(); requestAnimationFrame(() => document.getElementById(`${id}-name`)?.focus()) } }}>
        <Command shouldFilter={false}>
          <CommandInput id={`${id}-search`} aria-label={`Rechercher un organisme ${adjective}`} placeholder="Nom ou sigle…" value={query} onValueChange={setQuery} />
          <CommandList className="max-h-[min(18rem,var(--radix-popover-content-available-height))]">
            {loading ? <p role="status" className="flex items-center gap-2 p-3 text-sm"><LoaderCircle className="size-4 animate-spin" aria-hidden="true" />Chargement des organismes…</p>
              : source.error ? <div className="space-y-2 p-3"><p role="alert" className="text-sm">{source.error}</p><Button type="button" variant="outline" size="sm" onClick={source.retry}>Réessayer</Button></div>
              : references && <>
                <CommandItem value="clear" onSelect={() => choose()}>Non renseigné</CommandItem>
                {options.map(item => <CommandItem key={item.id} value={item.id} onSelect={() => choose(item)}><Check className={`size-4 shrink-0 ${value === item.id ? "opacity-100" : "opacity-0"}`} aria-hidden="true" /><span className="min-w-0 break-words">{organismLabel(item)}</span></CommandItem>)}
                {!options.length && <>
                  <p role="status" className="px-3 py-4 text-sm text-muted-foreground">Aucun organisme ne correspond à cette recherche.</p>
                  {references.canCreate ? <CommandItem value="create" onSelect={() => { setName(query.trim()); setAcronym(""); setError(""); setExisting(null); setCreating(true); setOpen(false) }}><Plus className="size-4" aria-hidden="true" />Ajouter un organisme {adjective}</CommandItem>
                    : <p className="px-3 pb-3 text-xs text-muted-foreground">La création est réservée aux super-administrateurs.</p>}
                </>}
              </>}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
    {loading && <p role="status" className="text-xs text-muted-foreground">Chargement des organismes…</p>}
    {source.error && <p role="alert" className="text-xs text-destructive">{source.error}</p>}
    {missing && <p id={`${id}-missing`} role="status" className="text-xs text-destructive">{selected ? "L’organisme enregistré ne relève pas de cette catégorie." : "Référence enregistrée introuvable."} Le rattachement est conservé tant que vous ne le modifiez pas.</p>}
    {creating && <div role="group" aria-label={`Ajouter un organisme ${adjective}`} className="space-y-3 rounded-lg border bg-muted/30 p-3" onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); if (!saving) endCreation() } }}>
      <p className="text-sm font-semibold">Ajouter un organisme {adjective}</p>
      <p className="text-xs text-muted-foreground">La création de l’organisme est indépendante de l’enregistrement de la fédération.</p>
      <Label htmlFor={`${id}-name`}>Nom officiel</Label><Input autoFocus id={`${id}-name`} value={name} disabled={saving} onChange={event => setName(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); void create() } }} />
      <Label htmlFor={`${id}-acronym`}>Sigle (facultatif)</Label><Input id={`${id}-acronym`} value={acronym} disabled={saving} onChange={event => setAcronym(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); void create() } }} />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {existing && <Button type="button" variant="outline" className="h-auto whitespace-normal" onClick={() => choose(existing)}>Sélectionner {organismLabel(existing)}</Button>}
      <div className="flex flex-wrap gap-2"><Button type="button" disabled={saving} onClick={() => void create()}>{saving ? "Création…" : "Créer l’organisme"}</Button><Button type="button" variant="outline" disabled={saving} onClick={endCreation}>Annuler la création</Button></div>
    </div>}
  </div>
}
