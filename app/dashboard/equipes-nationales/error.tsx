"use client"

import Link from "next/link"
import { AlertTriangle, ArrowLeft, RefreshCw } from "lucide-react"
import { Header } from "@/components/dashboard/header"
import { Button } from "@/components/ui/button"

export default function NationalTeamsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="min-w-0">
      <Header title="Équipes nationales" subtitle="Erreur de chargement de la source" />
      <main className="mx-auto max-w-2xl space-y-4 p-4 md:p-6">
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-sm">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
            <div className="space-y-2">
              <h2 className="text-base font-semibold text-destructive">
                Source Équipes nationales momentanément indisponible
              </h2>
              <p className="text-muted-foreground">
                Une erreur technique empêche la lecture des données. Cet état est distinct d’une liste vide ou d’une fiche introuvable.
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                <Button type="button" variant="outline" onClick={reset}>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Réessayer
                </Button>
                <Button asChild variant="ghost">
                  <Link href="/dashboard/equipes-nationales">
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Retour à la liste
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
