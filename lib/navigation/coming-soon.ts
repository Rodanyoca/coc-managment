export const comingSoonModules = [
  { id: "activites", name: "Activités", page: "/dashboard/activites", api: "/api/activites" },
  { id: "competitions", name: "Compétitions", page: "/dashboard/competitions", api: "/api/competitions" },
  { id: "equipes-nationales", name: "Équipes nationales", page: "/dashboard/equipes-nationales", api: "/api/equipes-nationales" },
  { id: "parametres", name: "Paramètres", page: "/dashboard/parametres", api: "/api/parametres" },
] as const

export function getComingSoonModule(pathname: string) {
  return comingSoonModules.find((module) => [module.page, module.api].some(
    (root) => pathname === root || pathname.startsWith(`${root}/`),
  ))
}
