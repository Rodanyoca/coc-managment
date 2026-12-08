import Link from "next/link"
import { Header } from "@/components/dashboard/header"
import { Button } from "@/components/ui/button"
import { comingSoonModules } from "@/lib/navigation/coming-soon"

export default async function ComingSoonPage({ searchParams }: { searchParams: Promise<{ module?: string }> }) {
  const { module: moduleId } = await searchParams
  const pendingModule = comingSoonModules.find((item) => item.id === moduleId)
  return <div className="min-h-screen">
    <Header title={pendingModule?.name || "À venir"} />
    <main className="p-4 md:p-6">
      <section className="mx-auto flex min-h-64 max-w-xl flex-col items-center justify-center gap-4 rounded-xl border bg-card p-8 text-center">
        <h2 className="text-2xl font-semibold">Coming soon</h2>
        <p className="text-sm text-muted-foreground">Ce module est en préparation et sera disponible prochainement.</p>
        <Button asChild variant="outline"><Link href="/dashboard">Retour au tableau de bord</Link></Button>
      </section>
    </main>
  </div>
}
