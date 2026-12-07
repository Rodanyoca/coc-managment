const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const root = path.resolve(__dirname, '../..');
exports.harness = function () {
 const state = { user: { idUser: 'fixture', statut: 'ACTIF', passwordHash: 'known', sessionVersion: 1, doitChangerMotDePasse: false }, attempts: [], reads: 0, sessions: 0, passwords: [], recorded: [], logs: [], fail: false, after: [] };
 const modules = new Map();
 const stubs = {
  'next/server': { after: fn => state.after.push(fn), NextResponse: { json: (body, init) => new Response(JSON.stringify(body), init) } },
  '@/lib/auth': { createSession: async () => { if(state.sessionFail) throw Error("private session detail"); state.sessions++ } },
  '@/lib/auth/password': { hashPassword: async () => 'dummy', verifyPassword: async (password, hash) => { state.passwords.push(password); return hash === 'known' && password === ' synthetic password ' } },
  '@/lib/users/google-adapter': { createGoogleUsersSheetsAdapter: () => ({}) },
  '@/lib/users/data': { getAuthenticationSnapshot: async () => { state.reads++; if(state.fail) throw Error('private source detail'); return { user: state.user, attempts: state.attempts, authorizations: [] } } },
  '@/lib/audit/logger': { writeAudit: async () => {} },
  '@/lib/users/commands': { UserCommands: class { async replaceUser() {} } },
  '@/lib/users/repository': { UsersRepository: class { async appendAuthAttempt(row) { state.recorded.push(row) } } },
 };
 function load(spec, from = path.join(root,'index.ts')) {
  if(stubs[spec]) return stubs[spec];
  if(spec.startsWith('node:')) return require(spec);
  const base = spec.startsWith('@/') ? path.join(root,spec.slice(2)) : path.resolve(path.dirname(from),spec);
  const key = '@/'+path.relative(root,base).replaceAll('\\','/').replace(/\.ts$/, '');
  if(stubs[key]) return stubs[key];
  const file = base.endsWith('.ts') ? base : base+'.ts';
  if(modules.has(file)) return modules.get(file).exports;
  const module = {exports:{}}; modules.set(file,module);
  const js = ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  new Function('require','module','exports','process','console','setTimeout',js)(s=>load(s,file),module,module.exports,{env:{AUTH_TELEMETRY_HMAC_KEY:'synthetic-independent-key-12345678901234567890'}},{error:(...v)=>state.logs.push(v)},fn=>queueMicrotask(fn));
  return module.exports;
 }
 const handler = load('@/app/api/auth/login/route');
 const telemetry = load('@/lib/auth/telemetry-hash');
 return { state, pseudo: email => telemetry.pseudonymizeTelemetry(email,'synthetic-independent-key-12345678901234567890'), post: async body => { const response = await handler.POST(new Request('https://fixture.invalid/api/auth/login',{method:'POST',body:JSON.stringify(body)})); return {status:response.status, body:await response.json(), headers:response.headers}; } };
};
