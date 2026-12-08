import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"
import ts from "typescript"

async function harness(auditResult = "ECHEC") {
  const source = await readFile(new URL("../../lib/competitions/mutation.ts", import.meta.url), "utf8")
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const logs: unknown[][] = []
  const dependencies: Record<string, unknown> = {
    "server-only": {},
    "node:crypto": { randomUUID: () => "request-12345678" },
    "next/server": { NextResponse: { json: Response.json } },
    "@/lib/api/errors": { apiErrorPayload: (error: Error, requestId: string, status = 500) => ({ payload: { message: error.message, requestId }, status }) },
    "@/lib/audit/logger": { writeAudit: async () => { throw new Error("Audit unavailable") } },
    "@/lib/auth": { getSession: async () => ({ idUser: "USER-1" }) },
    "@/lib/auth/authorization": { authorizeWithSource: async () => ({ allowed: true }) },
    "@/lib/users/data": { getAuthorizationsForUser: async () => [] },
    "@/lib/users/google-adapter": { createGoogleUsersSheetsAdapter: () => ({}) },
    "@/lib/users/repository": { UsersRepository: class {
      async getAuditLog() { return [{ requestId: "request-12345678", resultat: auditResult }] }
    } },
  }
  const exports: Record<string, Function> = {}
  new Function("require", "exports", "console", compiled)((id: string) => {
    assert.ok(id in dependencies, `Unexpected dependency: ${id}`)
    return dependencies[id]
  }, exports, { error: (...args: unknown[]) => logs.push(args) })
  const request = new Request("https://example.test/api/equipes-nationales", {
    method: "POST", headers: { "x-request-id": "request-12345678" }, body: JSON.stringify({ row: {} }),
  })
  return { run: exports.runSportMutation, request, logs }
}

test("une création confirmée reste réussie si le journal d’audit échoue", async () => {
  const { run, request, logs } = await harness()
  let writes = 0
  const response = await run(request, { action: "CREATE", typeObjet: "TEAM" }, async () => {
    writes++
    return { row: { id: "EQN-1" }, objectId: "EQN-1" }
  })
  assert.equal(response.status, 200)
  assert.equal((await response.json()).row.id, "EQN-1")
  assert.equal(writes, 1)
  assert.equal(logs.length, 1)
})

test("un véritable échec de création reste une erreur", async () => {
  const { run, request } = await harness()
  const response = await run(request, { action: "CREATE", typeObjet: "TEAM" }, async () => {
    throw new Error("Creation failed")
  })
  assert.equal(response.status, 500)
  assert.equal((await response.json()).message, "Creation failed")
})

test("une requête déjà réussie ne déclenche pas une deuxième écriture", async () => {
  const { run, request } = await harness("SUCCES")
  const response = await run(request, { action: "CREATE", typeObjet: "TEAM" }, async () => {
    assert.fail("duplicate write")
  })
  assert.equal(response.status, 409)
  assert.equal((await response.json()).alreadyProcessed, true)
})
