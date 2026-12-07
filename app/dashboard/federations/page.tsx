import { loadFederationListData } from "@/lib/federations/data"
import { canAccess } from "@/lib/auth"
import FederationsClient from "./federations-client"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const revalidate = 0
export const fetchCache = "force-no-store"

export default async function FederationsPage() {
  let props: React.ComponentProps<typeof FederationsClient>
  try {
    const [data, canWrite] = await Promise.all([loadFederationListData(), canAccess("AUT-SPT", "WRITE")])
    props = { initialFederations: data.federations, references: data.references, canWrite }
  } catch (error) {
    props = { initialFederations: [], references: { categories: [], sports: [], entities: [] }, canWrite: false, loadError: error instanceof Error ? error.message : String(error) }
  }
  return <FederationsClient {...props} />
}
