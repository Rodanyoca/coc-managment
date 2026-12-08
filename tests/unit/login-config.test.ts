import assert from "node:assert/strict"
import test from "node:test"
import { describeAuthenticationFailure } from "../../lib/auth/login-error.ts"
test("les pannes et configurations restent des 503 sans diagnostic public", () => {
 for (const detail of ["AUTH_SECRET missing", "GOOGLE_SHEETS_USERS_SPREADSHEET_ID est manquant", "source outage"]) {
  const result = describeAuthenticationFailure(new Error(detail))
  assert.equal(result.status,503)
  assert.equal(result.message,"Le service de connexion est momentanément indisponible. Réessayez dans quelques instants.")
 }
})
