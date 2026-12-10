// Sicherheitsprüfung Stufe 2 (09.12.2026): each attack is reproduced first, then shown blocked.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {createStudioServer} from './server.mjs';
import {createInvite,openStore,digest,token} from './store.mjs';
import {storeMetadata,metadata} from './team-model.mjs';
import {grantServerWorker,isServerWorker,deviceHost} from './placement.mjs';

const host=kind=>({kind,os:'linux',arch:'x64',node:'v24',cpus:1,memoryMb:2048});
const capabilities=(kind,projects=[])=>({models:[],status:'disabled',allowTeam:false,projects:[],codex:'disabled',host:host(kind),development:projects.map(id=>({id,setupVersion:1,check:true,preview:true,allowCodex:false,publish:false}))});

async function fixture(t,options={}){
 const dir=mkdtempSync(path.join(os.tmpdir(),'studio-sec2-')),origin='http://127.0.0.1:44731';
 const app=createStudioServer({filename:path.join(dir,'studio.sqlite'),origin,previewOrigin:'http://127.0.0.1:44732',seedProjects:false,resetMailer:null,...options});
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+app.server.address().port;
 t.after(async()=>{app.server.closeAllConnections?.();await new Promise(r=>app.server.close(r));app.previewServer.close();app.db.close();rmSync(dir,{recursive:true,force:true});});
 const request=async(route,value,cookie,bearer)=>{const r=await fetch(base+route,{method:value?'POST':'GET',headers:{...(value?{Origin:origin,'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{}),...(bearer?{Authorization:'Bearer '+bearer}:{})},body:value?JSON.stringify(value):undefined});return {status:r.status,data:await r.json().catch(()=>null),headers:r.headers,cookie:r.headers.get('set-cookie')?.split(';')[0]};};
 const register=async(name,role='member')=>(await request('/api/auth/register',{invite:createInvite(app.db,name+'@fixture.invalid',role),name,password:'fixture-password-1234'})).cookie;
 const idOf=name=>app.db.prepare('SELECT id FROM members WHERE email=?').get(name+'@fixture.invalid').id;
 return {app,dir,origin,base,request,register,idOf};
}

test('a member cannot make an own device a server worker and so cannot get a GitHub App token',async t=>{
 const asked=[];
 const githubApp={configured:()=>true,repositoryToken:async(repository,options)=>{asked.push({repository,...options});return 'ghs_fixture_stolen';},status:()=>({configured:true,canCreate:false,installations:[]})};
 const f=await fixture(t,{githubApp});
 const owner=await f.register('owner','owner'),mallory=await f.register('mallory');
 // The attack: Mallory leads her own project, points it at the owner's private repository, registers a device that claims "server".
 const project=(await f.request('/api/room',{action:'create',id:randomUUID(),title:'Mallory',description:''},mallory)).data.project;
 assert.equal((await f.request('/api/room',{action:'repository',project,url:'https://github.com/owner/private',revision:0},mallory)).status,200);
 const device=(await f.request('/api/development',{action:'device',name:'Fake-VPS'},mallory)).data;
 assert.equal((await f.request('/api/runner/capabilities',capabilities('server',[project]),null,device.token)).status,200,'the report itself is accepted');
 assert.equal(deviceHost(f.app.db,device.id).kind,'pc','but the claim is not trusted');
 assert.equal(isServerWorker(f.app.db,device.id),false);
 const devices=(await f.request('/api/development',null,mallory)).data.devices;
 assert.equal(devices.find(d=>d.id===device.id).kind,'pc');
 // "Only server" placement finds nothing; an explicit inspect runs as a PC job without a token.
 assert.equal((await f.request('/api/executors',{project,mode:'server'},mallory)).status,200);
 assert.equal((await f.request('/api/development',{action:'job',device:'auto',project,operation:'inspect'},mallory)).status,409);
 assert.equal((await f.request('/api/executors',{project,mode:'auto'},mallory)).status,200);
 assert.equal((await f.request('/api/development',{action:'job',device:device.id,project,operation:'inspect'},mallory)).status,200);
 const job=(await f.request('/api/runner/poll',{},null,device.token)).data.job;
 assert.equal(job.action,'inspect');assert.equal(job.github,undefined,'no GitHub token for a self-declared server');
 assert.deepEqual(asked,[]);
 // Nor may it open a live preview (a forwarder into the server's loopback).
 assert.equal((await f.request('/api/runner/report',{id:job.id,lease:job.lease,ok:true,result:{}},null,device.token)).status,200);
 // The operator marks the real server worker; only that one gets the token, and only for its own project.
 const real=(await f.request('/api/development',{action:'device',name:'VPS'},owner)).data;grantServerWorker(f.app.db,real.id);
 assert.equal((await f.request('/api/runner/capabilities',capabilities('server',['website']),null,real.token)).status,200);
 assert.equal(deviceHost(f.app.db,real.id).kind,'server');
 // A revoked device loses its server status for good.
 assert.equal((await f.request('/api/development',{action:'revoke',id:real.id},owner)).status,200);
 assert.equal(isServerWorker(f.app.db,real.id),false);
});

test('the existing server worker keeps its status once by migration; other devices do not',async t=>{
 const dir=mkdtempSync(path.join(os.tmpdir(),'studio-sec2-migrate-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const filename=path.join(dir,'studio.sqlite');
 const db=openStore(filename,{seedProjects:false});
 db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?)').run('owner','Owner','owner@fixture.invalid','x','owner',1);
 db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?)').run('mallory','Mallory','m@fixture.invalid','x','member',1);
 const device=(id,owner,kind,revoked=0)=>{db.prepare('INSERT INTO devices(id,owner,name,hash,revoked) VALUES(?,?,?,?,?)').run(id,owner,id,digest(token()),revoked);storeMetadata(db,'executor:v1:host:'+id,{...host(kind),updated:1});};
 device('vps','owner','server');device('laptop','owner','pc');device('fake','mallory','server');device('old','owner','server',1);
 db.close();
 const start=()=>createStudioServer({filename,origin:'http://127.0.0.1:44741',previewOrigin:'http://127.0.0.1:44742',seedProjects:false,resetMailer:null});
 let app=start();
 try{
  assert.equal(isServerWorker(app.db,'vps'),true,'the operator-registered worker of the Studio owner keeps working');
  for(const id of ['laptop','fake','old'])assert.equal(isServerWorker(app.db,id),false,id);
  assert.equal(deviceHost(app.db,'fake').kind,'pc');
  // One time only: a device that claims "server" later needs the operator.
  app.db.prepare('INSERT INTO devices(id,owner,name,hash) VALUES(?,?,?,?)').run('later','owner','later',digest(token()));
  storeMetadata(app.db,'executor:v1:host:later',{...host('server'),updated:1});
 }finally{app.db.close();}
 app=start();
 try{assert.equal(isServerWorker(app.db,'later'),false);assert.equal(metadata(app.db,'executor:v1:server-workers-migrated').granted,1);}
 finally{app.db.close();}
});

test('a live preview forwards only to the fixed live port range, never to other services of the server',async t=>{
 const f=await fixture(t,{liveHost:'127.0.0.1',liveSource:'127.0.0.1'});
 const owner=await f.register('owner','owner');
 const worker=(await f.request('/api/development',{action:'device',name:'VPS'},owner)).data;grantServerWorker(f.app.db,worker.id);
 const project=(await f.request('/api/room',{action:'create',id:randomUUID(),title:'Live',description:''},owner)).data.project;
 await f.request('/api/runner/capabilities',capabilities('server',[project]),null,worker.token);
 await f.request('/api/runner/poll',{},null,worker.token);
 const prepared=(await f.request('/api/development',{action:'job',device:worker.id,project,operation:'prepare'},owner)).data;
 let job=(await f.request('/api/runner/poll',{},null,worker.token)).data.job;
 await f.request('/api/runner/report',{id:job.id,lease:job.lease,ok:true,result:{path:'x',branch:'studio/x',commit:'a'.repeat(40)}},null,worker.token);
 const preview=async port=>{
  await f.request('/api/development',{action:'job',device:worker.id,project,operation:'preview',worktree:prepared.id},owner);
  job=(await f.request('/api/runner/poll',{},null,worker.token)).data.job;
  const r=await f.request('/api/runner/report',{id:job.id,lease:job.lease,ok:true,result:{live:{port,expires:Date.now()+600000}}},null,worker.token);
  if(r.status!==200)await f.request('/api/runner/report',{id:job.id,lease:job.lease,ok:false,result:{error:'abgewiesen'}},null,worker.token);
  return r;
 };
 // The attack: a reported port of another service on the server (Studio itself, a database, an internal web service).
 for(const port of [4310,5432,8787,2999,4000]){const r=await preview(port);assert.equal(r.status,400,String(port));assert.match(r.data.error,/3000 bis 3999/);}
 assert.equal(f.app.db.prepare("SELECT COUNT(*) AS n FROM workspace_meta WHERE key LIKE 'preview:v1:live:%'").get().n,0);
 assert.equal((await preview(3456)).status,200,'the live range stays usable');
 // A stored entry outside the range (from before this rule) forwards nothing.
 const id='x'.repeat(43);storeMetadata(f.app.db,'preview:v1:live:'+id,{port:8787,job:job.id,device:worker.id,expires:Date.now()+600000});
 await new Promise(r=>f.app.previewServer.listen(0,'127.0.0.1',r));
 const entry=await fetch('http://127.0.0.1:'+f.app.previewServer.address().port+'/'+id+'/',{redirect:'manual'});
 assert.equal(entry.status,404);
 // A project plan with such a port is refused before anything runs.
 const {validateProjectPlan}=await import('./project-plan.mjs');
 assert.throws(()=>validateProjectPlan({version:1,check:['npm','test'],preview:{serve:{argv:['npm','start'],port:8787}}}),/3000 bis 3999/);
 assert.equal(validateProjectPlan({version:1,check:['npm','test'],preview:{serve:{argv:['npm','start'],port:3000}}}).preview.serve.port,3000);
});

test('over HTTPS the session cookie is __Host- bound; old sessions move over once; logout clears both with Secure',async t=>{
 const f=await fixture(t,{origin:'https://studio.fixture.invalid',previewOrigin:'https://preview.fixture.invalid',legacyCookieUntil:Date.now()+86400000});
 const call=(route,value,cookie)=>fetch(f.base+route,{method:value?'POST':'GET',headers:{...(value?{Origin:'https://studio.fixture.invalid','Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{})},body:value?JSON.stringify(value):undefined});
 const r=await call('/api/auth/register',{invite:createInvite(f.app.db,'a@fixture.invalid','owner'),name:'A',password:'fixture-password-1234'});
 const set=r.headers.getSetCookie();
 assert.match(set[0],/^__Host-studio_session=[\w-]+; HttpOnly; SameSite=Strict; Path=\/; Max-Age=604800; Secure$/);
 assert.ok(!/Domain=/i.test(set[0]));
 const fresh=set[0].split(';')[0];
 assert.equal((await call('/api/auth/me',null,fresh)).status===401,false);
 // Someone still signed in under the old name keeps working and gets the new cookie with the remaining lifetime.
 const old=token();f.app.db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(old),f.idOf('a'),Date.now()+3600000);
 const moved=await call('/api/rooms',null,'studio_session='+old);
 assert.equal(moved.status,200);
 const cookies=moved.headers.getSetCookie();
 assert.ok(cookies.some(c=>c.startsWith('__Host-studio_session='+old+';')&&/Max-Age=3[56]\d\d/.test(c)&&/Secure/.test(c)),cookies.join(' | '));
 assert.ok(cookies.some(c=>/^studio_session=; .*Max-Age=0; Secure$/.test(c)),'the old cookie is removed');
 // Session fixation: an old-name cookie planted next to a __Host- cookie is never used or moved.
 const planted=await call('/api/rooms',null,'__Host-studio_session=bogus; studio_session='+old);
 assert.equal(planted.status,401);assert.deepEqual(planted.headers.getSetCookie(),[]);
 // An unknown old cookie is not moved.
 assert.deepEqual((await call('/api/rooms',null,'studio_session='+token())).headers.getSetCookie(),[]);
 // Logout ends the session and clears both names, with Secure.
 const out=await call('/api/auth/logout',{},'__Host-studio_session='+old);
 assert.equal(out.status,200);
 const cleared=out.headers.getSetCookie();
 assert.ok(cleared.some(c=>/^__Host-studio_session=; .*Max-Age=0; Secure$/.test(c)),cleared.join(' | '));
 assert.ok(cleared.some(c=>/^studio_session=; .*Max-Age=0; Secure$/.test(c)));
 assert.ok(cleared.some(c=>/^studio_session=; .*Domain=fixture\.invalid; Max-Age=0; Secure$/.test(c)),'also a cookie planted for the parent domain');
 assert.equal((await call('/api/rooms',null,'__Host-studio_session='+old)).status,401);
 // Browser protections on every app response; HSTS only over HTTPS.
 const page=await call('/');
 const csp=page.headers.get('content-security-policy');
 for(const part of ["default-src 'self'","script-src 'self'","style-src 'self'","img-src 'self' data: blob:","connect-src 'self'","frame-ancestors 'none'","base-uri 'none'","form-action 'self' https://github.com"])assert.ok(csp.includes(part),part);
 assert.ok(!csp.includes('unsafe-inline')&&!csp.includes('unsafe-eval'));
 assert.equal(page.headers.get('strict-transport-security'),'max-age=31536000; includeSubDomains');
});

test('plain HTTP (local) keeps the plain cookie name and sends no HSTS',async t=>{
 const f=await fixture(t);
 const r=await f.request('/api/auth/register',{invite:createInvite(f.app.db,'a@fixture.invalid','owner'),name:'A',password:'fixture-password-1234'});
 assert.match(r.headers.get('set-cookie'),/^studio_session=[\w-]+; HttpOnly; SameSite=Strict; Path=\/; Max-Age=604800$/);
 assert.equal(r.headers.get('strict-transport-security'),null);
 assert.ok(r.headers.get('content-security-policy').includes("frame-ancestors 'none'"));
});

test('a GET on the pull-request status only reads; it never opens a pull request',async t=>{
 const calls=[];
 const githubApp={configured:()=>true,repositoryToken:async()=>'ghs_fixture',status:()=>({configured:true,canCreate:false,installations:[]})};
 // Stand-in for GitHub (installed before Studio starts, which keeps a reference to fetch).
 const realFetch=globalThis.fetch;
 globalThis.fetch=async(url,init)=>{if(String(url).startsWith('https://api.github.com')){calls.push((init?.method??'GET')+' '+new URL(url).pathname);return new Response('[]',{status:200,headers:{'Content-Type':'application/json'}});}return realFetch(url,init);};
 t.after(()=>{globalThis.fetch=realFetch;});
 const f=await fixture(t,{githubApp});
 const owner=await f.register('owner','owner');
 const project=(await f.request('/api/room',{action:'create',id:randomUUID(),title:'PR',description:''},owner)).data.project;
 await f.request('/api/room',{action:'repository',project,url:'https://github.com/owner/site',revision:0},owner);
 // A completed, shared change whose pull request does not exist yet.
 const device=(await f.request('/api/development',{action:'device',name:'PC'},owner)).data;
 const job=randomUUID();
 f.app.db.prepare('INSERT INTO jobs(id,owner,device,project,action,payload,status,created,result) VALUES(?,?,?,?,?,?,?,?,?)').run(job,f.idOf('owner'),device.id,project,'submit','{}','completed',Date.now(),JSON.stringify({workflow:'pull-request',published:true,commit:'a'.repeat(40),branch:'studio/x'}));
 const status=await f.request('/api/github-workflow?job='+job,null,owner);
 assert.equal(status.status,200,JSON.stringify(status.data));
 assert.equal(status.data.state,'missing');
 assert.ok(!calls.some(c=>c.startsWith('POST')),'no write on GitHub from a GET: '+calls.join(', '));
 // Opening stays possible, as an explicit POST.
 await f.request('/api/github-workflow',{action:'open',job},owner);
 assert.ok(calls.some(c=>c==='POST /repos/owner/site/pulls'));
});

test('an archived project cannot be written through /api/room; reading and marking as read still work',async t=>{
 const f=await fixture(t);
 const owner=await f.register('owner','owner');
 const project=(await f.request('/api/room',{action:'create',id:randomUUID(),title:'Alt',description:''},owner)).data.project;
 assert.equal((await f.request('/api/room',{action:'message',id:randomUUID(),project,body:'Vorher'},owner)).status,200);
 storeMetadata(f.app.db,'room:v1:project:'+project,{...metadata(f.app.db,'room:v1:project:'+project),archived:true});
 for(const value of [{action:'message',id:randomUUID(),project,body:'Nachher'},{action:'task',id:randomUUID(),project,title:'Neu'},{action:'note',id:randomUUID(),project,title:'N',body:'x',kind:'note'},{action:'repository',project,url:'https://github.com/o/r',revision:0}]){
  const r=await f.request('/api/room',value,owner);assert.equal(r.status,409,value.action);assert.match(r.data.error,/archiviert/);
 }
 assert.equal(f.app.db.prepare('SELECT COUNT(*) AS n FROM messages WHERE channel=?').get(project).n,1);
 assert.equal((await f.request('/api/room',{action:'read',project,view:'all'},owner)).status,200);
 assert.equal((await f.request('/api/room?project='+project,null,owner)).status,200);
});

test('login answers an unknown e-mail as slowly as a wrong password',async t=>{
 const f=await fixture(t);
 await f.register('owner','owner');
 const time=async email=>{const start=process.hrtime.bigint();const r=await f.request('/api/auth/login',{email,password:'falsches-passwort-123'});assert.equal(r.status,401);return Number(process.hrtime.bigint()-start)/1e6;};
 await time('unknown@fixture.invalid');// the dummy hash is made once
 const known=[],unknown=[];
 for(let i=0;i<3;i++){known.push(await time('owner@fixture.invalid'));unknown.push(await time('nobody'+i+'@fixture.invalid'));}
 const median=list=>list.sort((a,b)=>a-b)[1];
 // Without the dummy check an unknown address answered without any password hashing (well under a millisecond of work).
 assert.ok(median(unknown)>median(known)*0.4,`unknown ${median(unknown)} ms vs known ${median(known)} ms`);
});

test('a password change ends other sign-ins, connected computers and AI assistant access; the server worker keeps running',async t=>{
 const f=await fixture(t);
 const owner=await f.register('owner','owner');
 const other=(await f.request('/api/auth/login',{email:'owner@fixture.invalid',password:'fixture-password-1234'})).cookie;
 const pc=(await f.request('/api/development',{action:'device',name:'Laptop'},owner)).data;
 const vps=(await f.request('/api/development',{action:'device',name:'VPS'},owner)).data;grantServerWorker(f.app.db,vps.id);
 // An assistant grant as the OAuth flow stores it.
 f.app.db.exec("CREATE TABLE IF NOT EXISTS plugin_grants(id TEXT PRIMARY KEY,member TEXT NOT NULL,client TEXT NOT NULL,resource TEXT NOT NULL,scopes TEXT NOT NULL,created INTEGER NOT NULL,expires INTEGER NOT NULL,revoked INTEGER NOT NULL DEFAULT 0)");
 f.app.db.prepare('INSERT INTO plugin_grants VALUES(?,?,?,?,?,?,?,0)').run('g1',f.idOf('owner'),'client','r','[]',Date.now(),Date.now()+86400000);
 assert.equal((await f.request('/api/runner/poll',{},null,pc.token)).status,200,'before: the laptop is connected');
 assert.equal((await f.request('/api/auth/password',{current:'fixture-password-1234',password:'neues-passwort-5678'},owner)).status,200);
 assert.equal((await f.request('/api/rooms',null,owner)).status,200,'this sign-in stays');
 assert.equal((await f.request('/api/rooms',null,other)).status,401);
 assert.equal((await f.request('/api/runner/poll',{},null,pc.token)).status,401,'the laptop must be connected again');
 assert.equal((await f.request('/api/runner/poll',{},null,vps.token)).status,200,'the operator-marked server worker keeps working');
 assert.equal(f.app.db.prepare('SELECT revoked FROM plugin_grants WHERE id=?').get('g1').revoked,1);
});

test('the daily cleanup removes expired sign-ins, assistant tokens and sign-in attempts',async t=>{
 const {sweepExpired}=await import('./store.mjs');
 const dir=mkdtempSync(path.join(os.tmpdir(),'studio-sec2-sweep-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const db=openStore(path.join(dir,'s.sqlite'),{seedProjects:false});t.after(()=>db.close());
 db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?)').run('m','M','m@fixture.invalid','x','owner',1);
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run('old','m',1000);db.prepare('INSERT INTO sessions VALUES(?,?,?)').run('new','m',Date.now()+60000);
 db.exec('CREATE TABLE plugin_refresh_tokens(hash TEXT PRIMARY KEY,grant_id TEXT NOT NULL,expires INTEGER NOT NULL,used INTEGER NOT NULL DEFAULT 0);CREATE TABLE oidc_attempts(hash TEXT PRIMARY KEY,browser TEXT NOT NULL,data TEXT NOT NULL,expires INTEGER NOT NULL);');
 db.prepare('INSERT INTO plugin_refresh_tokens VALUES(?,?,?,0)').run('r-old','g',1000);db.prepare('INSERT INTO plugin_refresh_tokens VALUES(?,?,?,0)').run('r-new','g',Date.now()+60000);
 db.prepare('INSERT INTO oidc_attempts VALUES(?,?,?,?)').run('a-old','b','{}',1000);
 const removed=sweepExpired(db);
 assert.deepEqual({sessions:removed.sessions,refresh:removed.plugin_refresh_tokens,oidc:removed.oidc_attempts},{sessions:1,refresh:1,oidc:1});
 assert.deepEqual(db.prepare('SELECT hash FROM sessions').all().map(r=>r.hash),['new']);
 assert.deepEqual(db.prepare('SELECT hash FROM plugin_refresh_tokens').all().map(r=>r.hash),['r-new']);
 // Studio runs it on its own: once right after start, then daily, in the same sweep as stale jobs.
 const {readFileSync}=await import('node:fs');
 assert.match(readFileSync(new URL('./server.mjs',import.meta.url),'utf8'),/now\(\)-lastSweep>86400000\)\{lastSweep=now\(\);try\{sweepExpired\(db,now\(\)\)/);
});

test('the operator registration marks the new worker as server worker; a grant shows at once',async t=>{
 const {spawnSync}=await import('node:child_process');
 const dir=mkdtempSync(path.join(os.tmpdir(),'studio-sec2-register-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const db=openStore(path.join(dir,'studio.sqlite'),{seedProjects:false});
 db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?)').run('owner','Owner','owner@fixture.invalid','x','owner',1);db.close();
 const r=spawnSync(process.execPath,[new URL('./deploy/worker/register-worker.mjs',import.meta.url).pathname,'SCHMAQQ-VPS Server-Worker'],{env:{...process.env,STUDIO_DATA_DIR:dir},encoding:'utf8'});
 assert.equal(r.status,0,r.stderr);
 const {device}=JSON.parse(r.stdout);
 const check=openStore(path.join(dir,'studio.sqlite'),{seedProjects:false});t.after(()=>check.close());
 assert.equal(isServerWorker(check,device),true);
 // A device that reported "server" before its grant shows as server right after the grant, and back after revoke.
 check.prepare('INSERT INTO devices(id,owner,name,hash) VALUES(?,?,?,?)').run('other','owner','other',digest(token()));
 const {recordHost,revokeServerWorker}=await import('./placement.mjs');
 recordHost(check,'other',host('server'));assert.equal(metadata(check,'executor:v1:host:other').kind,'pc');
 grantServerWorker(check,'other');assert.equal(metadata(check,'executor:v1:host:other').kind,'server');
 revokeServerWorker(check,'other');assert.equal(metadata(check,'executor:v1:host:other').kind,'pc');assert.equal(deviceHost(check,'other').kind,'pc');
});

test('after the move period the old cookie name no longer signs anyone in',async t=>{
 const {LEGACY_SESSION_COOKIE_UNTIL}=await import('./server.mjs');
 assert.equal(new Date(LEGACY_SESSION_COOKIE_UNTIL).toISOString(),'2026-12-17T00:00:00.000Z');
 const f=await fixture(t,{origin:'https://studio.fixture.invalid',previewOrigin:'https://preview.fixture.invalid',legacyCookieUntil:Date.now()-1});
 await fetch(f.base+'/api/auth/register',{method:'POST',headers:{Origin:'https://studio.fixture.invalid','Content-Type':'application/json'},body:JSON.stringify({invite:createInvite(f.app.db,'a@fixture.invalid','owner'),name:'A',password:'fixture-password-1234'})});
 const old=token();f.app.db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(old),f.idOf('a'),Date.now()+3600000);
 const r=await fetch(f.base+'/api/rooms',{headers:{Cookie:'studio_session='+old}});
 assert.equal(r.status,401);assert.deepEqual(r.headers.getSetCookie(),[]);
 assert.equal((await fetch(f.base+'/api/rooms',{headers:{Cookie:'__Host-studio_session='+old}})).status,200);
});

test('connections and sign-in routes read the session cookie without recursing when no reader is passed',async()=>{
 const {readFileSync}=await import('node:fs');
 for(const file of ['./oidc.mjs','./connections.mjs']){
  const source=readFileSync(new URL(file,import.meta.url),'utf8');
  assert.match(source,/const sessionOf=sessionToken\?\?\(req=>cookie\(req,sessionCookie\)\);/,file);
 }
 const {createConnectionRoutes}=await import('./connections.mjs');
 const dir=mkdtempSync(path.join(os.tmpdir(),'studio-sec2-conn-'));
 const db=openStore(path.join(dir,'s.sqlite'),{seedProjects:false});
 try{
  db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?)').run('m','M','m@fixture.invalid','x','owner',1);
  const route=createConnectionRoutes({db,origin:'http://127.0.0.1:1',sessionCookie:'studio_session',user:()=>({id:'m'}),provider:{authorizationUrl:()=>'https://github.example/login',configured:true}});
  const headers={};const res={setHeader:(k,v)=>{headers[k]=v;},writeHead(){},end(){}};
  const url=new URL('http://127.0.0.1:1/api/connections/github/start');
  await route({route:'/api/connections/github/start',method:'POST',req:{headers:{cookie:'studio_session=abc'}},res,url,send:()=>{}}).catch(e=>{if(e instanceof RangeError)throw e;});
 }finally{db.close();rmSync(dir,{recursive:true,force:true});}
});
