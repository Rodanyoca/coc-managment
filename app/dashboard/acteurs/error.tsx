"use client"

import Link from "next/link"
import { ArrowLeft, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function ActorsError({ reset }: { reset: () => void }) {
  return (
    <main role="alert" className="mx-auto max-w-2xl space-y-4 p-6">
      <h1 className="text-xl font-semibold text-foreground">Fiche acteur momentanément indisponible</h1>
      <p className="text-sm text-muted-foreground">
        Les données n’ont pas pu être chargées depuis le service. Aucune information n’a été remplacée par un état vide.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={reset}>
          <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
          Réessayer
        </Button>
        <Button asChild variant="outline">
          <Link href="/dashboard/acteurs">
            <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
            Retour aux acteurs
          </Link>
        </Button>
      </div>
    </main>
  )
}
