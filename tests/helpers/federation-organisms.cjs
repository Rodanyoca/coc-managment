const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const root = path.resolve(__dirname, '../..');
exports.harness = () => {
  const state = { allowed: true, session: { estSuperAdmin: true, typeUser: 'ADMIN', doitChangerMotDePasse: false }, failRead: false, failWrite: false, failConfirm: false, reads: 0, writes: [], entities: [{ id_entite: 'RDCENT001', nom_officiel: 'Confédération africaine', sigle: 'CAF', id_categorie_entite: 'CATEN002' }], categories: [{ id_categorie_entite: 'CATEN002' }, { id_categorie_entite: 'CATEN003' }] };
  const stubs = {
    'server-only': {},
    'next/server': { NextResponse: { json: (body, init) => new Response(JSON.stringify(body), init) } },
    '@/lib/auth': { canAccess: async () => state.allowed, getSession: async () => state.session },
    '@/lib/federations/config': { getReferentialSpreadsheetId: () => 'SYNTHETIC' },
    '@/lib/google/sheets': {
      getSheetsTables: async () => { state.reads++; if (state.failRead) throw Error('private source'); return { ENTITES: { headers: state.badSchema ? ['id_entite'] : ['id_entite', 'id_categorie_entite', 'nom_officiel', 'sigle', 'statut'], rows: state.entities }, CATEGORIES_ENTITES: { rows: state.categories } }; },
      getSheetsRows: async () => { state.reads++; if (state.failRead || state.failConfirm && state.writes.length) throw Error('private source'); return { ENTITES: state.entities, CATEGORIES_ENTITES: state.categories }; },
      appendSheetRow: async params => { if (state.failWrite) throw Error('private write'); state.writes.push(params); state.entities.push(params.row); },
    },
  };
  const cache = new Map();
  function load(spec, from = path.join(root, 'index.ts')) {
    if (spec.startsWith('.')) spec = '@/' + path.relative(root, path.resolve(path.dirname(from), spec)).replaceAll('\\', '/');
    if (stubs[spec]) return stubs[spec];
    if (!spec.startsWith('@/')) return require(spec);
    const file = path.join(root, spec.slice(2)) + (spec.endsWith('.ts') ? '' : '.ts');
    if (cache.has(file)) return cache.get(file).exports;
    const m = { exports: {} }; cache.set(file, m);
    const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    new Function('require', 'module', 'exports', js)(s => load(s, file), m, m.exports); return m.exports;
  }
  const api = load('@/app/api/federations/organismes/route');
  return { state, async call(method, body) { const response = await api[method](new Request('https://fixture.invalid/api/federations/organismes', { method, ...(method === 'POST' ? { body: JSON.stringify(body) } : {}) })); return { status: response.status, body: await response.json() }; } };
};
