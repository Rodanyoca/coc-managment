"use client"

import { apiFetch } from "@/lib/api/client"

import Image from "next/image"
import Link from "next/link"
import { useRef, useState } from "react"
import { Eye, EyeOff, LoaderCircle, LockKeyhole } from "lucide-react"

import { LOGIN_MESSAGES, loginResponseMessage, validateLogin } from "@/lib/auth/login-form"
import { normalizeLoginRedirect } from "@/lib/auth/login-redirect"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import styles from "./login.module.css"

type SubmissionPhase = "idle" | "request" | "redirect"

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [phase, setPhase] = useState<SubmissionPhase>("idle")
  const [error, setError] = useState("")
  const [fieldErrors, setFieldErrors] = useState({ email: "", password: "" })
  const emailInput = useRef<HTMLInputElement>(null)
  const passwordInput = useRef<HTMLInputElement>(null)
  const submissionLocked = useRef(false)
  const loading = phase !== "idle"

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submissionLocked.current) return
    const errors = validateLogin(email, password)
    setFieldErrors(errors)
    if (errors.email || errors.password) {
      setError("")
      ;(errors.email ? emailInput : passwordInput).current?.focus()
      return
    }
    submissionLocked.current = true
    setPhase("request")
    let authenticated = false

    try {
      const response = await apiFetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      })

      if (!response.ok) {
        setError(loginResponseMessage(response.status, response.headers.get("Retry-After")))
        return
      }

      const result = await response.json().catch(() => null)
      if (result?.ok !== true || typeof result.redirectTo !== "string") {
        setError(LOGIN_MESSAGES.service)
        return
      }
      authenticated = true
      setPhase("redirect")
      // Une connexion change l'état d'authentification côté serveur. Une
      // navigation complète évite de réutiliser un arbre RSC préchargé avant
      // la pose du cookie de session, ce qui provoquait un retour vers /login.
      window.location.replace(normalizeLoginRedirect(result.redirectTo))
    } catch {
      setError(LOGIN_MESSAGES.network)
    } finally {
      if (!authenticated) {
        submissionLocked.current = false
        setPhase("idle")
      }
    }
  }

  return (
    <main className={styles.page}>
      <section className={styles.hero} aria-label="Mouvement olympique congolais">
        <div className={styles.heroInner}>
          <div className={styles.brandLockup}>
            <div className={styles.brandLogo}>
              <Image
                src="/images/logo-coc.png"
                alt="Logo du COC"
                fill
                sizes="(max-width: 1023px) 240px, (max-width: 1440px) 48vw, 660px"
                className={styles.brandLogoImage}
                loading="eager"
              />
            </div>
          </div>
          <div className={styles.heroContent}>
            <p className={styles.eyebrow}>Comité national olympique</p>
            <h2>Ensemble, portons plus haut les couleurs de la RDC.</h2>
            <p className={styles.introduction}>
              Une plateforme nationale dédiée à la structuration, à l’identification et au développement du mouvement olympique congolais.
            </p>
          </div>
        </div>
        <div className={styles.nationalLine} aria-hidden="true" />
      </section>

      <aside className={styles.loginPanel} aria-labelledby="login-title">
        <div className={styles.panelContent}>
          <div className={styles.mobileBrand}>
            <Image src="/images/logo-coc.png" alt="Logo du COC" width={240} height={240} className={styles.mobileLogo} />
          </div>
          <div className={styles.welcome}>
            <p className={styles.panelEyebrow}>Comité Olympique Congolais</p>
            <h1 id="login-title">Espace institutionnel</h1>
          </div>

          <form method="post" noValidate onSubmit={handleSubmit} className={styles.form} aria-busy={loading}>
            <div className={styles.field}>
              <Label htmlFor="email">Adresse e-mail</Label>
              <div className={styles.inputWrap}>
                <Input
                  ref={emailInput}
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={email}
                  onChange={(event) => { setEmail(event.target.value); setFieldErrors((current) => ({ ...current, email: "" })); setError("") }}
                  disabled={loading}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? "email-error" : undefined}
                  required
                />
              </div>
              {fieldErrors.email && <p id="email-error" role="alert" className={styles.error}>{fieldErrors.email}</p>}
            </div>

            <div className={styles.field}>
              <Label htmlFor="password">Mot de passe</Label>
              <div className={styles.inputWrap}>
                <Input
                  ref={passwordInput}
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => { setPassword(event.target.value); setFieldErrors((current) => ({ ...current, password: "" })); setError("") }}
                  disabled={loading}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? "password-error" : undefined}
                  required
                />
                <button
                  type="button"
                  className={styles.passwordToggle}
                  disabled={loading}
                  aria-controls="password"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                >
                  {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                </button>
              </div>
              {fieldErrors.password && <p id="password-error" role="alert" className={styles.error}>{fieldErrors.password}</p>}
            </div>

            <div className={styles.messageSlot}>
              {error && (
                <p id="login-error" className={styles.error} style={{ visibility: loading ? "hidden" : "visible" }} role={loading ? undefined : "alert"} aria-hidden={loading}>
                  {error}
                </p>
              )}
            </div>

            <Button type="submit" className={styles.submit} disabled={loading}>
              {loading && <LoaderCircle className={styles.spinner} aria-hidden="true" />}
              {!loading && <LockKeyhole aria-hidden="true" />}
              {phase === "redirect" ? "Redirection en cours…" : loading ? "Connexion en cours…" : "Se connecter"}
            </Button>
          </form>
          <span className={styles.srOnly} role="status">{phase === "redirect" ? "Redirection en cours…" : loading ? "Connexion en cours…" : ""}</span>

          <nav aria-label="Informations institutionnelles" className={styles.legalLinks}>
            <Link prefetch={false} href="/confidentialite">Politique de confidentialité</Link>
            <Link prefetch={false} href="/conditions-utilisation">Conditions d’utilisation</Link>
          </nav>
          <p className={styles.platformLabel}>Plateforme du standard national de données sportives congolais</p>
          <p className={styles.signature} aria-label="Design par DS Concept">
            <span>Design by</span>
            <strong>DS Concept</strong>
          </p>
        </div>
      </aside>
    </main>
  )
}
