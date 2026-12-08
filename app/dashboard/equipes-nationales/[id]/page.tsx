import { notFound } from "next/navigation"
import { canAccess } from "@/lib/auth"
import {
  getCampaignReferences,
  getNationalTeamDetailSelections,
  getMemberActorLabels,
  getNationalTeam,
  getNationalTeamCampaigns,
  getNationalTeamMembers,
  getNationalTeamReferences,
  getTeamSelections,
} from "@/lib/equipes-nationales/data"
import { classifyDataError, nationalTeamQuality } from "@/lib/competitions/quality"
import Client from "./team-detail-client"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  let team
  try {
    team = await getNationalTeam(id, { fresh: true })
  } catch (error) {
    console.error(error)
    return (
      <div className="p-6">
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-destructive">
          Impossible de charger la délégation. La source est momentanément indisponible.
        </p>
      </div>
    )
  }
  if (!team) notFound()

  const [canEdit, canReadDocuments] = await Promise.all([
    canAccess("AUT-SPT", "WRITE"),
    canAccess("AUT-ADM", "READ"),
  ])

  const teamSelectionsPromise = getTeamSelections(id, { fresh: true })
  const campaignsPromise = getNationalTeamCampaigns(id, { fresh: true })
  const [refs, teamSelections, campaigns, campaignRefs, selections, members] = await Promise.allSettled([
    getNationalTeamReferences(),
    teamSelectionsPromise,
    campaignsPromise,
    getCampaignReferences(),
    getNationalTeamDetailSelections(id, { teamSelections: teamSelectionsPromise, campaigns: campaignsPromise }),
    getNationalTeamMembers(id, undefined, undefined, { fresh: true, staffOnly: true }),
  ])

  const resolvedRefs =
    refs.status === "fulfilled"
      ? refs.value
      : {
          competitions: [],
          federations: [],
          sports: [],
          disciplines: [],
          ageCategories: [],
          sexes: [],
          seasons: [],
          actorTypes: [],
          selectionStatuses: [],
          campaignStatuses: [],
          roles: [],
          ageCategoriesAvailable: false,
          rolesReferentialAvailable: false,
        }

  const staffRows =
    members.status === "fulfilled"
      ? members.value.filter((row) => row.source === "STAFF" || (!row.source && row.id_type_acteur !== "ATHLETE"))
      : []

  const actorLabels = staffRows.length ? await getMemberActorLabels(staffRows, { requestedOnly: true }).catch(() => ({})) : {}

  const sectionIssues = [
    teamSelections.status === "rejected" ? classifyDataError(teamSelections.reason, "selections_equipe") : null,
    campaigns.status === "rejected" ? classifyDataError(campaigns.reason, "campagnes") : null,
    selections.status === "rejected" ? classifyDataError(selections.reason, "mobilisations") : null,
    members.status === "rejected" ? classifyDataError(members.reason, "staff") : null,
  ].filter((item) => item !== null)

  const qualityReport = nationalTeamQuality({
    team,
    campaigns: campaigns.status === "fulfilled" ? campaigns.value : [],
    selections: selections.status === "fulfilled" ? selections.value : [],
    members: staffRows,
    engagements: [],
    sectionIssues,
  })

  return (
    <Client
      team={team}
      qualityReport={qualityReport}
      references={resolvedRefs}
      campaignReferences={
        campaignRefs.status === "fulfilled"
          ? campaignRefs.value
          : { statuses: [], seasons: [], disciplines: [], ageCategories: [], sexes: [] }
      }
      teamSelections={teamSelections.status === "fulfilled" ? teamSelections.value : []}
      teamSelectionsError={teamSelections.status === "rejected"}
      campaigns={campaigns.status === "fulfilled" ? campaigns.value : []}
      campaignsError={campaigns.status === "rejected"}
      selections={selections.status === "fulfilled" ? selections.value : []}
      selectionsError={selections.status === "rejected"}
      selectionStatuses={resolvedRefs.selectionStatuses || []}
      members={staffRows}
      actorLabels={actorLabels}
      membersError={members.status === "rejected"}
      canEdit={canEdit}
      canReadDocuments={canReadDocuments}
    />
  )
}
