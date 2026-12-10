import {createPrivateKey} from 'node:crypto';
import {existsSync,lstatSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
import path from 'node:path';
import {SignJWT} from 'jose';
import {token,digest} from './store.mjs';
import {metadata,storeMetadata} from './team-model.mjs';
import {can} from './project-roles.mjs';

// One GitHub App per Studio instance. The owner creates it with GitHub's manifest flow
// (one click, no copying of keys), then installs it on chosen repositories. Studio uses
// short-lived installation tokens restricted to a single repository for each operation.
// The app's private key stays in a 0600 file next to the database; it never enters
// SQLite, logs, URLs, browser responses or job payloads.

const fail=(status,message)=>Object.assign(new Error(message),{status});
const repoName=/^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/;
// Path segments such as '..' would let a crafted name address other API routes.
const validRepository=value=>typeof value==='string'&&repoName.test(value)&&value.split('/').every(s=>s!=='.'&&s!=='..');
// Return paths after GitHub must stay inside Studio (no other host, no protocol-relative URL).
export const safeReturn=value=>typeof value==='string'&&value.length<=500&&/^\/(?!\/)[\w\-./?=&%]*$/.test(value)?value:'/';
export function withNotice(returnTo,key,value){const url=new URL(safeReturn(returnTo),'http://studio.invalid');url.searchParams.set(key,value);return url.pathname+url.search;}
const projectRepository=meta=>/^https:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)$/.exec(meta?.repository??'')?.[1]??null;
export const githubAppPermissions=Object.freeze({contents:'write',pull_requests:'write',metadata:'read'});

export function githubAppManifest(origin){
 const host=new URL(origin).host;
 return {
  name:`SCHMAQQ Studio ${host}`.slice(0,34),
  url:origin,
  hook_attributes:{url:origin+'/api/github-app/webhook',active:false},
  redirect_url:origin+'/api/github-app/created',
  setup_url:origin+'/api/github-app/installed',
  setup_on_update:true,
  // Installable by every member's own GitHub account (like Vercel or Netlify). Repositories stay private;
  // Studio only accepts installations registered through Studio (see installationFor).
  public:true,
  default_permissions:{...githubAppPermissions},
  default_events:[]
 };
}

export function createGithubApp({db,origin,credentialsFile,api='https://api.github.com',web='https://github.com',request=fetch,now=Date.now}){
 const tokens=new Map();
 function credentials(){
  if(!existsSync(credentialsFile))return null;
  const info=lstatSync(credentialsFile);
  if(!info.isFile()||info.isSymbolicLink()||info.nlink!==1||info.size>32000)throw Error('GitHub-App-Zugang ist keine reguläre private Datei.');
  const value=JSON.parse(readFileSync(credentialsFile,'utf8'));
  if(!Number.isSafeInteger(value?.id)||typeof value.slug!=='string'||!/^[a-z0-9-]{1,100}$/.test(value.slug)||typeof value.pem!=='string'||!value.pem.includes('PRIVATE KEY'))throw Error('GitHub-App-Zugang unvollständig.');
  return value;
 }
 function saveCredentials(value){
  if(existsSync(credentialsFile))throw fail(409,'Für dieses Studio gibt es bereits eine GitHub-App.');
  const temporary=path.join(path.dirname(credentialsFile),token()+'.private.json');
  writeFileSync(temporary,JSON.stringify(value),{flag:'wx',mode:0o600});renameSync(temporary,credentialsFile);
 }
 async function call(method,route,{bearer,body}={}){
  let response;
  try{
   response=await request(api+route,{method,headers:{Accept:'application/vnd.github+json','User-Agent':'SCHMAQQ-Studio','X-GitHub-Api-Version':'2022-11-28',...(bearer?{Authorization:'Bearer '+bearer}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(15000)});
  }catch{throw fail(502,'GitHub ist gerade nicht erreichbar. Bitte später erneut versuchen.');}
  // Raw provider errors can echo request details; only the status leaves this function.
  if(!response.ok)throw Object.assign(fail(response.status===404?404:409,'GitHub hat die Anfrage abgelehnt.'),{githubStatus:response.status});
  return response.status===204?null:response.json();
 }
 async function appJwt(){
  const c=credentials();if(!c)throw fail(409,'Die GitHub-App ist noch nicht eingerichtet.');
  const seconds=Math.floor(now()/1000);
  return new SignJWT({}).setProtectedHeader({alg:'RS256'}).setIssuedAt(seconds-60).setExpirationTime(seconds+540).setIssuer(String(c.id)).sign(createPrivateKey(c.pem));
 }
 function installations(){return metadata(db,'github-app:v1:installations',{});}
 async function addInstallation(id,member){
  if(!Number.isSafeInteger(id)||id<=0)throw fail(400,'Installation ungültig.');
  // Only installations of this very app are accepted; GitHub answers 404 for any other id.
  const installation=await call('GET',`/app/installations/${id}`,{bearer:await appJwt()});
  const login=installation?.account?.login;
  if(installation?.id!==id||typeof login!=='string'||!/^[-a-zA-Z0-9]{1,100}$/.test(login))throw fail(409,'GitHub hat die Installation nicht bestätigt.');
  // Never overwritten: an existing entry stays with whoever registered it (09.12.2026, Stufe 2).
  const existing=installations()[String(id)];
  if(existing){if(existing.addedBy!==member)throw fail(409,'Diese GitHub-Installation ist in Studio bereits eingetragen.');return {id,account:existing.account};}
  storeMetadata(db,'github-app:v1:installations',{...installations(),[id]:{account:login,addedBy:member,added:now()}});
  return {id,account:login};
 }
 async function installationFor(repository){
  if(!validRepository(repository))throw fail(400,'Repository ungültig.');
  let installation;
  try{installation=await call('GET',`/repos/${repository}/installation`,{bearer:await appJwt()});}
  catch(e){if(e.githubStatus===404)throw fail(409,'Studio hat noch keinen Zugriff auf dieses Repository. In GitHub bei der Studio-App das Repository hinzufügen.');throw e;}
  // The app can be installed by any GitHub account. Studio only works with installations the Studio owner
  // registered through Studio, or with the account that owns the app (installations from before this rule).
  const owner=credentials()?.owner,login=installation?.account?.login;
  const known=Object.hasOwn(installations(),String(installation?.id))||(typeof owner==='string'&&typeof login==='string'&&owner.toLowerCase()===login.toLowerCase());
  if(!Number.isSafeInteger(installation?.id)||!known)throw fail(409,'Dieses Repository wurde nicht über Studio freigegeben. Wähle im Projekt „Zugriff auf GitHub geben“ und gib es dort frei.');
  return installation;
 }
 /** Who gave Studio access to this installation: the member who registered it through Studio, or, for an
  * installation on the app owner's own account from before registration existed, the Studio owner.
  * Only the Studio owner registers installations (10.12.2026); entries by anyone else no longer count. */
 const ownerIds=()=>db.prepare("SELECT id FROM members WHERE role='owner'").all().map(m=>m.id);
 function registrarsOf(installation){
  const entry=installations()[String(installation.id)];
  if(entry)return typeof entry.addedBy==='string'&&ownerIds().includes(entry.addedBy)?[entry.addedBy]:[];
  return ownerIds();
 }
 /**
  * Repository access belongs to a project (09.12.2026, Sicherheitsprüfung Stufe 2). Studio hands out a token
  * for a repository only when
  *  - it is exactly the repository set in this project, and
  *  - the person who set it is (still) admin of this project, and
  *  - the installation was registered by the Studio owner (only the owner registers installations), and
  *  - that person registered it, or is the Studio owner (who holds the app's key anyway). In effect: only
  *    repositories the owner entered in a project they lead get a token.
  * Setting someone else's repository in an own project, or adding the person who registered it as admin
  * of an own project, gives no access.
  */
 function authorize(installation,repository,project){
  if(typeof project!=='string'||!/^[\w-]{1,100}$/.test(project))throw fail(403,'Repository-Zugang gibt es nur für ein Projekt.');
  const meta=metadata(db,'room:v1:project:'+project),set=projectRepository(meta);
  if(!set||set.toLowerCase()!==repository.toLowerCase())throw fail(403,'Dieses Repository ist nicht das Repository dieses Projekts.');
  const setterId=meta.repositoryBy??meta.updatedBy??meta.createdBy;
  const setter=typeof setterId==='string'?db.prepare('SELECT id,role FROM members WHERE id=?').get(setterId):null;
  if(!setter||!can(db,setter,project,'admin'))throw fail(409,'Die Person, die das Repository im Projekt eingetragen hat, leitet das Projekt nicht mehr. Die Projektleitung trägt es bitte neu ein.');
  if(!registrarsOf(installation).length)throw fail(409,'Diese GitHub-Freigabe hat nicht der Inhaber von Studio eingetragen. Die GitHub-Verbindung richtet der Inhaber von Studio ein.');
  if(setter.role!=='owner'&&!registrarsOf(installation).includes(setter.id))throw fail(409,'Studio darf dieses Repository für das Projekt nicht nutzen: Eingetragen hat es jemand, der Studio auf GitHub keinen Zugriff darauf gegeben hat. Wer das Repository auf GitHub freigegeben hat, trägt es als Projektleitung selbst ein.');
 }
 /**
  * Short-lived token for exactly one repository, for one project (see authorize). Cached until five minutes
  * before expiry; the project rule is checked on every call, also for a cached token. */
 async function repositoryToken(repository,{project}={}){
  if(!validRepository(repository))throw fail(400,'Repository ungültig.');
  const cached=tokens.get(repository.toLowerCase());
  if(cached&&cached.expires-300000>now()){authorize(cached.installation,repository,project);return cached.token;}
  const installation=await installationFor(repository);
  authorize(installation,repository,project);
  const created=await call('POST',`/app/installations/${installation.id}/access_tokens`,{bearer:await appJwt(),body:{repositories:[repository.split('/')[1]],permissions:{...githubAppPermissions}}});
  const expires=Date.parse(created?.expires_at??'');
  if(typeof created?.token!=='string'||!created.token||created.token.length>4096||!Number.isFinite(expires))throw fail(502,'GitHub hat keinen gültigen Zugang ausgestellt.');
  tokens.set(repository.toLowerCase(),{token:created.token,expires,installation:{id:installation.id}});
  return created.token;
 }
 /** Repositories a person can connect: those of installations they registered (the Studio owner: all). */
 async function repositories(member){
  const result=[];
  // Members see only the repositories of projects they can view, without asking GitHub.
  if(member?.role!=='owner'){
   const seen=new Set();
   for(const row of db.prepare("SELECT key,value FROM workspace_meta WHERE key LIKE 'room:v1:project:%'").all()){
    const project=row.key.slice('room:v1:project:'.length);let meta;try{meta=JSON.parse(row.value);}catch{continue;}
    const repository=projectRepository(meta);
    if(repository&&!seen.has(repository.toLowerCase())&&can(db,member,project,'view')){seen.add(repository.toLowerCase());result.push({repository,private:true,base:typeof meta.base==='string'?meta.base:'main'});}
   }
   return result.sort((a,b)=>a.repository.localeCompare(b.repository));
  }
  for(const id of Object.keys(installations())){
   const created=await call('POST',`/app/installations/${id}/access_tokens`,{bearer:await appJwt(),body:{permissions:{metadata:'read'}}});
   for(let page=1;page<=10;page++){
    const list=await call('GET',`/installation/repositories?per_page=100&page=${page}`,{bearer:created.token});
    for(const r of list?.repositories??[])if(validRepository(r?.full_name))result.push({repository:r.full_name,private:r.private===true,base:typeof r.default_branch==='string'?r.default_branch:'main'});
    if((list?.repositories?.length??0)<100)break;
   }
  }
  return result.sort((a,b)=>a.repository.localeCompare(b.repository));
 }
 /** Whether the target branch requires changes to go through pull requests (or is at least protected). */
 async function branchProtected(repository,branch,project){
  if(!/^[\w./-]{1,100}$/.test(branch)||branch.includes('..'))throw fail(400,'Zielbranch ungültig.');
  const info=await call('GET',`/repos/${repository}/branches/${encodeURIComponent(branch)}`,{bearer:await repositoryToken(repository,{project})});
  return info?.protected===true;
 }
 function status(member){
  const c=credentials(),list=installations();
  return {
   configured:!!c,
   canCreate:!c&&member.role==='owner',
   // Installation ids and account names only for the owner, who alone adds installations.
   canInstall:!!c&&member.role==='owner',
   manageUrl:c&&member.role==='owner'?`${web}/apps/${c.slug}`:null,
   installations:member.role==='owner'?Object.entries(list).map(([id,v])=>({id:Number(id),account:v.account})):[]
  };
 }
 // Browser redirects from github.com are cross-site, so the Strict session cookie is absent there.
 // Each attempt is bound to the member, a Lax browser cookie and a single-use state instead.
 function attempt(member,purpose,returnTo){
  const state=token(),browser=token();
  const open=Object.fromEntries(Object.entries(metadata(db,'github-app:v1:attempts',{})).filter(([,v])=>v.expires>=now()&&v.member!==member.id));
  if(Object.keys(open).length>=50)throw fail(429,'Zu viele offene Vorgänge. Bitte später erneut versuchen.');
  storeMetadata(db,'github-app:v1:attempts',{...open,[digest(state)]:{member:member.id,browser:digest(browser),purpose,returnTo:safeReturn(returnTo),expires:now()+600000}});
  return {state,browser};
 }
 function claim(state,browser,purpose){
  if(typeof state!=='string'||state.length>100||typeof browser!=='string'||browser.length>100)throw fail(400,'state');
  const all=metadata(db,'github-app:v1:attempts',{}),key=digest(state),found=all[key];
  if(!found)throw fail(400,'state');
  delete all[key];storeMetadata(db,'github-app:v1:attempts',all);
  if(found.expires<now()||found.browser!==digest(browser)||found.purpose!==purpose)throw fail(400,'state');
  const member=db.prepare('SELECT * FROM members WHERE id=?').get(found.member);if(!member)throw fail(400,'member');
  return {member,returnTo:safeReturn(found.returnTo)};
 }
 function startCreation(member,returnTo){
  if(member.role!=='owner')throw fail(403,'Nur der Inhaber kann die GitHub-App für Studio anlegen.');
  if(credentials())throw fail(409,'Für dieses Studio gibt es bereits eine GitHub-App.');
  const {state,browser}=attempt(member,'create',returnTo);
  return {browser,action:`${web}/settings/apps/new?state=${encodeURIComponent(state)}`,manifest:JSON.stringify(githubAppManifest(origin))};
 }
 function startInstallation(member,returnTo){
  if(member.role!=='owner')throw fail(403,'Die GitHub-Verbindung richtet der Inhaber von Studio ein.');
  const c=credentials();if(!c)throw fail(409,'Die GitHub-App ist noch nicht eingerichtet.');
  const {state,browser}=attempt(member,'install',returnTo);
  return {browser,url:`${web}/apps/${c.slug}/installations/new?state=${encodeURIComponent(state)}`};
 }
 async function finishCreation(state,browser,code){
  const {member,returnTo}=claim(state,browser,'create');
  if(member.role!=='owner')throw Object.assign(fail(403,'owner'),{returnTo});
  try{
  if(typeof code!=='string'||!/^[\w-]{1,200}$/.test(code))throw fail(400,'code');
  const app=await call('POST',`/app-manifests/${code}/conversions`);
  if(!Number.isSafeInteger(app?.id)||typeof app.slug!=='string'||!/^[a-z0-9-]{1,100}$/.test(app.slug)||typeof app.pem!=='string'||!app.pem.includes('PRIVATE KEY'))throw fail(502,'GitHub hat keine vollständige App zurückgegeben.');
  saveCredentials({id:app.id,slug:app.slug,pem:app.pem,clientId:app.client_id??null,clientSecret:app.client_secret??null,webhookSecret:app.webhook_secret??null,owner:app.owner?.login??null,created:now()});
  return {slug:app.slug,returnTo};
  }catch(e){throw Object.assign(e,{returnTo});}
 }
 async function finishInstallation(state,browser,installation){
  const {member,returnTo}=claim(state,browser,'install');
  if(member.role!=='owner')throw Object.assign(fail(403,'owner'),{returnTo});
  try{return {...await addInstallation(installation,member.id),returnTo};}catch(e){throw Object.assign(e,{returnTo});}
 }

 /** What a project's setup screen needs: does Studio reach the repository, and is its target branch protected? */
 async function projectAccess(project){
  if(!/^[\w-]{1,100}$/.test(project??''))throw fail(400,'Projekt ungültig.');
  const meta=metadata(db,'room:v1:project:'+project),repository=/^https:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)$/.exec(meta?.repository??'')?.[1]??null,base=meta?.base??'main';
  if(!repository||!credentials())return {repository,base,configured:!!credentials(),access:false,protected:null};
  try{await repositoryToken(repository,{project});}catch(e){if(e.status===409||e.status===403)return {repository,base,configured:true,access:false,protected:null,reason:e.message};throw e;}
  let isProtected=null;try{isProtected=await branchProtected(repository,base,project);}catch{/* unknown stays null */}
  return {repository,base,configured:true,access:true,protected:isProtected};
 }
 /**
  * "Neu anfangen" with a brand-new, completely empty repository: write a first README so the shared branch exists.
  * Only the project admin, only for the project's own repository, and only while the repository has no branch at all.
  */
 async function startEmptyRepository(member,project){
  if(!/^[\w-]{1,100}$/.test(project??''))throw fail(400,'Projekt ungültig.');
  if(!can(db,member,project,'admin'))throw fail(403,'Das macht der Projekt-Admin.');
  const meta=metadata(db,'room:v1:project:'+project),repository=/^https:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)$/.exec(meta?.repository??'')?.[1];
  if(!repository)throw fail(409,'Zuerst den Code des Projekts angeben.');
  const bearer=await repositoryToken(repository,{project});
  let branches=[];
  try{branches=await call('GET',`/repos/${repository}/branches?per_page=1`,{bearer});}catch(e){if(e.githubStatus!==409)throw e;} // 409: "repository is empty"
  if(Array.isArray(branches)&&branches.length)return {started:false};
  const title=db.prepare('SELECT title FROM projects WHERE id=?').get(project)?.title??'Projekt';
  await call('PUT',`/repos/${repository}/contents/README.md`,{bearer,body:{message:'Projekt angelegt mit SCHMAQQ Studio',content:Buffer.from('# '+title+'\n').toString('base64')}});
  return {started:true};
 }
 return {status,projectAccess,startCreation,startInstallation,finishCreation,finishInstallation,repositories,repositoryToken,branchProtected,startEmptyRepository,configured:()=>!!credentials()};
}

export function createGithubAppRoutes({app,db,user,sessionCookie,secure,readJSON}){
 const name=sessionCookie+'_github_app';
 const binding=(value,age)=>`${name}=${value}; Path=/api/github-app; HttpOnly; SameSite=Lax; Max-Age=${age}${secure?'; Secure':''}`;
 const cookie=req=>req.headers.cookie?.split(';').map(v=>v.trim()).find(v=>v.startsWith(name+'='))?.slice(name.length+1);
 const back=(res,destination)=>{res.setHeader('Set-Cookie',binding('',0));res.writeHead(303,{Location:destination});res.end();};
 const returnOf=async req=>{const body=await readJSON(req,4000);return typeof body?.returnTo==='string'?body.returnTo:'/';};
 return async({route,method,req,res,url,send})=>{
  if(!route.startsWith('/api/github-app'))return false;
  if(route==='/api/github-app'&&method==='GET'){send(app?app.status(user(req)):{configured:false,canCreate:false,installations:[]});return true;}
  if(!app)throw fail(409,'GitHub-App ist in dieser Umgebung nicht verfügbar.');
  if(route==='/api/github-app/create'&&method==='POST'){const member=user(req);const {browser,...form}=app.startCreation(member,await returnOf(req));res.setHeader('Set-Cookie',binding(browser,600));send(form);return true;}
  if(route==='/api/github-app/install'&&method==='POST'){const member=user(req);const {browser,url:target}=app.startInstallation(member,await returnOf(req));res.setHeader('Set-Cookie',binding(browser,600));send({url:target});return true;}
  if(route==='/api/github-app/repositories'&&method==='GET'){send({repositories:await app.repositories(user(req))});return true;}
  if(route==='/api/github-app/access'&&method==='GET'){const member=user(req),project=url.searchParams.get('project');if(!/^[\w-]{1,100}$/.test(project??''))throw fail(400,'Projekt ungültig.');if(db&&!can(db,member,project,'view'))throw fail(403,'Du bist in diesem Projekt nicht dabei.');send(await app.projectAccess(project));return true;}
  if(route==='/api/github-app/start'&&method==='POST'){const member=user(req),body=await readJSON(req,2000);send(await app.startEmptyRepository(member,body?.project));return true;}
  if(route==='/api/github-app/created'&&method==='GET'){
   let destination;
   try{const done=await app.finishCreation(url.searchParams.get('state'),cookie(req),url.searchParams.get('code'));destination=withNotice(done.returnTo,'github_app','created');}
   catch(e){/* Codes and provider details never enter URLs or logs. */destination=withNotice(e.returnTo??'/','github_app_error','create');}
   back(res,destination);return true;
  }
  if(route==='/api/github-app/installed'&&method==='GET'){
   let destination;
   try{const done=await app.finishInstallation(url.searchParams.get('state'),cookie(req),Number(url.searchParams.get('installation_id')));destination=withNotice(done.returnTo,'github_app','installed');}
   catch(e){destination=withNotice(e.returnTo??'/','github_app_error','install');}
   back(res,destination);return true;
  }
  return false;
 };
}
