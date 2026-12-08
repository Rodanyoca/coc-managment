import assert from 'node:assert/strict'
import test from 'node:test'
import { loadServerModule } from '../../scripts/cpu-audit/module-harness.mjs'

const root = process.cwd()
async function fixture() {
  const state = { allowed: true, authorizations: 0 }
  const result = (kind, data = {}) => ({ kind, ...data, cookies: { set() {} } })
  const data = await loadServerModule(root, 'proxy.ts', {
    'next/server': { NextResponse: {
      next: () => result('next'),
      redirect: url => result('redirect', { url: String(url) }),
      rewrite: url => result('rewrite', { url: String(url) }),
      json: (body, options) => result('json', { body, status: options.status }),
    } },
    '@/lib/auth/session-resolution': { resolveSession: async () => ({ ok: true, requiresActivation: false, user: { idUser: 'TEST' }, payload: { exp: 9999999999 } }) },
    '@/lib/auth/authorization': { authorizeWithSource: async () => { state.authorizations++; return { allowed: state.allowed, reason: state.allowed ? 'ALLOWED' : 'EXPLICIT_ASSIGNMENT_REQUIRED' } } },
    '@/lib/users/data': { getUserById: async () => ({}), getAuthorizationsForUser: async () => [] },
    '@/lib/navigation/snapshot': { createNavigationSnapshot: () => 'synthetic', NAVIGATION_COOKIE_NAME: 'navigation' },
  })
  const invoke = (pathname, { method = 'GET', token = true } = {}) => data.proxy({
    url: `https://synthetic.invalid${pathname}`, nextUrl: new URL(`https://synthetic.invalid${pathname}`), method,
    cookies: { get: () => token ? { value: 'synthetic-token' } : undefined },
  })
  return { state, invoke }
}

test('pending module lookup covers descendants without disabling federation-specific settings', async () => {
  const { getComingSoonModule: lookup } = await loadServerModule(root, 'lib/navigation/coming-soon.ts', {})
  for (const id of ['activites', 'competitions', 'equipes-nationales', 'parametres']) {
    assert.equal(lookup(`/dashboard/${id}`)?.id, id)
    assert.equal(lookup(`/dashboard/${id}/EXAMPLE/modifier`)?.id, id)
    assert.equal(lookup(`/api/${id}/EXAMPLE`)?.id, id)
    assert.equal(lookup(`/dashboard/${id}-autre`), undefined)
  }
  for (const path of ['/dashboard', '/dashboard/federations/F1/parametres', '/dashboard/acteurs/athletes', '/dashboard/site-web', '/dashboard/utilisateurs']) assert.equal(lookup(path), undefined)
})

test('authorized direct pages are rewritten to Coming soon, while active modules remain reachable', async () => {
  const f = await fixture()
  for (const id of ['activites', 'competitions', 'equipes-nationales', 'parametres']) {
    const response = await f.invoke(`/dashboard/${id}/EXAMPLE`)
    assert.equal(response.kind, 'rewrite')
    assert.equal(new URL(response.url).pathname, '/dashboard/a-venir')
    assert.equal(new URL(response.url).searchParams.get('module'), id)
  }
  for (const path of ['/dashboard', '/dashboard/federations/F1/parametres', '/dashboard/acteurs/athletes', '/dashboard/site-web', '/dashboard/a-venir']) assert.equal((await f.invoke(path)).kind, 'next')
})

test('pending APIs block both reads and writes before a business handler can run', async () => {
  const f = await fixture()
  for (const id of ['activites', 'competitions', 'equipes-nationales', 'parametres']) for (const method of ['GET', 'POST', 'PATCH', 'DELETE']) {
    const response = await f.invoke(`/api/${id}/EXAMPLE`, { method })
    assert.equal(response.kind, 'json')
    assert.equal(response.status, 503)
    assert.equal(response.body.code, 'MODULE_COMING_SOON')
  }
  assert.equal(f.state.authorizations, 16)
})

test('Coming soon never bypasses authentication or authorization', async () => {
  const f = await fixture()
  assert.equal((await f.invoke('/dashboard/competitions', { token: false })).kind, 'redirect')
  assert.equal(f.state.authorizations, 0)
  f.state.allowed = false
  assert.equal((await f.invoke('/dashboard/competitions')).kind, 'redirect')
  assert.equal((await f.invoke('/api/competitions', { method: 'POST' })).status, 403)
})
