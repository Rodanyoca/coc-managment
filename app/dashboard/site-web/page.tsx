import Link from "next/link"
import {
  ArrowRight,
  Building2,
  CalendarDays,
  FileText,
  GalleryHorizontalEnd,
  History,
  Images,
  Landmark,
  Megaphone,
  Newspaper,
  Tags,
  Trophy,
  Users,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { Header } from "@/components/dashboard/header"
import { cn } from "@/lib/utils"

type ModuleItem = {
  name: string
  role: string
  slug: string
  icon: LucideIcon
  pending?: boolean
}

type ModuleGroup = {
  title: string
  items: ModuleItem[]
}

const MODULE_GROUPS: ModuleGroup[] = [
  {
    title: "À publier",
    items: [
      { name: "Sliders", role: "Bannières de l’accueil du site", slug: "sliders", icon: GalleryHorizontalEnd },
      { name: "Actualités", role: "Articles et brèves du site", slug: "actualites", icon: Newspaper },
      { name: "Communiqués", role: "Communications officielles", slug: "communiques", icon: Megaphone },
      { name: "Événements", role: "Agenda et manifestations", slug: "evenements", icon: CalendarDays, pending: true },
    ],
  },
  {
    title: "Vos ressources",
    items: [
      { name: "Galeries", role: "Albums de photos du site", slug: "galeries", icon: Images, pending: true },
      { name: "Documents", role: "Publications et textes officiels", slug: "documents", icon: FileText, pending: true },
      { name: "Athlètes", role: "Fiches publiques des athlètes", slug: "athletes", icon: Users, pending: true },
      { name: "Catégories d’actualités", role: "Organiser les contenus", slug: "categories", icon: Tags },
    ],
  },
  {
    title: "Le Comité",
    items: [
      { name: "Historique", role: "L’histoire du Comité", slug: "historique", icon: History, pending: true },
      { name: "Gouvernance", role: "Instances et responsables", slug: "gouvernance", icon: Landmark, pending: true },
      { name: "Jeux", role: "Participations et délégations", slug: "jeux", icon: Trophy, pending: true },
      { name: "Entités", role: "Fédérations et structures rattachées", slug: "entites", icon: Building2, pending: true },
    ],
  },
]

export default function SiteWebAdministrationPage() {
  return (
    <div className="min-h-screen min-w-0">
      <Header title="Site web" subtitle="Vos contenus et vos outils de publication" />
      <main className="min-w-0 space-y-6 p-4 sm:p-6" aria-label="Rubriques du site web">
        <div className="overflow-hidden rounded-xl border border-border/70 bg-card/55 shadow-[0_12px_32px_rgba(2,12,23,0.22)]">
          <div
            className="hidden grid-cols-[3.5rem_minmax(12rem,1.15fr)_minmax(14rem,1.4fr)_8.5rem_7.5rem] items-center gap-4 border-b border-border/70 bg-muted/55 px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground md:grid"
            aria-hidden="true"
          >
            <span>Icône</span>
            <span>Module</span>
            <span>Rôle</span>
            <span>État</span>
            <span className="text-right">Accès</span>
          </div>

          <div className="divide-y divide-border/50">
            {MODULE_GROUPS.map((group) => (
              <section key={group.title} aria-label={group.title}>
                <div className="flex items-center justify-between border-b border-border/50 bg-background/45 px-5 py-2.5">
                  <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    {group.title}
                  </h2>
                  <span className="text-[11px] text-muted-foreground/80">
                    {group.items.length} entrées
                  </span>
                </div>

                <ul className="divide-y divide-border/40">
                  {group.items.map((item) => {
                    const Icon = item.icon

                    if (item.pending) {
                      return (
                        <li
                          key={item.slug}
                          className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 border-l-2 border-l-transparent px-4 py-3.5 opacity-60 sm:px-5 md:grid-cols-[3.5rem_minmax(12rem,1.15fr)_minmax(14rem,1.4fr)_8.5rem_7.5rem] md:gap-4"
                        >
                          <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-border/40 bg-muted/30 text-muted-foreground">
                            <Icon aria-hidden="true" className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground/80">{item.name}</p>
                            <p className="truncate text-xs text-muted-foreground md:hidden">{item.role}</p>
                          </div>
                          <p className="hidden truncate text-sm text-muted-foreground md:block">{item.role}</p>
                          <div className="justify-self-end md:justify-self-start">
                            <span className="inline-flex items-center rounded-full border border-slate-400/25 bg-slate-500/20 px-2.5 py-0.5 text-xs font-medium text-slate-300">
                              À configurer
                            </span>
                          </div>
                          <span className="hidden text-right text-xs text-muted-foreground md:block">
                            Non disponible
                          </span>
                        </li>
                      )
                    }

                    return (
                      <li key={item.slug}>
                        <Link
                          href={`/dashboard/site-web/${item.slug}`}
                          aria-label={`Ouvrir : ${item.name}`}
                          className={cn(
                            "group relative grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 border-l-2 border-l-transparent px-4 py-3.5 transition-colors sm:px-5 md:grid-cols-[3.5rem_minmax(12rem,1.15fr)_minmax(14rem,1.4fr)_8.5rem_7.5rem] md:gap-4",
                            "hover:border-l-primary hover:bg-primary/[0.06]",
                            "focus-visible:z-10 focus-visible:rounded-md focus-visible:border-l-primary focus-visible:bg-primary/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset",
                          )}
                        >
                          <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-border/60 bg-background/60 text-muted-foreground transition-colors group-hover:border-primary/40 group-hover:bg-primary/10 group-hover:text-primary">
                            <Icon aria-hidden="true" className="h-4 w-4" />
                          </span>

                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground transition-colors group-hover:text-primary">
                              {item.name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground md:hidden">{item.role}</p>
                          </div>

                          <p className="hidden truncate text-sm text-muted-foreground transition-colors group-hover:text-foreground/90 md:block">
                            {item.role}
                          </p>

                          <div className="flex items-center gap-3 justify-self-end md:justify-self-start">
                            <span className="inline-flex items-center rounded-full border border-emerald-500/35 bg-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                              Opérationnel
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary md:hidden">
                              Ouvrir
                              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                            </span>
                          </div>

                          <span className="hidden items-center justify-end gap-1.5 text-sm font-semibold text-primary md:inline-flex">
                            Ouvrir
                            <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </main>
    </div>
  )
}
