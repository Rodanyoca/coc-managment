"use client"

import { apiFetch } from "@/lib/api/client"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  FileText,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trophy,
} from "lucide-react"
import { useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { Header } from "@/components/dashboard/header"
import { DataQualitySummary } from "@/components/dashboard/data-quality-summary"
import { NationalTeamForm, nationalTeamToForm } from "@/components/dashboard/national-team-form"
import { TeamSelections } from "@/components/dashboard/team-selections"
import { NationalTeamCampaigns } from "@/components/dashboard/national-team-campaigns"
import { CampaignSelections } from "@/components/dashboard/campaign-selections"
import { ActorSearchSelect } from "@/components/dashboard/actor-search-select"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { formatCompetitionCeremonies, formatDateFr } from "@/lib/competitions/format"
import {
  isActiveNationalTeamMember,
  isActiveSelectionStatus,
  isAthleteActorType,
  normalizeActorFamily,
  type AthleteSelection,
  type CampaignReferences,
  type NationalTeam,
  type NationalTeamCampaign,
  type NationalTeamMember,
  type NationalTeamReferences,
  type ReferenceOption,
  type TeamSelection,
} from "@/lib/equipes-nationales/types"
import {
  avatarTone,
  campaignShortCode,
  delegationStatusBadgeClass,
  getInitials,
} from "@/lib/equipes-nationales/ui-helpers"
import { roleForActorType } from "@/lib/equipes-nationales/staff-roles"
import type { CampaignEngagement, Competition, CompetitionProgram } from "@/lib/competitions/types"
import type { DocumentRecord } from "@/lib/documents/types"
import type { DataQualityReport } from "@/lib/competitions/quality"

const emptyMember = {
  id_campagne: "",
  id_selection_equipe: "",
  id_acteur_coc: "",
  id_type_acteur: "COACH",
  role_equipe: "ROLE_ENTRAINEUR_PRINCIPAL",
  date_debut: "",
  date_fin: "",
  statut: "ACTIF",
  observations: "",
}

const emptyEngagement = {
  id_programme_competition: "",
  id_campagne: "",
  id_statut_engagement: "PREVU",
  date_engagement: "",
  observation: "",
}

const STAFF_ACTOR_TYPES: Record<string, string> = {
  COACH: "Entraîneur",
  MEDECIN: "Médecin",
  OFFICIEL: "Officiel",
  ARBITRE: "Arbitre",
  AUTRE: "Autre acteur",
}

const formatSize = (value: string) => {
  const bytes = Number(value)
  return !bytes ? "—" : bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} Mo` : `${Math.ceil(bytes / 1024)} Ko`
}

type DeferredState<T> = {
  status: "idle" | "loading" | "ready" | "error"
  data: T
  error: string
}

type EngagementsPayload = {
  engagements: CampaignEngagement[]
  programs: CompetitionProgram[]
  compatiblePrograms: CompetitionProgram[]
  competitions: Competition[]
  statuses: { id: string; label: string }[]
}

function DrcFlagBadge({ className = "h-11 w-14" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 60 40"
      className={`${className} shrink-0 overflow-hidden rounded-lg border border-white/15 shadow-sm`}
      aria-hidden="true"
    >
      <rect width="60" height="40" fill="#007fff" />
      <polygon points="0,32 52,0 60,0 60,8 8,40 0,40" fill="#f7d618" />
      <polygon points="0,34.5 54.5,0 60,0 60,5.5 5.5,40 0,40" fill="#ce1021" />
      <polygon
        points="11,5 12.6,9.8 17.6,9.8 13.5,12.8 15.1,17.6 11,14.6 6.9,17.6 8.5,12.8 4.4,9.8 9.4,9.8"
        fill="#f7d618"
      />
    </svg>
  )
}

export default function Client({
  team: initial,
  qualityReport,
  campaignReferences,
  references,
  teamSelections: initialTeamSelections,
  teamSelectionsError,
  campaigns: initialCampaigns,
  campaignsError,
  selections: initialSelections,
  selectionsError,
  selectionStatuses,
  members: initialMembers,
  actorLabels,
  membersError,
  canEdit,
  canReadDocuments,
}: {
  team: NationalTeam
  qualityReport: DataQualityReport
  campaignReferences: CampaignReferences
  references: NationalTeamReferences
  teamSelections: TeamSelection[]
  teamSelectionsError: boolean
  campaigns: NationalTeamCampaign[]
  campaignsError: boolean
  selections: AthleteSelection[]
  selectionsError: boolean
  selectionStatuses: ReferenceOption[]
  members: NationalTeamMember[]
  actorLabels: Record<string, string>
  membersError: boolean
  canEdit: boolean
  canReadDocuments: boolean
}) {
  const router = useRouter()
  const [team, setTeam] = useState(initial)
  const [teamSelections, setTeamSelections] = useState(initialTeamSelections)
  const [campaigns, setCampaigns] = useState(initialCampaigns)
  const [selections, setSelections] = useState(initialSelections)
  const [members, setMembers] = useState(initialMembers)
  const [resolvedLabels, setResolvedLabels] = useState<Record<string, string>>(actorLabels)
  const [editOpen, setEditOpen] = useState(false)
  const [editError, setEditError] = useState("")
  const [memberOpen, setMemberOpen] = useState(false)
  const [memberId, setMemberId] = useState("")
  const [memberError, setMemberError] = useState("")
  const [form, setForm] = useState(nationalTeamToForm(initial))
  const [memberForm, setMemberForm] = useState(emptyMember)
  const [saving, setSaving] = useState(false)
  const [memberFilter, setMemberFilter] = useState("ACTIFS")
  const [engagementOpen, setEngagementOpen] = useState(false)
  const [engagementForm, setEngagementForm] = useState(emptyEngagement)
  const [engagementError, setEngagementError] = useState("")
  const inFlightRef = useRef(false)

  const [engagementsState, setEngagementsState] = useState<DeferredState<EngagementsPayload>>({
    status: "idle",
    data: { engagements: [], programs: [], compatiblePrograms: [], competitions: [], statuses: [] },
    error: "",
  })

  const [documentsState, setDocumentsState] = useState<DeferredState<DocumentRecord[]>>({
    status: "idle",
    data: [],
    error: "",
  })

  const label = (items: { id: string; label: string }[] | undefined, id: string) =>
    items?.find((item) => item.id === id)?.label || id || "Non renseigné"

  const seasonDisplay =
    team.season_label ||
    references.seasons?.find((item) => item.id === team.id_saison)?.label ||
    (team.id_saison ? `Référence introuvable (${team.id_saison})` : "Non renseignée")

  const competitionRef = references.competitions?.find((item) => item.id === team.id_competition)
  const competitionDisplay = team.competition_label
    ? team.competition_edition && !team.competition_label.includes(team.competition_edition)
      ? `${team.competition_label} (${team.competition_edition})`
      : team.competition_label
    : competitionRef
      ? competitionRef.edition && !competitionRef.label.includes(competitionRef.edition)
        ? `${competitionRef.label} (${competitionRef.edition})`
        : competitionRef.label
      : team.id_competition
        ? `Référence introuvable (${team.id_competition})`
        : "Non renseignée"

  const delegationFederations = useMemo(() => {
    if (team.federations?.length) {
      return team.federations.map((item) => ({
        id: item.id_federation,
        label: item.federation_label || label(references.federations, item.id_federation),
      }))
    }
    return (team.federation_ids || []).map((id) => ({
      id,
      label: label(references.federations, id),
    }))
  }, [team.federations, team.federation_ids, references.federations])

  const delegationSportIds = useMemo(() => {
    const sportByFed = new Map(references.federations.map((item) => [item.id, item.parentId || ""]))
    return [...new Set((team.federation_ids || []).map((id) => sportByFed.get(id) || "").filter(Boolean))]
  }, [team.federation_ids, references.federations])

  const activeAthleteSelections = useMemo(
    () =>
      teamSelections.filter(
        (item) => isAthleteActorType(item.id_type_acteur) && isActiveSelectionStatus(item.id_statut_selection),
      ),
    [teamSelections],
  )

  const eligibleStaffSelections = useMemo(
    () =>
      [...teamSelections]
        .filter((item) => !isAthleteActorType(item.id_type_acteur) && isActiveSelectionStatus(item.id_statut_selection))
        .sort(
          (a, b) =>
            (a.actor_label || a.id_acteur).localeCompare(b.actor_label || b.id_acteur, "fr", { sensitivity: "base" }),
        ),
    [teamSelections],
  )

  const staffSelectionOptions = useMemo(
    () =>
      eligibleStaffSelections.map((item) => {
        const fedPart = item.federation_label || (item.id_federation ? item.id_federation : "Institutionnel COC")
        const typePart = item.actor_type_label || item.id_type_acteur
        return {
          id: item.id_selection_equipe,
          label: `${item.actor_label || item.id_acteur} · ${typePart} · ${fedPart}`,
        }
      }),
    [eligibleStaffSelections],
  )

  const campaignMap = useMemo(
    () => new Map(campaigns.map((item) => [item.id_campagne, item])),
    [campaigns],
  )

  const campaignLabel = (campaignId?: string) => {
    if (!campaignId) return "Campagne non renseignée"
    return campaignMap.get(campaignId)?.nom_campagne || campaignId
  }

  const memberName = (member: NationalTeamMember) => {
    const fromSelection = member.id_selection_equipe
      ? teamSelections.find((item) => item.id_selection_equipe === member.id_selection_equipe)?.actor_label
      : ""
    return (
      fromSelection ||
      resolvedLabels[`${member.id_type_acteur}:${member.id_acteur_coc}`] ||
      member.id_acteur_coc ||
      ""
    )
  }

  const visibleMembers = [...members]
    .filter((member) => memberFilter === "TOUS" || (memberFilter === "ACTIFS") === isActiveNationalTeamMember(member))
    .sort((a, b) => memberName(a).localeCompare(memberName(b), "fr", { sensitivity: "base" }))

  const programLabel = (program?: CompetitionProgram) => {
    if (!program) return "Référence introuvable"
    const event = references.events?.find((item) => item.id === program.id_epreuve)
    const discipline = references.disciplines.find((item) => item.id === event?.disciplineId)?.label
    const category = program.id_categorie_age ? label(references.ageCategories, program.id_categorie_age) : ""
    const sex = program.id_sexe ? label(references.sexes, program.id_sexe) : ""
    return [discipline, event?.label || program.id_epreuve, category, sex].filter(Boolean).join(" · ")
  }

  const competitionRows = engagementsState.data.engagements
    .map((engagement) => {
      const program = engagementsState.data.programs.find(
        (item) => item.id_programme_competition === engagement.id_programme_competition,
      )
      const competition = engagementsState.data.competitions.find(
        (item) => item.id_competition === program?.id_competition,
      )
      return { engagement, program, competition }
    })
    .sort((a, b) => b.engagement.date_engagement.localeCompare(a.engagement.date_engagement))

  // Alertes opérationnelles issues uniquement des données réelles de la délégation
  const operationalAlerts = useMemo(() => {
    const alerts: { id: string; level: "warn" | "error"; text: string; actionLabel: string; href: string }[] = []
    if (teamSelections.length === 0) {
      alerts.push({
        id: "no-roster",
        level: "warn",
        text: "Aucun participant encore sélectionné dans cette délégation",
        actionLabel: "Compléter →",
        href: "#selections-equipe",
      })
    }
    if (campaigns.length === 0) {
      alerts.push({
        id: "no-campaigns",
        level: "warn",
        text: "Aucune campagne planifiée (stage, préparation ou déplacement)",
        actionLabel: "Planifier →",
        href: "#campagnes",
      })
    }
    if (activeAthleteSelections.length > 0 && campaigns.length > 0 && selections.length === 0) {
      alerts.push({
        id: "no-athlete-assign",
        level: "warn",
        text: `${activeAthleteSelections.length} athlète${activeAthleteSelections.length > 1 ? "s" : ""} sélectionné${activeAthleteSelections.length > 1 ? "s" : ""} non encore affecté${activeAthleteSelections.length > 1 ? "s" : ""} à une campagne`,
        actionLabel: "Affecter →",
        href: "#mobilisations",
      })
    }
    if (eligibleStaffSelections.length > 0 && campaigns.length > 0 && members.length === 0) {
      alerts.push({
        id: "no-staff-assign",
        level: "error",
        text: "Encadrement sélectionné non encore affecté à une campagne",
        actionLabel: "Affecter →",
        href: "#staff",
      })
    }
    if (engagementsState.status === "ready" && engagementsState.data.engagements.length === 0 && campaigns.length > 0) {
      alerts.push({
        id: "no-engagements",
        level: "error",
        text: "Aucun engagement de campagne enregistré dans les programmes de la compétition",
        actionLabel: "Engager →",
        href: "#engagements",
      })
    }
    return alerts.slice(0, 3)
  }, [
    teamSelections.length,
    campaigns.length,
    activeAthleteSelections.length,
    selections.length,
    eligibleStaffSelections.length,
    members.length,
    engagementsState.status,
    engagementsState.data.engagements.length,
  ])

  async function saveTeam() {
    if (inFlightRef.current) return
    inFlightRef.current = true
    setEditError("")
    setSaving(true)
    try {
      const response = await apiFetch("/api/equipes-nationales", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: team.id_equipe_nationale, row: form }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Modification impossible.")
      setTeam(result.row)
      setEditOpen(false)
      toast.success("Délégation modifiée.")
      router.refresh()
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      setEditError(message)
      toast.error(message)
    } finally {
      inFlightRef.current = false
      setSaving(false)
    }
  }

  function openMemberEditor(existing?: NationalTeamMember) {
    setMemberError("")
    if (existing) {
      setMemberId(existing.id_membre_equipe_nationale)
      setMemberForm({
        id_campagne: existing.id_campagne || "",
        id_selection_equipe: existing.id_selection_equipe || "",
        id_acteur_coc: existing.id_acteur_coc,
        id_type_acteur: existing.id_type_acteur || "COACH",
        role_equipe: existing.role_equipe,
        date_debut: existing.date_debut,
        date_fin: existing.date_fin,
        statut: existing.statut || "ACTIF",
        observations: existing.observations,
      })
      setMemberOpen(true)
      return
    }
    const firstStaff = eligibleStaffSelections[0]
    const initialFamily = firstStaff ? normalizeActorFamily(firstStaff.id_type_acteur) || "COACH" : "COACH"
    setMemberId("")
    setMemberForm({
      ...emptyMember,
      id_campagne: campaigns[0]?.id_campagne || "",
      id_selection_equipe: "",
      id_type_acteur: initialFamily,
      role_equipe: roleForActorType(initialFamily, references.roles),
      date_debut: campaigns[0]?.date_debut || new Date().toISOString().slice(0, 10),
    })
    setMemberOpen(true)
  }

  function handleStaffSelectionChange(selectionId: string) {
    const picked = eligibleStaffSelections.find((item) => item.id_selection_equipe === selectionId)
    const family = picked ? normalizeActorFamily(picked.id_type_acteur) || "COACH" : "COACH"
    setMemberForm((current) => ({
      ...current,
      id_selection_equipe: selectionId,
      id_acteur_coc: picked?.id_acteur || "",
      id_type_acteur: family,
      role_equipe: roleForActorType(family, references.roles),
    }))
  }

  async function saveMember() {
    setMemberError("")
    if (
      !memberForm.id_campagne ||
      (!memberId && !memberForm.id_selection_equipe) ||
      !memberForm.role_equipe ||
      !memberForm.date_debut
    ) {
      const msg = "La campagne, le participant sélectionné, le rôle et la date de début sont obligatoires."
      setMemberError(msg)
      toast.error(msg)
      return
    }
    if (memberForm.date_fin && memberForm.date_fin < memberForm.date_debut) {
      const msg = "La date de fin doit être postérieure ou égale à la date de début."
      setMemberError(msg)
      toast.error(msg)
      return
    }
    if (inFlightRef.current) return
    inFlightRef.current = true
    setSaving(true)
    try {
      const response = await apiFetch(
        `/api/equipes-nationales/${encodeURIComponent(team.id_equipe_nationale)}/membres`,
        {
          method: memberId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: memberId, row: memberForm }),
        },
      )
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Enregistrement impossible.")
      const picked = eligibleStaffSelections.find((item) => item.id_selection_equipe === memberForm.id_selection_equipe)
      if (picked?.actor_label) {
        setResolvedLabels((current) => ({
          ...current,
          [`${result.row.id_type_acteur}:${result.row.id_acteur_coc}`]: picked.actor_label || picked.id_acteur,
        }))
      }
      setMembers((current) =>
        memberId
          ? current.map((member) => (member.id_membre_equipe_nationale === memberId ? result.row : member))
          : [...current, result.row],
      )
      setMemberOpen(false)
      toast.success(memberId ? "Affectation d’encadrement modifiée." : "Membre d’encadrement affecté à la campagne.")
      router.refresh()
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      setMemberError(message)
      toast.error(message)
    } finally {
      inFlightRef.current = false
      setSaving(false)
    }
  }

  function closeMembership() {
    setMemberForm((current) => ({
      ...current,
      statut: "INACTIF",
      date_fin: current.date_fin || new Date().toISOString().slice(0, 10),
    }))
  }

  async function loadEngagements() {
    setEngagementsState((current) => ({ ...current, status: "loading", error: "" }))
    try {
      const response = await apiFetch(
        `/api/equipes-nationales/${encodeURIComponent(team.id_equipe_nationale)}/engagements`,
        { cache: "no-store" },
      )
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Impossible de charger les engagements.")
      setEngagementsState({
        status: "ready",
        data: {
          engagements: Array.isArray(result.engagements) ? result.engagements : [],
          programs: Array.isArray(result.programs) ? result.programs : [],
          compatiblePrograms: Array.isArray(result.compatiblePrograms) ? result.compatiblePrograms : [],
          competitions: Array.isArray(result.competitions) ? result.competitions : [],
          statuses: Array.isArray(result.statuses) ? result.statuses : [],
        },
        error: "",
      })
    } catch (error) {
      setEngagementsState((current) => ({
        ...current,
        status: "error",
        error: error instanceof Error ? error.message : String(error),
      }))
    }
  }

  function openEngagementSheet() {
    const defaultStatus =
      engagementsState.data.statuses.find((s) => s.id === "CONFIRME")?.id ||
      engagementsState.data.statuses[0]?.id ||
      "PREVU"
    setEngagementError("")
    setEngagementForm({
      ...emptyEngagement,
      id_campagne: campaigns[0]?.id_campagne || "",
      id_statut_engagement: defaultStatus,
      date_engagement: new Date().toISOString().slice(0, 10),
    })
    setEngagementOpen(true)
  }

  async function saveEngagement() {
    setEngagementError("")
    if (
      !team.id_competition ||
      !engagementForm.id_programme_competition ||
      !engagementForm.id_campagne ||
      !engagementForm.id_statut_engagement ||
      !engagementForm.date_engagement
    ) {
      setEngagementError("Le programme, la campagne, le statut et la date d’engagement sont obligatoires.")
      return
    }
    if (inFlightRef.current) return
    inFlightRef.current = true
    setSaving(true)
    try {
      const response = await apiFetch(
        `/api/competitions/${encodeURIComponent(team.id_competition)}/engagements`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ row: engagementForm }),
        },
      )
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Engagement impossible.")
      setEngagementOpen(false)
      toast.success("Campagne engagée dans le programme.")
      await loadEngagements()
      router.refresh()
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      setEngagementError(message)
      toast.error(message)
    } finally {
      inFlightRef.current = false
      setSaving(false)
    }
  }

  async function loadDocuments() {
    setDocumentsState((current) => ({ ...current, status: "loading", error: "" }))
    try {
      const response = await apiFetch(
        `/api/equipes-nationales/${encodeURIComponent(team.id_equipe_nationale)}/documents`,
        { cache: "no-store" },
      )
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Impossible de charger les documents.")
      setDocumentsState({
        status: "ready",
        data: Array.isArray(result.rows) ? result.rows : [],
        error: "",
      })
    } catch (error) {
      setDocumentsState((current) => ({
        ...current,
        status: "error",
        error: error instanceof Error ? error.message : String(error),
      }))
    }
  }

  const assignedAthletesUnique = useMemo(
    () => new Set(selections.filter((s) => s.id_statut_selection !== "RETIRE").map((s) => s.id_athlete)).size,
    [selections],
  )
  const activeStaffUnique = useMemo(
    () => new Set(members.filter((m) => isActiveNationalTeamMember(m)).map((m) => m.id_acteur_coc)).size,
    [members],
  )

  const sectionAnchors = [
    { href: "#identite", label: "Synthèse" },
    { href: "#selections-equipe", label: `01 · Effectif (${teamSelections.length})` },
    { href: "#campagnes", label: `02 · Campagnes (${campaigns.length})` },
    { href: "#mobilisations", label: `03 · Affectations (${selections.length})` },
    { href: "#staff", label: `04 · Encadrement (${members.length})` },
    { href: "#engagements", label: "05 · Engagements" },
    { href: "#documents", label: "Documents" },
  ]

  return (
    <div className="min-w-0">
      <Header
        title={team.nom_equipe_nationale || "Délégation nationale"}
        subtitle={`${team.id_equipe_nationale || "Identifiant"} · ${competitionDisplay} · ${seasonDisplay}`}
      />

      <main className="mx-auto min-w-0 max-w-6xl space-y-6 p-4 md:p-6">
        {/* Retour & action principale */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button asChild variant="ghost" className="-ml-2 text-muted-foreground hover:text-foreground">
            <Link href="/dashboard/equipes-nationales">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Retour aux équipes nationales
            </Link>
          </Button>
          {canEdit && (
            <Button
              variant="outline"
              onClick={() => {
                setForm(nationalTeamToForm(team))
                setEditError("")
                setEditOpen(true)
              }}
            >
              <Pencil className="mr-2 h-4 w-4" />
              Modifier la délégation
            </Button>
          )}
        </div>

        {/* Bandeau Hero d'identité (style DA Panneau 1) */}
        <section
          id="identite"
          className="scroll-mt-6 overflow-hidden rounded-2xl border border-border/80 bg-[#0b233d] shadow-[0_14px_34px_rgba(3,14,28,0.32)]"
        >
          <div className="space-y-5 p-5 md:p-6">
            {/* Identité principale + Drapeau RDC */}
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex min-w-0 items-start gap-4">
                <DrcFlagBadge />
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="break-words text-xl font-bold tracking-tight text-foreground md:text-2xl">
                      {team.nom_equipe_nationale || "Délégation sans intitulé"}
                    </h2>
                    <Badge
                      variant="outline"
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${delegationStatusBadgeClass(
                        team.statut,
                      )}`}
                    >
                      {team.statut === "ACTIF" ? "Actif" : team.statut || "Non renseigné"}
                    </Badge>
                  </div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {team.id_competition && (team.competition_label || competitionRef) ? (
                      <Link
                        href={`/dashboard/competitions/${encodeURIComponent(team.id_competition)}`}
                        className="hover:text-foreground hover:underline"
                      >
                        {competitionDisplay}
                      </Link>
                    ) : (
                      competitionDisplay
                    )}{" "}
                    · {seasonDisplay}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {delegationFederations.length ? (
                      delegationFederations.map((fed) => (
                        <Badge
                          key={fed.id}
                          variant="outline"
                          className="border-border/80 bg-[#123653]/70 text-xs font-normal text-foreground"
                        >
                          {fed.label}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs text-muted-foreground">Aucune fédération représentée rattachée</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 4 indicateurs clés en ligne (style DA Panneau 1) */}
            <div className="grid gap-4 border-t border-border/60 pt-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1">
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Code</p>
                <p className="font-mono text-lg font-bold tracking-tight text-foreground">
                  {team.id_equipe_nationale || "—"}
                </p>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Effectif</p>
                <p className="text-lg font-bold tabular-nums text-foreground">
                  {teamSelections.length}{" "}
                  <span className="text-sm font-normal text-muted-foreground">
                    sélectionné{teamSelections.length > 1 ? "s" : ""}
                  </span>
                </p>
                <div className="h-1 w-28 overflow-hidden rounded-full bg-border/60">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{
                      width: `${
                        activeAthleteSelections.length > 0
                          ? Math.min(100, Math.round((assignedAthletesUnique / activeAthleteSelections.length) * 100))
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Encadrement</p>
                <p className="text-lg font-bold tabular-nums text-foreground">
                  {activeStaffUnique}{" "}
                  <span className="text-sm font-normal text-muted-foreground">
                    sur {eligibleStaffSelections.length}
                  </span>
                </p>
                <div className="h-1 w-28 overflow-hidden rounded-full bg-border/60">
                  <div
                    className="h-full rounded-full bg-sky-400 transition-all"
                    style={{
                      width: `${
                        eligibleStaffSelections.length > 0
                          ? Math.min(100, Math.round((activeStaffUnique / eligibleStaffSelections.length) * 100))
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  {competitionRef?.dateStart ? "Début compétition" : "Fédérations"}
                </p>
                <p className="text-lg font-bold tabular-nums text-foreground">
                  {competitionRef?.dateStart
                    ? formatDateFr(competitionRef.dateStart)
                    : `${delegationFederations.length} fédération${delegationFederations.length > 1 ? "s" : ""}`}
                </p>
              </div>
            </div>

            {team.observation && (
              <p className="rounded-lg border border-border/60 bg-[#082038]/60 px-3.5 py-2.5 text-xs text-muted-foreground">
                <span className="font-semibold text-foreground/90">Observation : </span>
                {team.observation}
              </p>
            )}

            {/* Lignes d'alertes actionnables (données réelles uniquement) */}
            {operationalAlerts.length > 0 && (
              <div className="divide-y divide-border/50 overflow-hidden rounded-xl border border-border/70 bg-[#081d33]/80">
                {operationalAlerts.map((alert) => (
                  <div key={alert.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-2.5">
                      {alert.level === "error" ? (
                        <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      )}
                      <span className="text-foreground/95">{alert.text}</span>
                    </div>
                    <a
                      href={alert.href}
                      className="font-medium text-foreground/90 transition-colors hover:text-primary"
                    >
                      {alert.actionLabel}
                    </a>
                  </div>
                ))}
              </div>
            )}

            {/* Navigation rapide par ancres (page longue verticale sans onglets) */}
            <nav aria-label="Sections de la fiche délégation" className="flex flex-wrap gap-1.5 border-t border-border/60 pt-4">
              {sectionAnchors.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="rounded-full border border-border/70 bg-[#082038] px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          </div>
        </section>

        <DataQualitySummary report={qualityReport} />

        {/* Section 01 — Effectif de la délégation (SELECTIONS_EQUIPES_NATIONALES) */}
        <section
          id="selections-equipe"
          className="scroll-mt-6 rounded-2xl border border-border/80 bg-[#0b233d] p-5 shadow-xs"
        >
          {teamSelectionsError ? (
            <SectionError label="l’effectif de la délégation" />
          ) : (
            <TeamSelections
              teamId={team.id_equipe_nationale}
              teamName={team.nom_equipe_nationale}
              delegationFederations={delegationFederations}
              campaigns={campaigns}
              athleteAssignments={selections}
              staffAssignments={members}
              initialRows={teamSelections}
              actorTypes={references.actorTypes || []}
              statuses={selectionStatuses}
              canEdit={canEdit}
              onRowsChange={setTeamSelections}
            />
          )}
        </section>

        {/* Section 02 — Campagnes de la délégation (CAMPAGNES_EQUIPES_NATIONALES) */}
        <section
          id="campagnes"
          className="scroll-mt-6 rounded-2xl border border-border/80 bg-[#0b233d] p-5 shadow-xs"
        >
          {campaignsError ? (
            <SectionError label="les campagnes" />
          ) : (
            <NationalTeamCampaigns
              teamId={team.id_equipe_nationale}
              delegationSeasonLabel={seasonDisplay}
              delegationSportIds={delegationSportIds}
              delegationRosterCount={teamSelections.length}
              athleteAssignments={selections}
              staffAssignments={members}
              initialRows={campaigns}
              references={campaignReferences}
              canEdit={canEdit}
              onRowsChange={setCampaigns}
            />
          )}
        </section>

        {/* Section 03 — Affectations aux campagnes (SELECTIONS_ATHLETES + matrice visuelle) */}
        <section
          id="mobilisations"
          className="scroll-mt-6 rounded-2xl border border-border/80 bg-[#0b233d] p-5 shadow-xs"
        >
          {selectionsError ? (
            <SectionError label="les affectations aux campagnes" />
          ) : (
            <CampaignSelections
              teamId={team.id_equipe_nationale}
              campaigns={campaigns}
              teamSelections={teamSelections}
              staffAssignments={members}
              initialRows={selections}
              references={{ statuses: selectionStatuses }}
              canEdit={canEdit}
              onRowsChange={setSelections}
            />
          )}
        </section>

        {/* Section 04 — Encadrement (AFFECTATIONS_STAFF) */}
        <section
          id="staff"
          className="scroll-mt-6 space-y-4 rounded-2xl border border-border/80 bg-[#0b233d] p-5 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              <div>
                <h3 className="text-base font-semibold tracking-tight text-foreground">04 - Encadrement</h3>
                <p className="text-xs text-muted-foreground">
                  Affecte à une campagne les entraîneurs, médecins, officiels ou autres membres déjà sélectionnés dans la
                  délégation.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={memberFilter} onValueChange={setMemberFilter}>
                <SelectTrigger className="w-36" aria-label="Filtrer l’encadrement">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIFS">Actifs</SelectItem>
                  <SelectItem value="HISTORIQUE">Historique</SelectItem>
                  <SelectItem value="TOUS">Tous</SelectItem>
                </SelectContent>
              </Select>
              {canEdit && (
                <Button
                  disabled={!campaigns.length || !eligibleStaffSelections.length}
                  onClick={() => openMemberEditor()}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Ajouter un encadrant
                </Button>
              )}
            </div>
          </div>

          {canEdit && (!campaigns.length || !eligibleStaffSelections.length) && (
            <p className="rounded-lg border border-dashed border-border/80 bg-[#082038]/50 p-3 text-sm text-muted-foreground">
              {!eligibleStaffSelections.length
                ? "Sélectionnez d’abord au moins un encadrant ou membre institutionnel dans la délégation avant de l’affecter à une campagne."
                : "Créez d’abord une campagne pour pouvoir y affecter l’encadrement sélectionné."}
            </p>
          )}

          {membersError ? (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
              Impossible de charger les affectations d’encadrement.
            </p>
          ) : (
            <div className="min-w-0 overflow-hidden rounded-xl border border-border/80 bg-[#082038]/60">
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border/70 hover:bg-transparent">
                      <TableHead className="text-[11px] uppercase tracking-wider text-muted-foreground">Rôle</TableHead>
                      <TableHead className="text-[11px] uppercase tracking-wider text-muted-foreground">Nom</TableHead>
                      <TableHead className="text-[11px] uppercase tracking-wider text-muted-foreground">Type</TableHead>
                      <TableHead className="text-[11px] uppercase tracking-wider text-muted-foreground">Période</TableHead>
                      <TableHead className="text-[11px] uppercase tracking-wider text-muted-foreground">Campagne</TableHead>
                      <TableHead className="text-[11px] uppercase tracking-wider text-muted-foreground">État</TableHead>
                      {canEdit && (
                        <TableHead className="w-16 text-right text-[11px] uppercase tracking-wider text-muted-foreground">
                          Actions
                        </TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibleMembers.map((member) => {
                      const name = memberName(member) || "Non renseigné"
                      const active = isActiveNationalTeamMember(member)
                      const camp = campaignMap.get(member.id_campagne || "")
                      return (
                        <TableRow key={member.id_membre_equipe_nationale} className="border-border/60 hover:bg-[#102d49]/70">
                          <TableCell className="max-w-44 whitespace-normal text-sm font-medium text-foreground">
                            {label(references.roles, member.role_equipe)}
                          </TableCell>
                          <TableCell className="max-w-56 whitespace-normal">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${avatarTone(
                                  member.id_acteur_coc || name,
                                )}`}
                                aria-hidden="true"
                              >
                                {getInitials(name)}
                              </span>
                              <div className="min-w-0">
                                <p className="break-words text-sm font-medium text-foreground">{name}</p>
                                <p className="font-mono text-[11px] text-muted-foreground">
                                  {member.id_selection_equipe || member.id_acteur_coc}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {STAFF_ACTOR_TYPES[member.id_type_acteur] || member.id_type_acteur || "—"}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                            {formatDateFr(member.date_debut)} · {member.date_fin ? formatDateFr(member.date_fin) : "En cours"}
                          </TableCell>
                          <TableCell>
                            <span
                              title={campaignLabel(member.id_campagne)}
                              className="rounded border border-border/80 bg-[#0d2843] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-foreground/90"
                            >
                              {campaignShortCode(camp?.nom_campagne || "", member.id_campagne || "")}
                            </span>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                active
                                  ? "border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
                                  : "border-border bg-muted/40 text-muted-foreground"
                              }`}
                            >
                              {active ? "Actif" : "Clôturé"}
                            </Badge>
                          </TableCell>
                          {canEdit && (
                            <TableCell className="text-right">
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => openMemberEditor(member)}
                                aria-label={`Modifier ${name}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                            </TableCell>
                          )}
                        </TableRow>
                      )
                    })}
                    {!visibleMembers.length && (
                      <TableRow>
                        <TableCell colSpan={canEdit ? 7 : 6} className="h-20 text-center text-sm text-muted-foreground">
                          Aucune affectation d’encadrement dans cette vue.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>

              <div className="grid min-w-0 gap-3 p-3 sm:grid-cols-2 md:hidden">
                {visibleMembers.map((member) => {
                  const name = memberName(member) || "Non renseigné"
                  const active = isActiveNationalTeamMember(member)
                  return (
                    <article key={member.id_membre_equipe_nationale} className="min-w-0 rounded-lg border border-border/70 bg-card/70 p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="break-words text-sm font-medium">{name}</p>
                          <p className="text-xs text-muted-foreground">{label(references.roles, member.role_equipe)}</p>
                        </div>
                        {canEdit && (
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => openMemberEditor(member)}
                            aria-label={`Modifier ${name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">{campaignLabel(member.id_campagne)}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatDateFr(member.date_debut)} · {member.date_fin ? formatDateFr(member.date_fin) : "En cours"}
                      </p>
                      <Badge
                        className={`mt-2 rounded-full text-xs ${
                          active
                            ? "border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
                            : "border-border bg-muted/40 text-muted-foreground"
                        }`}
                        variant="outline"
                      >
                        {active ? "Actif" : "Clôturé"}
                      </Badge>
                    </article>
                  )
                })}
                {!visibleMembers.length && (
                  <p className="p-6 text-center text-sm text-muted-foreground sm:col-span-2">
                    Aucune affectation d’encadrement dans cette vue.
                  </p>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Section 05 — Engagements et documents (2 colonnes unifiées style DA Panneau 2, chargement différé conservé) */}
        <section className="rounded-2xl border border-border/80 bg-[#0b233d] p-5 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
            <div className="flex items-center gap-2.5">
              <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
              <div>
                <h3 className="text-base font-semibold tracking-tight text-foreground">05 - Engagements et documents</h3>
                <p className="text-xs text-muted-foreground">
                  Engagements dans les programmes de {competitionDisplay} et pièces administratives de la délégation
                  (chargés à la demande).
                </p>
              </div>
            </div>
            {engagementsState.status === "ready" && canEdit && (
              <Button
                type="button"
                size="sm"
                disabled={
                  !team.id_competition ||
                  !campaigns.length ||
                  !engagementsState.data.compatiblePrograms.length ||
                  !engagementsState.data.statuses.length
                }
                onClick={openEngagementSheet}
              >
                <Plus className="mr-2 h-3.5 w-3.5" />
                Engager une campagne
              </Button>
            )}
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Colonne gauche : Engagements programmes */}
            <div id="engagements" className="scroll-mt-6 space-y-3 rounded-xl border border-border/70 bg-[#082038]/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-primary" aria-hidden="true" />
                  <h4 className="text-sm font-semibold text-foreground">Engagements programmes</h4>
                </div>
                {engagementsState.status === "ready" && (
                  <Button type="button" size="sm" variant="ghost" onClick={() => void loadEngagements()}>
                    <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                    Actualiser
                  </Button>
                )}
              </div>

              {engagementsState.status === "idle" && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border/70 bg-[#06182c]/60 p-3.5 text-xs">
                  <p className="text-muted-foreground">
                    Les engagements de campagnes sont chargés à la demande pour préserver la rapidité de la fiche.
                  </p>
                  <Button type="button" size="sm" variant="outline" onClick={() => void loadEngagements()}>
                    Charger les engagements
                  </Button>
                </div>
              )}

              {engagementsState.status === "loading" && (
                <p role="status" className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Chargement des engagements…
                </p>
              )}

              {engagementsState.status === "error" && (
                <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                  <p>{engagementsState.error || "Impossible de charger les engagements."}</p>
                  <Button type="button" className="mt-2.5" size="sm" variant="outline" onClick={() => void loadEngagements()}>
                    <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                    Réessayer
                  </Button>
                </div>
              )}

              {engagementsState.status === "ready" && (
                <div className="space-y-2.5">
                  {canEdit && !engagementsState.data.compatiblePrograms.length && (
                    <p className="rounded-lg border border-dashed border-border/70 bg-[#06182c]/50 p-3 text-xs text-muted-foreground">
                      Aucun programme compatible configuré pour {competitionDisplay}.
                    </p>
                  )}
                  <div className="divide-y divide-border/50 rounded-lg border border-border/60 bg-[#06182c]/50">
                    {competitionRows.map(({ engagement, program, competition }) => {
                      const confirmed = engagement.id_statut_engagement === "CONFIRME"
                      const cancelled = engagement.id_statut_engagement === "ANNULE"
                      return (
                        <div key={engagement.id_engagement_campagne} className="flex items-start justify-between gap-3 p-3 text-xs">
                          <div className="flex min-w-0 items-start gap-2.5">
                            {confirmed ? (
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                            ) : cancelled ? (
                              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                            ) : (
                              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                            )}
                            <div className="min-w-0">
                              <p className="break-words font-medium text-foreground">{programLabel(program)}</p>
                              <p className="text-[11px] text-muted-foreground">
                                {engagement.nom_campagne || engagement.id_campagne || "Référence introuvable"} ·{" "}
                                {competition?.nom_competition || "Référence introuvable"}
                              </p>
                              {competition && (
                                <p className="text-[11px] text-muted-foreground/80">
                                  {formatCompetitionCeremonies(competition.date_debut, competition.date_fin)}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <Badge variant="outline" className="text-[11px]">
                              {engagement.id_statut_engagement || "—"}
                            </Badge>
                            {engagement.date_engagement && (
                              <p className="mt-1 text-[10px] tabular-nums text-muted-foreground">
                                {formatDateFr(engagement.date_engagement)}
                              </p>
                            )}
                          </div>
                        </div>
                      )
                    })}
                    {!competitionRows.length && (
                      <p className="p-5 text-center text-xs text-muted-foreground">
                        Aucun engagement de campagne enregistré.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Colonne droite : Documents de la délégation */}
            <div id="documents" className="scroll-mt-6 space-y-3 rounded-xl border border-border/70 bg-[#082038]/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
                  <h4 className="text-sm font-semibold text-foreground">Documents de la délégation</h4>
                </div>
                {canReadDocuments && documentsState.status === "ready" && (
                  <Button type="button" size="sm" variant="ghost" onClick={() => void loadDocuments()}>
                    <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                    Actualiser
                  </Button>
                )}
              </div>

              {!canReadDocuments ? (
                <p className="rounded-lg border border-dashed border-border/70 bg-[#06182c]/50 p-3.5 text-xs text-muted-foreground">
                  Documents non accessibles avec vos autorisations.
                </p>
              ) : documentsState.status === "idle" ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border/70 bg-[#06182c]/60 p-3.5 text-xs">
                  <p className="text-muted-foreground">Les pièces administratives liées sont chargées à la demande.</p>
                  <Button type="button" size="sm" variant="outline" onClick={() => void loadDocuments()}>
                    Charger les documents
                  </Button>
                </div>
              ) : documentsState.status === "loading" ? (
                <p role="status" className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Chargement des documents…
                </p>
              ) : documentsState.status === "error" ? (
                <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                  <p>{documentsState.error || "Impossible de charger les documents."}</p>
                  <Button type="button" className="mt-2.5" size="sm" variant="outline" onClick={() => void loadDocuments()}>
                    <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                    Réessayer
                  </Button>
                </div>
              ) : (
                <div className="divide-y divide-border/50 rounded-lg border border-border/60 bg-[#06182c]/50">
                  {documentsState.data.map((document) => (
                    <div key={document.id_document} className="flex items-center justify-between gap-3 p-3 text-xs">
                      <div className="flex min-w-0 items-start gap-2.5">
                        {document.drive_document_id ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                        ) : (
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                        )}
                        <div className="min-w-0">
                          <p className="break-words font-medium text-foreground">
                            {document.nom_document || "Document sans nom"}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {document.id_type_document || "Type non renseigné"} · {formatSize(document.taille)}
                          </p>
                        </div>
                      </div>
                      <Button asChild variant="ghost" size="icon">
                        <Link
                          href={`/dashboard/documents/${encodeURIComponent(document.id_document)}`}
                          aria-label={`Voir ${document.nom_document || "le document"}`}
                          title="Ouvrir le document"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </div>
                  ))}
                  {!documentsState.data.length && (
                    <p className="p-5 text-center text-xs text-muted-foreground">Aucun document lié.</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Tiroir de modification de la délégation */}
        <Sheet
          open={editOpen}
          onOpenChange={(nextOpen) => {
            if (!saving) setEditOpen(nextOpen)
          }}
        >
          <SheetContent className="flex w-full flex-col overflow-hidden p-0 sm:max-w-2xl" closeDisabled={saving}>
            <SheetHeader className="border-b border-border/80 px-5 py-4">
              <SheetTitle>Modifier la délégation</SheetTitle>
              <SheetDescription>
                Mettez à jour l’identité, la saison, la compétition de référence (si aucun engagement n’existe) ou les
                fédérations représentées.
              </SheetDescription>
            </SheetHeader>
            <NationalTeamForm
              value={form}
              onChange={setForm}
              references={references}
              saving={saving}
              onSubmit={saveTeam}
              onCancel={() => setEditOpen(false)}
              editing
              submitError={editError}
            />
          </SheetContent>
        </Sheet>

        {/* Tiroir d'affectation d'encadrement à une campagne */}
        <Sheet
          open={memberOpen}
          onOpenChange={(nextOpen) => {
            if (!saving) setMemberOpen(nextOpen)
          }}
        >
          <SheetContent className="flex w-full flex-col overflow-hidden p-0 sm:max-w-lg" closeDisabled={saving}>
            <SheetHeader className="border-b border-border/80 px-5 py-4">
              <SheetTitle>
                {memberId ? "Modifier l’affectation d’encadrement" : "Affecter un encadrant à une campagne"}
              </SheetTitle>
              <SheetDescription>
                Choisissez un encadrant ou membre institutionnel déjà sélectionné dans cette délégation, puis affectez-le
                à une campagne.
              </SheetDescription>
            </SheetHeader>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-6 pt-4">
              {memberError && (
                <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                  {memberError}
                </div>
              )}

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Campagne *</Label>
                <Select
                  disabled={saving}
                  value={memberForm.id_campagne}
                  onValueChange={(value) => setMemberForm({ ...memberForm, id_campagne: value })}
                >
                  <SelectTrigger aria-label="Campagne d’affectation">
                    <SelectValue placeholder="Sélectionner une campagne" />
                  </SelectTrigger>
                  <SelectContent>
                    {campaigns.map((campaign) => (
                      <SelectItem key={campaign.id_campagne} value={campaign.id_campagne}>
                        {campaign.nom_campagne}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Participant sélectionné (hors athlètes) *</Label>
                {memberId ? (
                  <Input
                    value={
                      teamSelections.find((item) => item.id_selection_equipe === memberForm.id_selection_equipe)
                        ?.actor_label ||
                      resolvedLabels[`${memberForm.id_type_acteur}:${memberForm.id_acteur_coc}`] ||
                      memberForm.id_acteur_coc
                    }
                    readOnly
                    className="bg-muted"
                  />
                ) : (
                  <ActorSearchSelect
                    value={memberForm.id_selection_equipe}
                    onValueChange={handleStaffSelectionChange}
                    options={staffSelectionOptions}
                    placeholder="Choisir parmi l’encadrement sélectionné"
                  />
                )}
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Rôle d’encadrement *</Label>
                <Select
                  disabled={saving}
                  value={memberForm.role_equipe}
                  onValueChange={(value) => setMemberForm({ ...memberForm, role_equipe: value })}
                >
                  <SelectTrigger aria-label="Rôle d’encadrement">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {references.roles.map((role) => (
                      <SelectItem key={role.id} value={role.id}>
                        {role.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Date de début *</Label>
                  <Input
                    type="date"
                    disabled={saving}
                    value={memberForm.date_debut}
                    onChange={(event) => setMemberForm({ ...memberForm, date_debut: event.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Date de fin</Label>
                  <Input
                    type="date"
                    disabled={saving}
                    min={memberForm.date_debut || undefined}
                    value={memberForm.date_fin}
                    onChange={(event) => setMemberForm({ ...memberForm, date_fin: event.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Observation</Label>
                <Textarea
                  disabled={saving}
                  value={memberForm.observations}
                  onChange={(event) => setMemberForm({ ...memberForm, observations: event.target.value })}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/80 bg-background/95 px-5 py-3.5">
              <div className="flex gap-2">
                {memberId && memberForm.statut === "ACTIF" && (
                  <Button type="button" variant="outline" onClick={closeMembership} disabled={saving}>
                    Clôturer
                  </Button>
                )}
                <Button type="button" variant="outline" onClick={() => setMemberOpen(false)} disabled={saving}>
                  Annuler
                </Button>
              </div>
              <Button type="button" disabled={saving} onClick={saveMember}>
                {saving ? "Enregistrement…" : "Enregistrer"}
              </Button>
            </div>
          </SheetContent>
        </Sheet>

        {/* Tiroir d'engagement de campagne dans un programme compatible */}
        <Sheet
          open={engagementOpen}
          onOpenChange={(nextOpen) => {
            if (!saving) setEngagementOpen(nextOpen)
          }}
        >
          <SheetContent className="flex w-full flex-col overflow-hidden p-0 sm:max-w-lg" closeDisabled={saving}>
            <SheetHeader className="border-b border-border/80 px-5 py-4">
              <SheetTitle>Engager une campagne</SheetTitle>
              <SheetDescription>
                Seuls les programmes appartenant à {competitionDisplay} sont proposés. L’engagement reste distinct de la
                participation effective.
              </SheetDescription>
            </SheetHeader>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-6 pt-4">
              {engagementError && (
                <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                  {engagementError}
                </div>
              )}

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Campagne de la délégation *</Label>
                <Select
                  disabled={saving}
                  value={engagementForm.id_campagne}
                  onValueChange={(value) => setEngagementForm({ ...engagementForm, id_campagne: value })}
                >
                  <SelectTrigger aria-label="Campagne à engager">
                    <SelectValue placeholder="Sélectionner une campagne" />
                  </SelectTrigger>
                  <SelectContent>
                    {campaigns.map((campaign) => (
                      <SelectItem key={campaign.id_campagne} value={campaign.id_campagne}>
                        {campaign.nom_campagne}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Programme de la compétition *</Label>
                <Select
                  disabled={saving}
                  value={engagementForm.id_programme_competition}
                  onValueChange={(value) =>
                    setEngagementForm({ ...engagementForm, id_programme_competition: value })
                  }
                >
                  <SelectTrigger aria-label="Programme de compétition">
                    <SelectValue placeholder="Sélectionner un programme" />
                  </SelectTrigger>
                  <SelectContent>
                    {engagementsState.data.compatiblePrograms.map((program) => (
                      <SelectItem key={program.id_programme_competition} value={program.id_programme_competition}>
                        {programLabel(program)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Statut d’engagement *</Label>
                  <Select
                    disabled={saving}
                    value={engagementForm.id_statut_engagement}
                    onValueChange={(value) => setEngagementForm({ ...engagementForm, id_statut_engagement: value })}
                  >
                    <SelectTrigger aria-label="Statut d’engagement">
                      <SelectValue placeholder="Sélectionner" />
                    </SelectTrigger>
                    <SelectContent>
                      {engagementsState.data.statuses.map((status) => (
                        <SelectItem key={status.id} value={status.id}>
                          {status.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Date d’engagement *</Label>
                  <Input
                    type="date"
                    disabled={saving}
                    value={engagementForm.date_engagement}
                    onChange={(event) => setEngagementForm({ ...engagementForm, date_engagement: event.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Observation</Label>
                <Textarea
                  disabled={saving}
                  value={engagementForm.observation}
                  onChange={(event) => setEngagementForm({ ...engagementForm, observation: event.target.value })}
                  placeholder="Précisions éventuelles sur l’engagement…"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-border/80 bg-background/95 px-5 py-3.5">
              <Button type="button" variant="outline" onClick={() => setEngagementOpen(false)} disabled={saving}>
                Annuler
              </Button>
              <Button type="button" disabled={saving} onClick={saveEngagement}>
                {saving ? "Enregistrement…" : "Engager la campagne"}
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </main>
    </div>
  )
}

function SectionError({ label }: { label: string }) {
  return (
    <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
      Impossible de charger {label}. Les autres sections restent disponibles.
    </div>
  )
}
