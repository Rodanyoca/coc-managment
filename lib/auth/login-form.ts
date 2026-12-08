export const LOGIN_MESSAGES = {
  credentials: "Adresse e-mail ou mot de passe incorrect. Vérifiez votre saisie.",
  service: "Le service de connexion est momentanément indisponible. Réessayez dans quelques instants.",
  network: "Connexion impossible. Vérifiez votre connexion et réessayez.",
  limited: "Trop de tentatives de connexion. Réessayez plus tard.",
  validation: "Vérifiez les champs du formulaire.",
} as const

export function validateLogin(email: string, password: string) {
  return {
    email: !email.trim() ? "Saisissez votre adresse e-mail." : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? "Saisissez une adresse e-mail valide." : "",
    password: password.length === 0 ? "Saisissez votre mot de passe." : "",
  }
}

export function loginResponseMessage(status: number, retryAfter: string | null) {
  if (status === 401) return LOGIN_MESSAGES.credentials
  if (status === 400) return LOGIN_MESSAGES.validation
  if (status === 429) {
    const seconds = retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter) : NaN
    return Number.isSafeInteger(seconds) && seconds > 0
      ? LOGIN_MESSAGES.limited + " Réessayez à partir de " + new Date(Date.now() + seconds * 1000).toLocaleTimeString("fr-FR") + "."
      : LOGIN_MESSAGES.limited
  }
  return LOGIN_MESSAGES.service
}
