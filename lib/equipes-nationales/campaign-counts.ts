import type { AthleteSelection, NationalTeamCampaign, NationalTeamMember } from "./types"

export function countCampaignAssignments(
  campaigns: Pick<NationalTeamCampaign, "id_campagne">[],
  athletes: Pick<AthleteSelection, "id_campagne" | "id_statut_selection">[],
  staff: Pick<NationalTeamMember, "id_campagne">[],
) {
  const counts = new Map<string, { athletes: number; staff: number; total: number }>()
  for (const campaign of campaigns) counts.set(campaign.id_campagne, { athletes: 0, staff: 0, total: 0 })
  for (const athlete of athletes) {
    const count = counts.get(athlete.id_campagne)
    if (count && athlete.id_statut_selection !== "RETIRE") {
      count.athletes += 1
      count.total += 1
    }
  }
  for (const member of staff) {
    const count = member.id_campagne === undefined ? undefined : counts.get(member.id_campagne)
    if (count) {
      count.staff += 1
      count.total += 1
    }
  }
  return counts
}
