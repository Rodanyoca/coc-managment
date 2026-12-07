export function shownValue(value?: string | null, fallback = "Non renseigné"): string {
  const text = String(value ?? "").trim()
  return text || fallback
}

export function actorInitials(name?: string | null, fallback = "AC"): string {
  const parts = String(name ?? "").trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return fallback
  const first = parts[0]?.[0] ?? ""
  const second = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : parts[0]?.[1] ?? ""
  return `${first}${second}`.toUpperCase() || fallback
}

export function formatActorDate(value?: string | null, fallback = "Non renseignée"): string {
  const text = String(value ?? "").trim()
  if (!text) return fallback
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (iso) {
    const [, year, month, day] = iso
    const parsed = new Date(Number(year), Number(month) - 1, Number(day))
    if (
      parsed.getFullYear() === Number(year)
      && parsed.getMonth() === Number(month) - 1
      && parsed.getDate() === Number(day)
    ) {
      return `${day}/${month}/${year}`
    }
    return text
  }
  const french = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (french) {
    const [, rawDay, rawMonth, year] = french
    const day = rawDay.padStart(2, "0")
    const month = rawMonth.padStart(2, "0")
    const parsed = new Date(Number(year), Number(month) - 1, Number(day))
    if (
      parsed.getFullYear() === Number(year)
      && parsed.getMonth() === Number(month) - 1
      && parsed.getDate() === Number(day)
    ) {
      return `${day}/${month}/${year}`
    }
    return text
  }
  return text
}

export function formatActorSex(value?: string | null, fallback = "Non renseigné"): string {
  const text = String(value ?? "").trim()
  if (!text) return fallback
  const normalized = text.toLocaleLowerCase("fr")
  if (["m", "h", "homme", "masculin"].includes(normalized)) return "Masculin"
  if (["f", "femme", "féminin", "feminin"].includes(normalized)) return "Féminin"
  return text
}

export type SecondaryLoadErrorKind = "forbidden" | "unavailable"

export function classifySecondaryLoadError(status?: number): {
  kind: SecondaryLoadErrorKind
  message: string
} {
  if (status === 401 || status === 403) {
    return {
      kind: "forbidden",
      message: "Accès non autorisé à cette section avec votre profil actuel.",
    }
  }
  return {
    kind: "unavailable",
    message: "Cette section est momentanément indisponible. Vous pouvez réessayer.",
  }
}

const LEGACY_TAB_ANCHORS: Record<string, string> = {
  general: "identite",
  infos: "identite",
  identite: "identite",
  coordonnees: "coordonnees",
  contact: "coordonnees",
  identifiants: "identifiants",
  rattachement: "rattachement",
  "entite-liee": "entite-liee",
  documents: "documents",
  passeport: "documents",
  parcours: "parcours",
  affiliations: "parcours",
  "equipes-nationales": "equipes-nationales",
  selections: "selections",
  participations: "selections",
  activites: "activites",
  observations: "observations",
}

export function resolveActorAnchor(raw?: string | null): string | null {
  const cleaned = String(raw ?? "").trim().replace(/^#/, "").toLowerCase()
  if (!cleaned) return null
  return LEGACY_TAB_ANCHORS[cleaned] ?? null
}
