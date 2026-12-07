const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
exports.harness=()=>{
 const state={writes:[],fail:false,tables:{FEDERATIONS:[['id_federation','statut','observations'],['OTHER','ACTIF',''],[],['SYN-A','INACTIF','Avant']],ENTITES:[['id_entite','email','observations'],['SYN-ENTITY','old@example.invalid','Avant']]}};
 const values={batchGet:async({ranges})=>({data:{valueRanges:ranges.map(range=>{const name=range.match(/^'([^']+)'!/)[1];return{values:range.endsWith('!1:1')?[state.tables[name][0]]:state.tables[name].slice(1)}})}}),batchUpdate:async request=>{if(state.fail)throw Error('Synthetic network failure');state.writes.push(request);return{data:{}}}};
 const stubs={'server-only':{},googleapis:{google:{auth:{JWT:class{}},sheets:()=>({spreadsheets:{values}})}},'./request':{runGoogleRequest:async task=>task()}};
 const file=path.resolve(__dirname,'../../lib/google/sheets.ts');const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const m={exports:{}};new Function('require','module','exports','process',js)(spec=>{if(stubs[spec])return stubs[spec];throw Error('Unexpected dependency: '+spec)},m,m.exports,{env:{GOOGLE_SERVICE_ACCOUNT_EMAIL:'fixture.invalid',GOOGLE_PRIVATE_KEY:'synthetic'}});
 return {state,update:m.exports.updateSheetRecords};
};
