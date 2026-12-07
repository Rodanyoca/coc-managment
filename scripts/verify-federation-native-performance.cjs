// Offline browser smoke: real detail/contact components, synthetic data, GET requests intercepted.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), assert = require('node:assert/strict');
const { chromium, expect } = require('@playwright/test');
(async () => {
  const dir = await require('../tests/helpers/federation-editor-preview.cjs').prepare({ compact: true });
  const out = path.resolve('docs/performance/federations-acteurs-2026-12-07');
  const server = http.createServer((req, res) => {
    const file = { '/': 'index.html', '/bundle.js': 'bundle.js', '/style.css': 'style.css', '/font.woff2': 'font.woff2' }[new URL(req.url, 'http://fixture.invalid').pathname];
    if (!file) { res.writeHead(404); return res.end(); }
    res.setHeader('content-type', file.endsWith('.js') ? 'application/javascript' : file.endsWith('.css') ? 'text/css' : file.endsWith('.woff2') ? 'font/woff2' : 'text/html');
    res.end(fs.readFileSync(path.join(dir, file)));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ headless: true }), requests = [], errors = [], views = [];
  try {
    for (const width of [1440, 1024, 390, 320]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/api/**', async route => {
        const request = route.request(), url = new URL(request.url());
        assert.equal(request.method(), 'GET'); assert.equal(url.pathname, '/api/federations/contacts'); assert.equal(url.searchParams.get('mode'), 'display');
        requests.push({ width, method: request.method(), path: url.pathname, display: true });
        return route.fulfill({ json: { contacts: [{ id_contact_entite: 'SYN-CONTACT', id_entite: url.searchParams.get('entityId'), id_type_acteur: 'TYPACT006', id_acteur_coc: 'SYN-ACTOR', nom_complet: 'Contact synthétique', fonction_contact: 'Secrétariat', est_contact_principal: true, statut: 'ACTIF', telephone: '', email: '', observation: '', type_acteur: 'Autre acteur' }], options: [], types: [] } });
      });
      await page.goto('http://127.0.0.1:' + server.address().port + '/?mode=detail', { waitUntil: 'networkidle' });
      await expect(page.getByRole('heading', { name: 'Informations générales' })).toBeVisible();
      await expect(page.getByText('Contact synthétique', { exact: true }).first()).toBeVisible();
      await expect(page.getByRole('button', { name: 'Ajouter une personne de contact', exact: true })).toHaveCount(0);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await page.getByRole('button', { name: 'Suivant', exact: true }).click();
      await expect(page.getByText('Ligue synthétique 11', { exact: true })).toBeVisible();
      if (width === 390) await page.screenshot({ path: path.join(out, 'contacts-mobile.png'), fullPage: true, animations: 'disabled' });
      views.push({ width, visibleContacts: true, displayOnly: true, noHorizontalOverflow: true, localPagination: true });
      await page.close();
      console.log('PASS native federation contacts ' + width + 'px');
    }
    assert.deepEqual(errors, []);
    fs.writeFileSync(path.join(out, 'browser.json'), JSON.stringify({ views, requests, errors, writes: 0 }, null, 2));
  } finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
})().catch(error => { console.error(error); process.exitCode = 1; });
