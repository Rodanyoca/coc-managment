const AVATAR_TONES = [
  "bg-rose-500/90 text-white",
  "bg-sky-500/90 text-white",
  "bg-violet-500/90 text-white",
  "bg-pink-500/90 text-white",
  "bg-amber-500/90 text-slate-950",
  "bg-emerald-500/90 text-slate-950",
  "bg-cyan-500/90 text-slate-950",
] as const

export function getInitials(name: string): string {
  const parts = String(name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!parts.length) return "?"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase()
}

export function avatarTone(seed: string): string {
  const text = String(seed ?? "")
  let hash = 0
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length]
}

export function campaignShortCode(name: string, fallbackId = ""): string {
  const cleaned = String(name ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim()
  if (!cleaned) return fallbackId.slice(-4).toUpperCase() || "CAMP"
  const upper = cleaned.toUpperCase()
  if (upper.includes("PREPAR")) return "PREP"
  if (upper.includes("STAGE")) return "STG"
  if (upper.includes("QUALIF")) return "QUAL"
  if (upper.includes("TOURNOI")) return "TRN"
  if (upper.includes("DEPLACE")) return "DEP"
  const words = cleaned.split(/\s+/).filter((w) => w.length > 2)
  if (words.length >= 2) {
    return words
      .slice(0, 3)
      .map((w) => w[0])
      .join("")
      .toUpperCase()
  }
  return cleaned.slice(0, 4).toUpperCase()
}

export function selectionStatusBadgeClass(status: string): string {
  const key = String(status ?? "").trim().toUpperCase()
  if (key === "SELECTIONNE") {
    return "border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
  }
  if (key === "PRESELECTIONNE") {
    return "border-sky-500/40 bg-sky-500/20 text-sky-300"
  }
  if (key === "REMPLACANT") {
    return "border-amber-500/40 bg-amber-500/20 text-amber-300"
  }
  if (key === "RETIRE" || key === "NON_RETENU") {
    return "border-rose-500/40 bg-rose-500/15 text-rose-300"
  }
  return "border-border bg-muted/40 text-muted-foreground"
}

export function campaignStatusBadgeClass(status: string): string {
  const key = String(status ?? "").trim().toUpperCase()
  if (key === "ACTIVE" || key === "EN_COURS") {
    return "border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
  }
  if (key === "PLANIFIEE") {
    return "border-sky-500/40 bg-sky-500/20 text-sky-300"
  }
  if (key === "ANNULEE") {
    return "border-rose-500/40 bg-rose-500/15 text-rose-300"
  }
  return "border-border bg-muted/40 text-muted-foreground"
}

export function delegationStatusBadgeClass(status: string): string {
  const key = String(status ?? "").trim().toUpperCase()
  if (key === "ACTIF") {
    return "border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
  }
  return "border-border bg-muted/40 text-muted-foreground"
}

export function formatShortDateFr(isoDate: string): string {
  if (!isoDate) return "—"
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return isoDate
  return `${match[3]}/${match[2]}`
}
