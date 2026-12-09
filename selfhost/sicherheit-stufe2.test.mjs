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
