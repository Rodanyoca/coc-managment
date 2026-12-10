"use client"

import { useMemo, useState } from "react"
import { ChevronRight, Search } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { FederationStructure, FederationStructureSection } from "@/lib/federations/structure-model"

const number = new Intl.NumberFormat("fr-FR")
const labels = ["Ligues", "Ententes", "Cercles", "Clubs", "Équipes"]
const emptySections = () => labels.map((label, index) => ({ key: ["ligues", "ententes", "cercles", "clubs", "equipes"][index], label, configured: false, items: [] })) as FederationStructure["sections"]
const shown = (value: string) => value || "—"
const secondaryLabel = (key: FederationStructureSection["key"]) => key === "ententes" ? "Ligue" : key === "clubs" ? "Entente" : "Localisation / parent"

export function FederationHierarchySummary({ structure, loadError }: { structure?: FederationStructure; loadError?: boolean }) {
  return <section className="min-w-0 space-y-4" aria-labelledby="hierarchy-title">
    <h3 id="hierarchy-title" className="text-sm font-semibold">Hiérarchie appliquée</h3>
    {loadError ? <p className="text-sm text-destructive">La hiérarchie territoriale est temporairement indisponible.</p>
      : structure && structure.hierarchy.length > 1 ? <div className="flex flex-wrap items-center gap-1.5">{structure.hierarchy.map((level, index) => <span key={`${level}-${index}`} className="contents"><Badge variant={index === 0 ? "secondary" : "outline"} className="whitespace-normal text-center">{level}</Badge>{index < structure.hierarchy.length - 1 && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />}</span>)}</div>
      : <p className="text-sm text-muted-foreground">Aucune hiérarchie territoriale n’est paramétrée pour cette fédération.</p>}
    {structure && <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{structure.sections.filter(section => section.configured).map((section) => <Card key={section.key} className="h-full min-w-0 gap-0 py-5"><CardContent className="px-4 sm:px-5"><p className="text-sm text-muted-foreground">{section.label}</p><p className="mt-1 text-2xl font-bold tabular-nums">{number.format(section.items.length)}</p></CardContent></Card>)}</div>}
  </section>
}

function StructureTable({ section }: { section: FederationStructureSection }) {
  const showSecondary = section.key !== "ligues"
  const showAlias = section.key !== "clubs"
  const relationLabel = secondaryLabel(section.key)
  const [query, setQuery] = useState("")
  const [pageSize, setPageSize] = useState(10)
  const [page, setPage] = useState(1)
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("fr")
    return needle ? section.items.filter((item) => [item.id, item.federalId, item.name, item.alias, item.secondary, item.phone, item.email, item.status].some((value) => value.toLocaleLowerCase("fr").includes(needle))) : section.items
  }, [query, section.items])
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const emptyMessage = query ? "Aucun élément ne correspond à la recherche." : "Aucun élément enregistré."

  return <div className="space-y-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="relative min-w-0 flex-1 sm:max-w-md"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} className="pl-9" placeholder={`Rechercher dans ${section.label.toLocaleLowerCase("fr")}…`} aria-label={`Rechercher dans ${section.label}`} /></div><div className="flex items-center gap-2 text-sm"><span className="whitespace-nowrap text-muted-foreground">Afficher</span><Select value={String(pageSize)} onValueChange={(value) => { setPageSize(Number(value)); setPage(1) }}><SelectTrigger className="w-20" aria-label={`Nombre de ${section.label.toLocaleLowerCase("fr")} par page`}><SelectValue /></SelectTrigger><SelectContent>{[10, 20, 50].map((size) => <SelectItem key={size} value={String(size)}>{size}</SelectItem>)}</SelectContent></Select></div></div>
    <div className="overflow-hidden rounded-xl border border-border/80"><Table><TableHeader><TableRow className="bg-muted/70 hover:bg-muted/70"><TableHead className="font-semibold">Nom</TableHead>{showAlias && <TableHead className="font-semibold">Sigle / pseudo</TableHead>}{showSecondary && <TableHead className="font-semibold">{relationLabel}</TableHead>}<TableHead className="font-semibold">Téléphone</TableHead><TableHead className="font-semibold">E-mail</TableHead><TableHead className="font-semibold">Statut</TableHead></TableRow></TableHeader><TableBody>{visible.map((item) => <TableRow key={item.id || item.name} className="hover:bg-muted/30"><TableCell className="max-w-56 whitespace-normal font-medium">{shown(item.name)}</TableCell>{showAlias && <TableCell>{shown(item.alias)}</TableCell>}{showSecondary && <TableCell className="max-w-48 whitespace-normal">{shown(item.secondary)}</TableCell>}<TableCell>{item.phone ? <a href={`tel:${item.phone}`} className="hover:underline">{item.phone}</a> : "—"}</TableCell><TableCell>{item.email ? <a href={`mailto:${item.email}`} className="break-all hover:underline">{item.email}</a> : "—"}</TableCell><TableCell><Badge variant="outline">{shown(item.status).replaceAll("_", " ")}</Badge></TableCell></TableRow>)}{visible.length === 0 && <TableRow><TableCell colSpan={4 + Number(showAlias) + Number(showSecondary)} className="h-24 text-center text-muted-foreground">{emptyMessage}</TableCell></TableRow>}</TableBody></Table></div>

    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground"><p>{number.format(filtered.length)} élément{filtered.length > 1 ? "s" : ""}</p><div className="flex items-center gap-2"><Button variant="outline" size="sm" disabled={currentPage === 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Précédent</Button><span className="whitespace-nowrap">Page {currentPage} sur {pageCount}</span><Button variant="outline" size="sm" disabled={currentPage === pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>Suivant</Button></div></div>
  </div>
}

export function FederationStructureTables({ structure, loadError }: { structure?: FederationStructure; loadError?: boolean }) {
  if (loadError) return <p className="text-sm text-destructive">La structure territoriale est temporairement indisponible.</p>
  const normalizedLevel = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr")
  const sections = (structure?.sections ?? emptySections()).filter(section => section.configured && ["ligues", "ententes", "clubs"].includes(section.key)).sort((a, b) => {
    const position = (label: string) => structure?.hierarchy.findIndex(level => normalizedLevel(level).includes(normalizedLevel(label).replace(/s$/, ""))) ?? -1
    return position(a.label) - position(b.label)
  })
  if (!sections.length) return <p className="text-sm text-muted-foreground">Aucun niveau territorial n’est paramétré pour cette fédération.</p>
  return <div className="space-y-6">{sections.map((section) => <Card key={section.key} className="min-w-0"><CardHeader className="flex flex-row items-center justify-between gap-3 px-4 sm:px-6"><CardTitle><h3 className="text-lg">{section.label}</h3></CardTitle><Badge variant="secondary">{number.format(section.items.length)}</Badge></CardHeader><CardContent className="min-w-0 px-4 sm:px-6">
    {section.items.length === 0 ? <p className="text-sm text-muted-foreground">Ce niveau est paramétré, mais aucun élément n’est encore enregistré.</p>
      : <StructureTable section={section} />}
  </CardContent></Card>)}</div>
}

export function FederationStructureSection(props: { structure?: FederationStructure; loadError?: boolean }) {
  return <div className="space-y-6"><FederationHierarchySummary {...props} /><FederationStructureTables {...props} /></div>
}
