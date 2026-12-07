const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'../..');
exports.harness=()=>{
 const state={allowed:true,failRead:false,failWrite:false,reads:0,writes:[],invalidated:[],federations:[{id_federation:'SYN-A',id_entite:'SYN-ENTITY',id_sport:'SPORT',statut:'HISTORIQUE',statut_affiliation_coc:'ANCIENNE_VALEUR'}],entities:[{id_entite:'SYN-ENTITY',nom_officiel:'Nom initial',sigle:'SIG',id_categorie_entite:'OLD',adresse_siege:'Adresse initiale',telephone:'123',email:'old@example.invalid',site_web:'example.invalid',observations:'Observation entité'},{id_entite:'SYN-C'},{id_entite:'SYN-I'}],categories:[{id_categorie_entite:'NEW',nom_categorie_entite:'Nouvelle catégorie'}],batches:[]};
 const stubs={
  'next/server':{NextResponse:{json:(body,init)=>new Response(JSON.stringify(body),init)}},
  'next/cache':{revalidatePath:p=>{if(state.failRefresh)throw Error('Synthetic invalidation failure');state.invalidated.push(p)}},
  '@/lib/auth':{canAccess:async(block,action)=>state.allowed&&block==='AUT-SPT'&&action==='WRITE'},
  '@/lib/federations/config':{getReferentialSpreadsheetId:()=> 'SYN-REF',getTerritorialSpreadsheetId:()=> 'SYN-TERRITORY'},
  '@/lib/google/sheets':{getSheetsRows:async()=>({FEDERATIONS:state.federations,ENTITES:state.entities,CATEGORIES_ENTITES:state.categories,SPORTS:[{id_sport:'SPORT',nom_sport:'Sport initial'}]}),getSheetRows:async({sheetName})=>{state.reads++;if(state.failRead)throw Error('private source failure');return sheetName==='FEDERATIONS'?state.federations:sheetName==='CATEGORIES_ENTITES'?state.categories:state.entities},updateSheetRecords:async input=>{if(state.failWrite)throw Error('private write failure');state.batches.push(input);for(const record of input.records){state.writes.push({...record,spreadsheetId:input.spreadsheetId});const rows=record.sheetName==='FEDERATIONS'?state.federations:state.entities;const current=rows.find(row=>row[record.idColumn]===record.idValue);for(const update of record.updates)current[update.column]=update.value}}},
 };
 const modules=new Map();function load(spec,from=path.join(root,'index.ts')){
  if(spec.startsWith('.'))spec='@/'+path.relative(root,path.resolve(path.dirname(from),spec)).replaceAll('\\','/');
  if(stubs[spec])return stubs[spec];if(!spec.startsWith('@/')&&!spec.startsWith('.'))return require(spec);
  const base=spec.startsWith('@/')?path.join(root,spec.slice(2)):path.resolve(path.dirname(from),spec);const file=base.endsWith('.ts')?base:base+'.ts';
  if(modules.has(file))return modules.get(file).exports;const m={exports:{}};modules.set(file,m);
  const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  new Function('require','module','exports',js)(s=>load(s,file),m,m.exports);return m.exports;
 }
 const handler=load('@/app/api/federations/[resource]/route');return{state,readDetail:()=>load('@/lib/federations/detail').loadFederationDetail('SYN-A'),async put(body,raw){const r=await handler.PUT(new Request('https://fixture.invalid/api/federations/identification',{method:'PUT',body:raw??JSON.stringify(body)}),{params:Promise.resolve({resource:'identification'})});return{status:r.status,body:await r.json()}}};
};
