import assert from "node:assert/strict"
import test from "node:test"
import { createRequire } from "node:module"
import { LOGIN_MESSAGES, validateLogin, loginResponseMessage } from "../../lib/auth/login-form.ts"
const { harness } = createRequire(import.meta.url)("../helpers/coc-login.cjs")
const email = "synthetic@example.invalid", password = " synthetic password "
test("validation explicite et espaces significatifs", () => {
 assert.deepEqual(validateLogin("", ""),{email:"Saisissez votre adresse e-mail.",password:"Saisissez votre mot de passe."})
 assert.equal(validateLogin("invalid",password).email,"Saisissez une adresse e-mail valide.")
 assert.deepEqual(validateLogin(email," "),{email:"",password:""})
 assert.equal(loginResponseMessage(429,null),LOGIN_MESSAGES.limited)
 assert.match(loginResponseMessage(429,"60"),/à partir de/)
 assert.equal(loginResponseMessage(503,null),LOGIN_MESSAGES.service)
})
test("validation serveur sans lecture distante", async () => {
 const h=harness(); for(const body of [null,{}, {email:"bad",password}]) assert.equal((await h.post(body)).status,400)
 assert.equal(h.state.reads,0)
})
test("adresse inconnue et mauvais mot de passe : réponses publiques identiques", async () => {
 const wrong=harness(), unknown=harness(); unknown.state.user=null
 const a=await wrong.post({email,password:"wrong"}), b=await unknown.post({email,password:"wrong"})
 assert.equal(a.status,401); assert.equal(b.status,401); assert.deepEqual(a.body,b.body)
 assert.deepEqual(a.body,{error:LOGIN_MESSAGES.credentials}); assert.equal(a.headers.get("set-cookie"),null)
 assert.equal(wrong.state.passwords.length,1); assert.equal(unknown.state.passwords.length,1)
})
test("panne de lecture : 503 sans fuite, jamais identifiants refusés", async () => {
 const h=harness(); h.state.fail=true; const r=await h.post({email,password})
 assert.equal(r.status,503); assert.deepEqual(r.body,{error:LOGIN_MESSAGES.service}); assert.equal(h.state.sessions,0)
 assert.doesNotMatch(JSON.stringify(h.state.logs),/private source detail/)
})
test("limitation existante : 429 et délai fourni par le blocage", async () => {
 const h=harness(); h.state.attempts=Array.from({length:10},(_,i)=>({identifiantHash:h.pseudo(email),dateTentative:new Date(Date.now()-10000+i).toISOString(),resultat:"ECHEC"}))
 const r=await h.post({email,password}); assert.equal(r.status,429); assert.ok(Number(r.headers.get("retry-after"))>0); assert.equal(h.state.sessions,0)
})
test("succès et première connexion conservent les destinations COC", async () => {
 for(const activation of [false,true]) { const h=harness(); h.state.user.doitChangerMotDePasse=activation; h.state.user.dateExpirationAccesTemporaire=new Date(Date.now()+60000).toISOString()
 const r=await h.post({email,password}); assert.equal(r.status,200); assert.equal(r.body.redirectTo,activation?"/activation":"/mon-compte"); assert.equal(h.state.passwords[0],password); assert.equal(h.state.sessions,1); assert.equal(h.state.reads,1) }
})
test("comptes inactifs et accès temporaires expirés refusés génériquement", async () => {
 for(const expired of [false,true]) { const h=harness(); if(expired){h.state.user.doitChangerMotDePasse=true;h.state.user.dateExpirationAccesTemporaire="2020-01-01"}else h.state.user.statut="INACTIF"
 const r=await h.post({email,password}); assert.equal(r.status,401); assert.deepEqual(r.body,{error:LOGIN_MESSAGES.credentials}); assert.equal(h.state.sessions,0) }
})

test("échec de session : indisponibilité sans succès ni détail brut", async () => {
 const h=harness(); h.state.sessionFail=true; const r=await h.post({email,password})
 assert.equal(r.status,503); assert.equal(h.state.sessions,0); assert.deepEqual(r.body,{error:LOGIN_MESSAGES.service}); assert.doesNotMatch(JSON.stringify(h.state.logs),/private session detail/)
})
