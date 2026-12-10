"use client"

import { useCanWrite } from "@/components/dashboard/access-context"

import { apiFetch } from "@/lib/api/client"

import { Building2, Contact, FileText, Fingerprint, ImageIcon, Info, Shield, Trophy, User } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

import { ActorFieldSection, ActorPassportCard, ActorRecordLayout } from "@/components/dashboard/actor-record-layout"
import { actorInitials, formatActorDate, formatActorSex, shownValue } from "@/lib/acteurs/detail-presentation"
import { getAthleteAge } from "@/lib/athletes/presentation"
import { AthleteNationalTeams, AthleteSelections, useAthleteSportHistory } from "@/components/dashboard/athlete-sport-history"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import type { FederationOption } from "../athletes-client"

export type AthleteDetail = {
  id: string
  idFederation: string
  idNational: string
  idFederal: string
  idInternational: string
  nomComplet: string
  sexe: string
  dateNaissance: string
  lieuNaissance: string
  nationalite?: string
  federation: string
  telephone: string
  email: string
  adresse: string
  observations?: string
  statut?: "actif" | "inactif"
  avatarUrl: string | null
  urlPasseport: string | null
  numeroPasseport: string
  dateDelivrancePasseport: string
  dateExpirationPasseport: string
}
type EditForm = {
  id_national: string
  id_athlete_federation: string
  id_federation_internationale: string
  nom_complet: string
  date_de_naissance: string
  lieu_de_naissance: string
  id_federation: string
  id_sexe: string
  telephone: string
  email: string
  adresse: string
  numéro_passeport: string
  date_de_delivrance_passeport: string
  "date_expiration passeport": string
  statut: string
}

function sexId(value: string) {
  return ["f", "femme", "féminin", "feminin"].includes(value.trim().toLowerCase()) ? "F" : "M"
}

export function AthleteDetailClient({
  athlete: initialAthlete,
  federations,
}: {
  athlete: AthleteDetail
  federations: FederationOption[]
}) {
  const canWrite = useCanWrite("AUT-SPT")
  const router = useRouter()
  const [athlete, setAthlete] = useState(initialAthlete)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [passportFile, setPassportFile] = useState<File | null>(null)
  const sportHistory = useAthleteSportHistory(athlete.id)
  const [form, setForm] = useState<EditForm>({
    id_national: athlete.idNational,
    id_athlete_federation: athlete.idFederal,
    id_federation_internationale: athlete.idInternational,
    nom_complet: athlete.nomComplet,
    date_de_naissance: athlete.dateNaissance,
    lieu_de_naissance: athlete.lieuNaissance,
    id_federation: athlete.idFederation,
    id_sexe: sexId(athlete.sexe),
    telephone: athlete.telephone,
    email: athlete.email,
    adresse: athlete.adresse,
    numéro_passeport: athlete.numeroPasseport,
    date_de_delivrance_passeport: athlete.dateDelivrancePasseport,
    "date_expiration passeport": athlete.dateExpirationPasseport,
    statut: athlete.statut === "inactif" ? "INACTIF" : "ACTIF",
  })

  const age = getAthleteAge(athlete.dateNaissance)
  const federationReference = federations.find((item) => item.id === athlete.idFederation)
  const federationLabel = federationReference?.sigle || federationReference?.nom || athlete.federation || athlete.idFederation
  const identityFields = [
    { label: "Nom", value: athlete.nomComplet || "—" },
    { label: "Date de naissance", value: athlete.dateNaissance || "—" },
    { label: "Sexe", value: athlete.sexe || "—" },
  ]

  function update(key: keyof EditForm, value: string) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function selectFile(file: File | undefined, type: "avatar" | "passeport") {
    if (!file) return
    const accepted = type === "avatar"
      ? ["image/png", "image/jpeg", "image/jpg", "image/webp"]
      : ["application/pdf"]
    if (!accepted.includes(file.type) || file.size > 4 * 1024 * 1024) {
      toast.error(type === "avatar" ? "Avatar invalide ou supérieur à 4 Mo." : "Passeport PDF invalide ou supérieur à 4 Mo.")
      return
    }
    if (type === "avatar") setAvatarFile(file)
    else setPassportFile(file)
  }

  async function upload(file: File, mediaType: "avatar" | "passeport") {
    const data = new FormData()
    data.append("file", file)
    data.append("mediaType", mediaType)
    data.append("actorType", "athletes")
    data.append("actorId", athlete.id)
    const response = await apiFetch("/api/upload-media", { method: "POST", body: data })
    const result = await response.json().catch(() => null)
    if (!response.ok) throw new Error(result?.error || (response.status === 413 ? "Le fichier dépasse 4 Mo." : `Échec du média (${response.status})`))
    if (!result) throw new Error("Réponse d’envoi invalide")
    return result as { fileId: string; url: string }
  }

  async function save() {
    if (!form.nom_complet || !form.id_federation || !form.id_sexe) {
      toast.error("Nom, fédération et sexe sont obligatoires.")
      return
    }
    setSaving(true)
    try {
      const response = await apiFetch("/api/athletes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: athlete.id, row: form }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Modification impossible")

      const avatarResult = avatarFile ? await upload(avatarFile, "avatar") : null
      const passportResult = passportFile ? await upload(passportFile, "passeport") : null
      const selectedFederation = federations.find((item) => item.id === form.id_federation)

      setAthlete((current) => ({
        ...current,
        idFederation: form.id_federation,
        idNational: form.id_national,
        idFederal: form.id_athlete_federation,
        idInternational: form.id_federation_internationale,
        nomComplet: form.nom_complet,
        sexe: form.id_sexe === "F" ? "Femme" : "Homme",
        dateNaissance: form.date_de_naissance,
        lieuNaissance: form.lieu_de_naissance,
        federation: selectedFederation?.sigle || selectedFederation?.nom || form.id_federation,
        telephone: form.telephone,
        email: form.email,
        adresse: form.adresse,
        statut: form.statut === "INACTIF" ? "inactif" : "actif",
        avatarUrl: avatarResult?.url || current.avatarUrl,
        urlPasseport: passportResult?.url || current.urlPasseport,
        numeroPasseport: form.numéro_passeport,
        dateDelivrancePasseport: form.date_de_delivrance_passeport,
        dateExpirationPasseport: form["date_expiration passeport"],
      }))

      toast.success("Profil de l’athlète modifié.")
      setOpen(false)
      setAvatarFile(null)
      setPassportFile(null)
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <ActorRecordLayout
        backHref="/dashboard/acteurs/athletes"
        backLabel="Retour aux athlètes"
        categoryLabel="Athlète"
        title={athlete.nomComplet}
        subtitle={federationLabel || undefined}
        birthDate={athlete.dateNaissance}
        avatarUrl={athlete.avatarUrl}
        avatarInitials={actorInitials(athlete.nomComplet, "AT")}
        status={athlete.statut}
        summaryItems={[
          { label: "Fédération", value: federationLabel },
          { label: "ID national", value: athlete.idNational, mono: true },
          { label: "ID fédéral", value: athlete.idFederal, mono: true },
          { label: "ID international", value: athlete.idInternational, mono: true },
        ]}
        onEdit={() => setOpen(true)}
        generalContent={
          <div className="min-w-0 space-y-6">
            <ActorFieldSection
              id="identite"
              title="Identité"
              icon={User}
              fields={[
                { label: "Nom complet", value: athlete.nomComplet },
                { label: "Sexe", value: formatActorSex(athlete.sexe) },
                { label: "Date de naissance", value: formatActorDate(athlete.dateNaissance) },
                { label: "Âge", value: age === null ? "Non renseigné" : `${age} ans` },
                { label: "Lieu de naissance", value: athlete.lieuNaissance },
                { label: "Nationalité", value: athlete.nationalite || "" },
              ]}
            />
            <ActorFieldSection
              id="coordonnees"
              title="Coordonnées"
              icon={Contact}
              borderTop
              fields={[
                { label: "Téléphone", value: athlete.telephone },
                { label: "E-mail", value: athlete.email },
                { label: "Adresse", value: athlete.adresse, fullWidth: true },
              ]}
            />
            <ActorFieldSection
              id="identifiants"
              title="Identifiants"
              icon={Fingerprint}
              borderTop
              fields={[
                { label: "ID national", value: athlete.idNational, mono: true },
                { label: "ID fédéral", value: athlete.idFederal, mono: true },
                { label: "ID international", value: athlete.idInternational, mono: true },
              ]}
            />
            <ActorFieldSection
              id="rattachement"
              title="Rattachement sportif"
              icon={Building2}
              borderTop
              fields={[
                { label: "Fédération", value: federationLabel },
              ]}
            />
          </div>
        }
        documents={
          <ActorPassportCard
            actorType="athletes"
            actorId={athlete.id}
            number={athlete.numeroPasseport}
            issued={athlete.dateDelivrancePasseport}
            expires={athlete.dateExpirationPasseport}
            url={athlete.urlPasseport}
            identityFields={identityFields}
            onUploaded={(url) => { setAthlete((current) => ({ ...current, urlPasseport: url })); router.refresh() }}
          />
        }
        additionalSections={[
          { id: "equipes-nationales", label: "Équipes nationales", icon: Shield, content: <AthleteNationalTeams state={sportHistory} /> },
          { id: "selections", label: "Participations aux compétitions", icon: Trophy, content: <AthleteSelections state={sportHistory} /> },
        ]}
        observations={
          <ActorFieldSection
            id="observations"
            title="Informations complémentaires"
            icon={Info}
            borderTop
            fields={[{ label: "Observations", value: shownValue(athlete.observations, "Non renseignée"), multiline: true, fullWidth: true }]}
          />
        }
      />

      <Sheet open={canWrite && open} onOpenChange={setOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>Modifier l’athlète</SheetTitle>
            <SheetDescription>Les nouveaux médias remplaceront les fichiers Drive existants.</SheetDescription>
          </SheetHeader>
          <div className="space-y-6 px-4">
            <section className="space-y-4"><h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Identité</h3><div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2"><Label>Nom complet *</Label><Input value={form.nom_complet} onChange={(e) => update("nom_complet", e.target.value)} /></div>
              <div className="space-y-2"><Label>Date de naissance</Label><Input type="date" value={form.date_de_naissance} onChange={(e) => update("date_de_naissance", e.target.value)} /></div>
              <div className="space-y-2"><Label>Lieu de naissance</Label><Input value={form.lieu_de_naissance} onChange={(e) => update("lieu_de_naissance", e.target.value)} /></div>
              <div className="space-y-2"><Label>Sexe *</Label><Select value={form.id_sexe} onValueChange={(v) => update("id_sexe", v)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="M">Homme</SelectItem><SelectItem value="F">Femme</SelectItem></SelectContent></Select></div>
              <div className="space-y-2"><Label>Fédération *</Label><Select value={form.id_federation} onValueChange={(v) => update("id_federation", v)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{federations.map((f) => <SelectItem key={f.id} value={f.id}>{f.sigle ? `${f.sigle} — ` : ""}{f.nom}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-2"><Label>Statut</Label><Select value={form.statut} onValueChange={(v) => update("statut", v)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ACTIF">Actif</SelectItem><SelectItem value="INACTIF">Inactif</SelectItem></SelectContent></Select></div>
            </div></section>
            <section className="space-y-4"><h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Identifiants</h3><div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2"><Label>ID national</Label><Input value={form.id_national} onChange={(e) => update("id_national", e.target.value)} /></div>
              <div className="space-y-2"><Label>ID fédéral</Label><Input value={form.id_athlete_federation} onChange={(e) => update("id_athlete_federation", e.target.value)} /></div>
              <div className="space-y-2"><Label>ID international</Label><Input value={form.id_federation_internationale} onChange={(e) => update("id_federation_internationale", e.target.value)} /></div>
            </div></section>
            <section className="space-y-4"><h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Coordonnées</h3><div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2"><Label>Téléphone</Label><Input type="tel" value={form.telephone} onChange={(e) => update("telephone", e.target.value)} /></div>
              <div className="space-y-2"><Label>E-mail</Label><Input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} /></div>
              <div className="space-y-2 sm:col-span-2"><Label>Adresse</Label><Input value={form.adresse} onChange={(e) => update("adresse", e.target.value)} /></div>
            </div></section>
            <section className="space-y-4"><h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Passeport</h3><div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2"><Label>Numéro</Label><Input value={form.numéro_passeport} onChange={(e) => update("numéro_passeport", e.target.value)} /></div>
              <div className="space-y-2"><Label>Délivré le</Label><Input type="date" value={form.date_de_delivrance_passeport} onChange={(e) => update("date_de_delivrance_passeport", e.target.value)} /></div>
              <div className="space-y-2"><Label>Expire le</Label><Input type="date" value={form["date_expiration passeport"]} onChange={(e) => update("date_expiration passeport", e.target.value)} /></div>
            </div></section>
            <section className="space-y-4"><div><h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Fichiers</h3><p className="mt-1 text-xs text-muted-foreground">Sélectionnez uniquement les fichiers à remplacer.</p></div><div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 rounded-lg border border-border p-4"><div className="flex items-center gap-2"><ImageIcon className="h-4 w-4 text-primary" /><Label htmlFor="athlete-avatar-file">{athlete.avatarUrl ? "Remplacer la photo" : "Ajouter une photo"}</Label></div><Input id="athlete-avatar-file" type="file" accept=".png,.jpg,.jpeg,.webp" onChange={(e) => selectFile(e.target.files?.[0], "avatar")} /><p className="text-xs text-muted-foreground">{avatarFile?.name || "PNG, JPG ou WebP — 4 Mo maximum"}</p></div>
              <div className="space-y-2 rounded-lg border border-border p-4"><div className="flex items-center gap-2"><FileText className="h-4 w-4 text-primary" /><Label>Remplacer le passeport</Label></div><Input type="file" accept=".pdf,application/pdf" onChange={(e) => selectFile(e.target.files?.[0], "passeport")} /><p className="text-xs text-muted-foreground">{passportFile?.name || "PDF — 4 Mo maximum"}</p></div>
            </div></section>
          </div>
          <SheetFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
            <Button onClick={save} disabled={saving}>{saving ? "Enregistrement..." : "Enregistrer"}</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  )
}
