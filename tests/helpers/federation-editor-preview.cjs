// Browser-only fixture: actual COC components, closed server data and no real writes.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),dir=path.join(root,'.cache/federation-editor');
exports.prepare=async({compact=false}={})=>{
 fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,'loader.cjs'),`const ts=require('typescript');module.exports=function(source){return ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText};`);
 fs.writeFileSync(path.join(dir,'data.ts'),`export const federation={id_federation:'SYN-A',id_entite:'SYN-ENTITY',id_categorie_entite:'CATEN001',id_sport:'SYN-SPORT',nom_federation:'Fédération synthétique de démonstration',sigle_federation:'SYN',nom_sport:'Sport de démonstration',logo_drive_id:'',logo_drive_url:'',statut:'Actif',statut_reconnaissance_ministere:'RECONNUE',date_reconnaissance_nationale:'2020-01-02',statut_affiliation_coc:'AFFILIEE',date_affiliation_coc:'2021-02-03',id_entite_continentale:'SYN-C',nom_entite_continentale:'Entité continentale synthétique',date_affiliation_continentale:'2022-03-04',id_entite_internationale:'SYN-I',nom_entite_internationale:'Entité internationale synthétique',date_affiliation_internationale:'2023-04-05',categorie_entite:'Fédération nationale',adresse_siege:'Adresse préservée',telephone:'Téléphone préservé',email:'demo@example.invalid',site_web:'https://example.invalid',observations:'Observations enregistrées'};
export const references={categories:[{id:'CATEN001',label:'Fédération nationale'},{id:'SYN-CAT',label:'Catégorie synthétique'}]};
export const data={editReferences:references,federations:[federation],typesStructure:[{id_type_structure:'SYN-TYPE',nom_structure:'Ligue'}],provinces:[],villes:[],ligues:[],categoriesClub:[],ententes:[],cercles:[],clubs:[],equipes:[],hierarchie:[]};`);
 fs.writeFileSync(path.join(dir,'mocks.tsx'),`import {federation,references} from './data';
export default function Link({children,...props}){return <a {...props}>{children}</a>}
export const Header=({title,subtitle})=><header className="border-b p-4"><h1>{title}</h1><p>{subtitle}</p></header>;
export const FederationLogoManager=()=> <div data-slot="avatar" className="flex size-20 shrink-0 items-center justify-center rounded-xl border bg-background" aria-label="Logo simulé sans Drive">SYN</div>;
export const EntityContactsSection=()=>null;
export const FederationHierarchySummary=()=>null;
export const FederationStructureTables=()=>null;
export async function loadFederationDetail(){return {federation,editReferences:references,contactsAvailable:true}}
export async function loadFederationStructure(){return {hierarchy:[],sections:[]}}
export async function canAccess(){return !new URLSearchParams(location.search).has('readonly')}
export function useRouter(){return {refresh(){window.__refreshes=(window.__refreshes||0)+1;if(window.__failRefresh)throw Error('Synthetic refresh failure')}}}
`);
 fs.writeFileSync(path.join(dir,'entry.tsx'),`import {useState} from 'react';import {createRoot} from 'react-dom/client';import {Toaster} from 'sonner';
import {FederationEditSheet} from '@/components/dashboard/federation-edit-sheet';
import {FederationCreateSheet} from '@/components/dashboard/federation-create-sheet';
import Parameters from '@/app/dashboard/federations/[id]/parametres/parametres-client';
import Detail from '@/app/dashboard/federations/[id]/page';
import {federation,data,references} from './data';
window.__initial=federation;
function Fixture(){const [fed,setFed]=useState(federation);window.__replace=(patch)=>setFed(current=>({...current,...patch}));const mode=new URLSearchParams(location.search).get('mode');
return <><Toaster/><main className="min-h-screen p-5"><p>Contexte de la fédération (fixture isolée)</p>{mode==='parameters'?<Parameters data={{...data,federations:[fed]}} federationId={fed.id_federation}/>:mode==='creation'?<FederationCreateSheet references={{categories:[{id:'CATEN001',label:'Fédération nationale'}],sports:[{id:'SYN-SPORT',label:'Sport synthétique'}],entities:[]}} onCreated={()=>{throw Error('Unexpected creation')}}/>:<FederationEditSheet references={references} federation={fed} onSaved={value=>{window.__saved=value}}/>}</main></>}
(async()=>{const mode=new URLSearchParams(location.search).get('mode');const element=mode==='detail'?<><Toaster/>{await Detail({params:Promise.resolve({id:federation.id_federation})})}</>:<Fixture/>;createRoot(document.getElementById('root')).render(element)})();
`);
 if(compact){const mock=path.join(dir,'mocks.tsx');let content=fs.readFileSync(mock,'utf8');content=content.replace('return {federation,editReferences:references,contactsAvailable:true}',"return {federation,editReferences:references,contactsAvailable:true,national:{...federation,nom_entite:federation.nom_federation},continental:{...federation,id_entite:'SYN-C',nom_entite:'Confédération synthétique',sigle_entite:'SYN-C'}}");content=content.replace('return {hierarchy:[],sections:[]}',"return {hierarchy:['Fédération','Ligues'],sections:[{key:'ligues',label:'Ligues',configured:true,items:Array.from({length:12},(_,i)=>({id:'L'+i,federalId:'F'+i,name:'Ligue synthétique '+i,alias:'LS'+i,secondary:'',phone:'',email:'',status:'ACTIF'}))}]} ");fs.writeFileSync(mock,content)}
 const webpack=require('next/dist/compiled/webpack/webpack').webpack;
 const alias={};for(const key of ['next/navigation','next/link','@/components/dashboard/header','@/components/dashboard/federation-logo-manager','@/components/dashboard/entity-contacts-section','@/components/dashboard/federation-structure-section','@/lib/federations/detail','@/lib/federations/structure','@/lib/auth'])alias[key+'$']=path.join(dir,'mocks.tsx');if(compact){delete alias['@/components/dashboard/federation-structure-section$'];delete alias['@/components/dashboard/entity-contacts-section$']}alias['@']=root;
 await new Promise((resolve,reject)=>{const compiler=webpack({mode:'development',devtool:false,entry:path.join(dir,'entry.tsx'),output:{path:dir,filename:'bundle.js'},resolve:{extensions:['.tsx','.ts','.js'],alias},module:{rules:[{test:/\.tsx?$/,exclude:/node_modules/,use:path.join(dir,'loader.cjs')}]}});compiler.run((error,stats)=>{compiler.close(()=>{});if(error||stats.hasErrors())reject(error||Error(stats.toString({all:false,errors:true}).slice(0,4000)));else resolve()})});
 const postcss=require('postcss'),tailwind=require('@tailwindcss/postcss');const style=await postcss([tailwind()]).process(fs.readFileSync(path.join(root,'app/globals.css'),'utf8'),{from:path.join(root,'app/globals.css')});fs.writeFileSync(path.join(dir,'style.css'),style.css);
 const fonts=['node_modules/next/dist/next-devtools/server/font/geist-latin.woff2','node_modules/next/dist/esm/next-devtools/server/font/geist-latin.woff2'];const font=fonts.map(f=>path.join(root,f)).find(f=>fs.existsSync(f));if(font)fs.copyFileSync(font,path.join(dir,'font.woff2'));
 fs.writeFileSync(path.join(dir,'index.html'),'<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><style>@font-face{font-family:PreviewGeist;src:url(/font.woff2)}:root{--font-geist-sans:PreviewGeist}body{font-family:PreviewGeist,system-ui,sans-serif}</style></head><body><div id="root"></div><script src="/bundle.js"></script></body></html>');
 return dir;
};
