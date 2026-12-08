import { expect, test, type Page } from "@playwright/test"

const viewports = [
  { name: "390x844-mobile", width: 390, height: 844 },
  { name: "320x568-mobile", width: 320, height: 568 },
  { name: "844x390-landscape", width: 844, height: 390 },
  { name: "1024x600", width: 1024, height: 600 },
  { name: "1366x768", width: 1366, height: 768 },
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1920x1080", width: 1920, height: 1080 },
]

async function fillCredentials(page: Page) {
  await page.getByLabel("Adresse e-mail").fill("synthetic@example.invalid")
  await page.getByLabel("Mot de passe", { exact: true }).fill("mot-de-passe")
}

test("affiche la composition institutionnelle COC", async ({ page }) => {
  await page.goto("/login")
  await expect(page.getByRole("heading", { name: /portons plus haut les couleurs/i })).toBeVisible()
  await expect(page.getByRole("img", { name: "Logo du COC" })).toBeVisible()
  await expect(page.getByRole("region", { name: "Mouvement olympique congolais" }).getByText("COC", { exact: true })).toHaveCount(0)
  await expect(page.locator("main > section")).toHaveCSS("background-color", "rgb(244, 247, 251)")
  await expect(page.locator('img[src*="delegation-rdc"]')).toHaveCount(0)
  const logoBox = await page.getByRole("img", { name: "Logo du COC" }).boundingBox()
  expect(logoBox?.height).toBeGreaterThan(300)
  await expect(page.locator("main > section")).not.toContainText("Comité Olympique Congolais")
  const loginPanel = page.getByRole("complementary", { name: "Espace institutionnel" })
  await expect(loginPanel.getByText("Comité Olympique Congolais")).toBeVisible()
  await expect(loginPanel.getByRole("heading", { name: "Espace institutionnel" })).toBeVisible()
  await expect(page.getByText("Comité national olympique")).toBeVisible()
  await expect(page.getByLabel("Design par DS Concept")).toBeVisible()
  await expect(page.getByLabel("Adresse e-mail")).toHaveAttribute("autocomplete", "username")
  await expect(page.getByLabel("Mot de passe", { exact: true })).toHaveAttribute("autocomplete", "current-password")
})

test("masque le visuel sur mobile et conserve les contrôles clavier", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/login")
  await expect(page.locator("main > section")).toBeHidden()
  await expect(page.getByText("Comité Olympique Congolais")).toBeVisible()
  await expect(page.getByLabel("Adresse e-mail")).toBeVisible()
  await expect(page.getByLabel("Mot de passe", { exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: "Se connecter" })).toBeVisible()

  await page.getByLabel("Adresse e-mail").focus()
  await page.keyboard.press("Tab")
  await expect(page.getByLabel("Mot de passe", { exact: true })).toBeFocused()
  await page.keyboard.press("Tab")
  await expect(page.getByRole("button", { name: "Afficher le mot de passe" })).toBeFocused()
  await expect(page.getByRole("button", { name: "Afficher le mot de passe" })).toHaveCSS("outline-width", "3px")
  await page.keyboard.press("Tab")
  await expect(page.getByRole("button", { name: "Se connecter" })).toBeFocused()
})

test("respecte l’ordre clavier et la réduction des animations", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/login")
  await page.getByLabel("Adresse e-mail").focus()
  await page.keyboard.press("Tab")
  await expect(page.getByLabel("Mot de passe", { exact: true })).toBeFocused()
  await page.keyboard.press("Tab")
  await expect(page.getByRole("button", { name: "Afficher le mot de passe" })).toBeFocused()
  await page.keyboard.press("Tab")
  await expect(page.getByRole("button", { name: "Se connecter" })).toBeFocused()
  const animationNames = await page.locator("main").evaluate((main) =>
    [...main.querySelectorAll("*")].map((element) => getComputedStyle(element).animationName),
  )
  expect(animationNames.every((name) => name === "none")).toBe(true)
})

test("affiche et masque le mot de passe au clavier", async ({ page }) => {
  await page.goto("/login")
  const password = page.getByLabel("Mot de passe", { exact: true })
  await password.fill("secret")
  await expect(password).toHaveAttribute("type", "password")
  await page.getByRole("button", { name: "Afficher le mot de passe" }).focus()
  await page.keyboard.press("Enter")
  await expect(password).toHaveAttribute("type", "text")
  await expect(page.getByRole("button", { name: "Masquer le mot de passe" })).toBeFocused()
})

for (const status of [401]) {
  test(`affiche une erreur d’identification pour ${status}`, async ({ page }) => {
    await page.route("**/api/auth/login", (route) => route.fulfill({ status, contentType: "application/json", body: "{}" }))
    await page.goto("/login")
    await fillCredentials(page)
    await page.getByLabel("Mot de passe", { exact: true }).press("Enter")
    await expect(page.locator("#login-error")).toContainText("Adresse e-mail ou mot de passe incorrect.")
    await expect(page.getByRole("button", { name: "Se connecter" })).toBeEnabled()
  })
}

test("distingue une requête invalide d’un service indisponible", async ({ page }) => {
  let status = 400
  await page.route("**/api/auth/login", (route) => route.fulfill({ status, contentType: "application/json", body: "{}" }))
  await page.goto("/login")
  await fillCredentials(page)
  await page.getByRole("button", { name: "Se connecter" }).click()
  await expect(page.locator("#login-error")).toContainText("Vérifiez les champs")
  status = 500
  await page.getByRole("button", { name: "Se connecter" }).click()
  await expect(page.locator("#login-error")).toContainText("momentanément indisponible")
})

test("affiche le chargement, bloque une double soumission puis redirige", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  let calls = 0
  let redirectSnapshot: { label: string; emailDisabled: boolean; passwordDisabled: boolean; buttonDisabled: boolean } | null = null
  await page.exposeFunction("captureLoginRedirect", (snapshot: typeof redirectSnapshot) => { redirectSnapshot = snapshot })
  await page.route("**/dashboard**", (route) => route.abort("failed"))
  await page.route("**/api/auth/login", async (route) => {
    calls += 1
    await new Promise((resolve) => setTimeout(resolve, 1_000))
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, redirectTo: "/dashboard" }) })
  })
  await page.goto("/login")
  await fillCredentials(page)
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      const button = document.querySelector<HTMLButtonElement>('button[type="submit"]')
      if (button?.textContent?.includes("Redirection en cours")) {
        void (window as unknown as { captureLoginRedirect: (value: unknown) => Promise<void> }).captureLoginRedirect({
          label: button.textContent.trim(),
          emailDisabled: Boolean(document.querySelector<HTMLInputElement>('#email')?.disabled),
          passwordDisabled: Boolean(document.querySelector<HTMLInputElement>('#password')?.disabled),
          buttonDisabled: button.disabled,
        })
        observer.disconnect()
      }
    })
    observer.observe(document.body, { childList: true, subtree: true, characterData: true })
  })
  const initialForm = await page.locator("form").boundingBox()
  const destinationRequest = page.waitForRequest((request) => new URL(request.url()).pathname === "/dashboard")
  await page.locator("form").evaluate((form) => {
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
  })
  await expect(page.getByRole("button", { name: "Connexion en cours…" })).toBeDisabled()
  expect(await page.locator("form").boundingBox()).toEqual(initialForm)
  await expect(page.getByLabel("Adresse e-mail")).toBeDisabled()
  await expect(page.getByLabel("Mot de passe", { exact: true })).toBeDisabled()
  await destinationRequest
  await expect.poll(() => redirectSnapshot).not.toBeNull()
  expect(redirectSnapshot).toEqual({ label: "Redirection en cours…", emailDisabled: true, passwordDisabled: true, buttonDisabled: true })
  expect(calls).toBe(1)
})

test("deux validations Entrée immédiates ne créent qu'une requête", async ({ page }) => {
  let calls = 0
  await page.route("**/api/auth/login", async (route) => {
    calls += 1
    await new Promise((resolve) => setTimeout(resolve, 500))
    await route.fulfill({ status: 401, contentType: "application/json", body: "{}" })
  })
  await page.goto("/login")
  await fillCredentials(page)
  await page.getByLabel("Mot de passe", { exact: true }).focus()
  await page.keyboard.press("Enter")
  await page.keyboard.press("Enter")
  await expect(page.locator("#login-error")).toBeVisible()
  expect(calls).toBe(1)
  await expect(page.getByRole("button", { name: "Se connecter" })).toBeEnabled()
})

test("redirige une première connexion vers l'activation sans modifier l'interface", async ({ page }) => {
  await page.route("**/api/auth/login", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, redirectTo: "/activation" }) }))
  await page.goto("/login")
  await fillCredentials(page)
  const activationRequest = page.waitForRequest((request) => new URL(request.url()).pathname === "/activation")
  await page.getByRole("button", { name: "Se connecter" }).click()
  await activationRequest
})

test("respecte la destination accessible renvoyée après connexion", async ({ page }) => {
  await page.route("**/api/auth/login", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, redirectTo: "/mon-compte" }) }))
  await page.goto("/login")
  await fillCredentials(page)
  const accountRequest = page.waitForRequest((request) => new URL(request.url()).pathname === "/mon-compte")
  await page.getByRole("button", { name: "Se connecter" }).click()
  await accountRequest
})

test("gère une panne réseau simulée", async ({ page }) => {
  await page.route("**/api/auth/login", (route) => route.abort("failed"))
  await page.goto("/login")
  await fillCredentials(page)
  await page.getByRole("button", { name: "Se connecter" }).click()
  await expect(page.locator("#login-error")).toContainText("Vérifiez votre connexion")
  await expect(page.getByRole("button", { name: "Se connecter" })).toBeEnabled()
})

for (const viewport of viewports) {
  test(`reste accessible sans débordement horizontal à ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.goto("/login")
    await expect(page.getByRole("button", { name: "Se connecter" })).toBeVisible()
    const dimensions = await page.evaluate(() => ({
      documentHeight: document.documentElement.scrollHeight,
      viewportHeight: window.innerHeight,
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
    }))
    await page.getByRole("button", { name: "Se connecter" }).scrollIntoViewIfNeeded()
    expect(dimensions.documentWidth).toBeLessThanOrEqual(dimensions.viewportWidth)
    await page.screenshot({ path: `test-results/screenshots/login-${viewport.name}.png`, fullPage: true })
  })
}

test("erreurs de champ françaises sans requête et focus", async ({page}) => {
 let calls=0; await page.route("**/api/auth/login", route=>{calls++;return route.abort()})
 await page.goto("/login"); await page.getByRole("button",{name:"Se connecter"}).click()
 await expect(page.locator("#email-error")).toHaveText("Saisissez votre adresse e-mail.")
 await expect(page.locator("#password-error")).toHaveText("Saisissez votre mot de passe.")
 await expect(page.locator("#email")).toBeFocused()
 await page.locator("#email").fill("bad"); await page.getByRole("button",{name:"Se connecter"}).click()
 await expect(page.locator("#email-error")).toHaveText("Saisissez une adresse e-mail valide.")
 expect(calls).toBe(0)
})
for(const status of [429,503,403]) test("message sûr HTTP "+status, async ({page})=>{
 await page.route("**/api/auth/login",route=>route.fulfill({status,headers:status===429?{"Retry-After":"60"}:{},json:{error:"PRIVATE TECHNICAL DETAIL"}}))
 await page.goto("/login"); await fillCredentials(page); await page.getByRole("button",{name:"Se connecter"}).click()
 await expect(page.locator("#login-error")).toContainText(status===429?"Trop de tentatives":"momentanément indisponible")
 await expect(page.locator("#login-error")).not.toContainText("PRIVATE")
 if(status===429) await expect(page.locator("#login-error")).toContainText("à partir de")
})
test("liens publics et absence de requêtes métier",async({page})=>{
 const errors:string[]=[]; page.on("pageerror",error=>errors.push(error.message))
 const api:string[]=[]; page.on("request",r=>{if(new URL(r.url()).pathname.startsWith("/api/"))api.push(r.url())})
 await page.goto("/login"); await page.getByRole("button",{name:"Se connecter"}).waitFor()
 expect(api).toEqual([])
 expect(errors).toEqual([])
 for(const [name,path] of [["Politique de confidentialité","/confidentialite"],["Conditions d’utilisation","/conditions-utilisation"]]) {
  await expect(page.getByRole("link",{name})).toHaveAttribute("href",path)
  const response=await page.request.get(path); expect(response.status()).toBe(200); expect(await response.text()).toContain("Comité Olympique Congolais")
 }
})
test("un faux succès ne déclenche aucune navigation",async({page})=>{
 await page.route("**/api/auth/login",route=>route.fulfill({json:{ok:false,redirectTo:"/dashboard"}}))
 await page.goto("/login"); await fillCredentials(page); await page.getByRole("button",{name:"Se connecter"}).click()
 await expect(page.locator("#login-error")).toContainText("momentanément indisponible"); expect(new URL(page.url()).pathname).toBe("/login")
})

test("présentation stable pendant une nouvelle tentative et aucun délai inventé", async ({page})=>{
 let release: (()=>void) | undefined
 let calls=0
 await page.route("**/api/auth/login",async route=>{
  calls++
  if(calls===1)return route.fulfill({status:429,json:{}})
  await new Promise<void>(resolve=>{release=resolve})
  await route.fulfill({status:503,json:{}})
 })
 await page.emulateMedia({reducedMotion:"reduce"})
 await page.goto("/login"); await fillCredentials(page)
 await page.getByRole("button",{name:"Se connecter"}).click()
 await expect(page.locator("#login-error")).toHaveText("Trop de tentatives de connexion. Réessayez plus tard.")
 const before=await page.locator("form").boundingBox()
 await page.getByRole("button",{name:"Se connecter"}).click()
 await expect(page.getByRole("button",{name:"Connexion en cours…"})).toBeDisabled()
 expect(await page.locator("form").boundingBox()).toEqual(before)
 await expect(page.locator("#login-error")).toBeHidden()
 release?.()
 await expect(page.locator("#login-error")).toContainText("momentanément indisponible")
})
