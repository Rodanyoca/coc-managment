// Synthetic browser fixture only. All API calls are intercepted; no Google credentials loaded.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), assert = require('node:assert/strict');
const { chromium, expect } = require('@playwright/test');
const { prepare } = require('../tests/helpers/federation-editor-preview.cjs');
(async () => {
  const dir = await prepare();
  const server = http.createServer((req, res) => {
    const name = new URL(req.url, 'http://fixture.invalid').pathname;
    const file = { '/': 'index.html', '/bundle.js': 'bundle.js', '/style.css': 'style.css', '/font.woff2': 'font.woff2' }[name];
    if (!file) { res.writeHead(404); return res.end(); }
    res.setHeader('content-type', name.endsWith('.js') ? 'application/javascript' : name.endsWith('.css') ? 'text/css' : name.endsWith('.woff2') ? 'font/woff2' : 'text/html');
    res.end(fs.readFileSync(path.join(dir, file)));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ headless: true });
  const results = [], errors = [], unexpected = [];
  let page, organisms, reads, creations, saves, mode, allowCreate, delay, failingCreate;
  const initial = [
    { id: 'SYN-C', name: 'Confédération africaine', acronym: 'CAF', categoryId: 'CATEN002' },
    { id: 'SYN-I', name: 'Fédération internationale', acronym: 'FI', categoryId: 'CATEN003' },
    { id: 'SYN-C2', name: 'Union continentale', acronym: 'UC', categoryId: 'CATEN002' },
  ];
  async function visit(options = {}) {
    if (page) await page.close();
    organisms = structuredClone(initial); reads = 0; creations = []; saves = []; mode = options.mode || ''; allowCreate = options.canCreate !== false; delay = options.delay || 0; failingCreate = false;
    page = await browser.newPage({ viewport: options.mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 } });
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/api/**', async route => {
      const request = route.request(), url = new URL(request.url());
      if (url.pathname === '/api/federations/organismes') {
        if (request.method() === 'GET') { reads++; if (delay) await new Promise(resolve => setTimeout(resolve, delay)); return route.fulfill({ status: mode === 'read-error' ? 503 : 200, json: mode === 'read-error' ? { error: 'Indisponible' } : { organisms: mode === 'missing' ? organisms.filter(item => item.id !== 'SYN-C') : organisms, canCreate: allowCreate } }); }
        const input = request.postDataJSON(); creations.push(input);
        await new Promise(resolve => setTimeout(resolve, 150));
        if (failingCreate) return route.fulfill({ status: 503, json: { error: 'Création indisponible, saisies conservées.' } });
        if (mode === 'duplicate') return route.fulfill({ status: 409, json: { error: 'Un organisme portant ce sigle existe déjà.', existing: organisms[2] } });
        const organism = { id: 'CREATED-' + creations.length, name: input.name, acronym: input.acronym, categoryId: input.kind === 'continental' ? 'CATEN002' : 'CATEN003' }; organisms.push(organism);
        return route.fulfill({ status: 201, json: { ok: true, organism } });
      }
      if (url.pathname === '/api/federations/identification') { saves.push(request.postDataJSON()); return route.fulfill({ json: { ok: true } }); }
      unexpected.push(url.pathname); return route.abort();
    });
    await page.goto('http://127.0.0.1:' + server.address().port, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Modifier', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Modifier la fédération' })).toBeVisible();
  }
  const select = kind => page.getByRole('combobox', { name: 'Organisme ' + kind, exact: true });
  async function search(kind, text) { await select(kind).click(); await page.getByRole('combobox', { name: 'Rechercher un organisme ' + kind }).fill(text); }
  async function beginCreate(kind, text) { await search(kind, text); await page.getByRole('option', { name: 'Ajouter un organisme ' + kind, exact: true }).click(); await expect(page.getByRole('group', { name: 'Ajouter un organisme ' + kind }).getByLabel('Nom officiel')).toBeFocused(); }
  async function check(name, run) { await run(); results.push(name); console.log('PASS ' + name); }
  try {
    await check('Préremplissage, noms/sigles, recherche sans accents, sélection clavier, Échap et lecture unique', async () => {
      await visit(); await expect(select('continental')).toContainText('Confédération africaine — CAF'); await expect(select('international')).toContainText('Fédération internationale — FI');
      await search('continental', 'CONFEDERATION'); await expect(page.getByRole('option', { name: 'Confédération africaine — CAF' })).toBeVisible();
      await page.getByRole('combobox', { name: 'Rechercher un organisme continental' }).fill('uc');
      await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await expect(select('continental')).toContainText('Union continentale — UC');
      await select('continental').click(); await page.keyboard.press('Escape'); await expect(page.getByRole('dialog', { name: 'Modifier la fédération' })).toBeVisible(); await expect(select('continental')).toBeFocused(); assert.equal(reads, 1);
    });
    await check('Créations des deux catégories, sélection automatique, champs conservés, enregistrement distinct', async () => {
      await visit(); await page.getByLabel('Observations', { exact: true }).fill('Brouillon conservé');
      for (const kind of ['continental', 'international']) {
        await beginCreate(kind, 'Nouvel organisme ' + kind); const group = page.getByRole('group', { name: 'Ajouter un organisme ' + kind });
        await expect(group.getByLabel('Nom officiel')).toHaveValue('Nouvel organisme ' + kind); await group.getByLabel('Sigle (facultatif)').fill(kind === 'continental' ? 'NC' : 'NI');
        await group.getByRole('button', { name: 'Créer l’organisme', exact: true }).click();
        await expect(page.getByRole('button', { name: 'Enregistrer les modifications' })).toBeDisabled();
        await expect(select(kind)).toContainText('Nouvel organisme ' + kind); await expect(group).not.toBeVisible();
      }
      assert.equal(saves.length, 0); assert.equal(creations.length, 2);
      await expect(page.getByLabel('Observations', { exact: true })).toHaveValue('Brouillon conservé'); await expect(page.getByLabel('Date d’affiliation continentale', { exact: true })).toHaveValue('2022-03-04');
      await page.getByRole('button', { name: 'Enregistrer les modifications' }).click();
      await expect(page.getByRole('dialog', { name: 'Modifier la fédération' })).not.toBeVisible();
      assert.deepEqual(saves[0].row, { id_entite_continentale: 'CREATED-1', id_entite_internationale: 'CREATED-2', observations: 'Brouillon conservé' });
    });
    await check('Annulation après création : aucune sauvegarde ni suppression de la fédération', async () => {
      await visit(); await beginCreate('continental', 'Organisme à conserver'); await page.getByRole('button', { name: 'Créer l’organisme', exact: true }).click(); await expect(select('continental')).toContainText('Organisme à conserver');
      await page.getByRole('button', { name: 'Annuler', exact: true }).click(); assert.equal(saves.length, 0); assert.equal(organisms.length, 4);
    });
    await check('Échec création : brouillon préservé et soumission répétée bloquée', async () => {
      await visit(); failingCreate = true; await beginCreate('international', 'Organisme en attente');
      const button = page.getByRole('button', { name: 'Créer l’organisme', exact: true }); await button.click(); await expect(page.getByRole('button', { name: 'Création…', exact: true })).toBeDisabled();
      await expect(page.getByRole('alert')).toContainText('Création indisponible'); await expect(page.getByLabel('Nom officiel', { exact: true }).last()).toHaveValue('Organisme en attente'); assert.equal(creations.length, 1); assert.equal(saves.length, 0);
    });
    await check('Doublon concurrent : sélectionner l’organisme existant', async () => {
      await visit({ mode: 'duplicate' }); await beginCreate('continental', 'Nom distinct'); await page.getByRole('button', { name: 'Créer l’organisme', exact: true }).click();
      await page.getByRole('button', { name: 'Sélectionner Union continentale — UC' }).click(); await expect(select('continental')).toContainText('Union continentale — UC'); assert.equal(saves.length, 0);
    });
    await check('Référentiel indisponible : erreur distincte, aucune création proposée, référence conservée', async () => {
      await visit({ mode: 'read-error' }); await select('continental').click(); await expect(page.getByText('Référentiel des organismes indisponible.', { exact: false }).first()).toBeVisible(); await expect(page.getByRole('option', { name: /Ajouter/ })).toHaveCount(0);
      await page.keyboard.press('Escape'); await page.getByLabel('Observations', { exact: true }).fill('Autre changement'); await page.getByRole('button', { name: 'Enregistrer les modifications' }).click(); await expect(page.getByRole('dialog', { name: 'Modifier la fédération' })).not.toBeVisible(); assert.deepEqual(saves[0].row, { observations: 'Autre changement' });
    });
    await check('Référence introuvable : avertissement sans effacement silencieux', async () => {
      await visit({ mode: 'missing' }); await expect(page.getByText('Référence enregistrée introuvable.', { exact: false })).toBeVisible(); await page.getByLabel('Observations', { exact: true }).fill('Préserver'); await page.getByRole('button', { name: 'Enregistrer les modifications' }).click(); await expect(page.getByRole('dialog', { name: 'Modifier la fédération' })).not.toBeVisible(); assert.deepEqual(saves[0].row, { observations: 'Préserver' });
    });
    await check('Droits limités : sélection possible, création absente', async () => {
      await visit({ canCreate: false }); await search('international', 'Inconnu'); await expect(page.getByRole('option', { name: /Ajouter/ })).toHaveCount(0); await expect(page.getByText('La création est réservée aux super-administrateurs.')).toBeVisible();
    });
    await check('Chargement : libellé enregistré conservé pendant la lecture', async () => {
      await visit({ delay: 800 }); await expect(select('continental')).toContainText('Entité continentale synthétique'); await expect(page.getByText('Chargement des organismes…').first()).toBeVisible(); await expect(select('continental')).toContainText('Confédération africaine — CAF');
    });
    await check('Fermeture et réouverture pendant une lecture : réponse annulée sans effet sur la nouvelle session', async () => {
      await visit({ delay: 800 }); await page.getByRole('button', { name: 'Annuler', exact: true }).click(); await page.getByRole('button', { name: 'Modifier', exact: true }).click();
      await expect(select('continental')).toContainText('Confédération africaine — CAF'); await expect(page.getByRole('alert')).toHaveCount(0); assert.equal(saves.length, 0);
    });
    await check('Mobile : menu visible et interactif au-dessus du volet, sans débordement', async () => {
      await visit({ mobile: true }); await search('continental', 'uc'); const option = page.getByRole('option', { name: 'Union continentale — UC' }); await expect(option).toBeVisible(); const box = await option.boundingBox(); assert.ok(box.x >= 0 && box.x + box.width <= 391);
      await page.screenshot({ path: path.join(dir, 'organisms-mobile.png'), animations: 'disabled' });
      await option.click(); await expect(select('continental')).toContainText('Union continentale — UC');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    });
    assert.deepEqual(errors, []); assert.deepEqual(unexpected, []);
    fs.writeFileSync(path.join(dir, 'organisms-results.json'), JSON.stringify({ results, errors, unexpected }, null, 2));
  } finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
})().catch(error => { console.error(error); process.exitCode = 1; });
