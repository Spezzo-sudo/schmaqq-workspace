import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomBytes,randomUUID} from 'node:crypto';
import {createStudioServer} from './server.mjs';
import {openStore,digest,passwordHash} from './store.mjs';

// Test support (not a test itself): a Studio with one person, her worker and Werkstatt, and the team of the first real
// test (project "Klimafinder 3.0": Herr Grau, Lukas from Entwicklung, Frau Kern from Prüfung) with a code task.

async function fixture(t){
 const dir=mkdtempSync(path.join(os.tmpdir(),'schmaqq-lagebild-'));
 const filename=path.join(dir,'pilot.sqlite'),origin='http://127.0.0.1:49151';
 const store=openStore(filename,{seedProjects:false});
 const alice={id:randomUUID(),name:'Alice',session:randomBytes(32).toString('base64url')};
 store.prepare('INSERT INTO members VALUES(?,?,?,?,?,?)').run(alice.id,'Alice','alice@fixture.invalid',passwordHash('fixture-password-not-for-real'),'owner',Date.now());
 store.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(alice.session),alice.id,Date.now()+120000);
 // Bob: an ordinary member, invited to the project only where a test asks for it (members:true).
 const bob={id:randomUUID(),name:'Bob',session:randomBytes(32).toString('base64url')};
 store.prepare('INSERT INTO members VALUES(?,?,?,?,?,?)').run(bob.id,'Bob','bob@fixture.invalid',passwordHash('fixture-password-not-for-real'),'member',Date.now());
 store.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(bob.session),bob.id,Date.now()+120000);
 store.close();
 alice.cookie='studio_session='+alice.session;bob.cookie='studio_session='+bob.session;
 const worker={owner:alice.id,token:randomBytes(32).toString('base64url')};
 const app=createStudioServer({filename,origin,previewOrigin:'http://127.0.0.1:49152',resetMailer:null,hermesWorkers:[worker]});
 await new Promise((resolve,reject)=>{app.server.once('error',reject);app.server.listen(0,'127.0.0.1',resolve);});
 t.after(async()=>{await new Promise(resolve=>app.server.close(resolve));app.db.close();rmSync(dir,{recursive:true,force:true});});
 const host='http://127.0.0.1:'+app.server.address().port;
 const post=async(route,body,{cookie,token}={})=>{const r=await fetch(host+route,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{}),...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});return {status:r.status,data:await r.json()};};
 const get=async(route)=>{const r=await fetch(host+route,{headers:{Cookie:alice.cookie}});return {status:r.status,data:await r.json()};};
 return {app,alice,bob,worker,post,get,host};
}

/** A project "Klimafinder" with lead, Lukas (Entwicklung) and optionally Frau Kern (Prüfung), a code task and a Werkstatt. */
export async function klimafinder(t,{reviewer=true,members=false}={}){
 const f=await fixture(t),{alice}=f,w={token:f.worker.token};
 const project=(await f.post('/api/room',{action:'create',id:randomUUID(),title:'Klimafinder 3.0',description:'Menschen finden in\nzwei Minuten ihr Klimaprojekt.',...(members?{members:[f.bob.id]}:{})},{cookie:alice.cookie})).data.project;
 const perms={readProject:true,writeMessages:true,manageTasks:false,editCode:false,prepareReviews:false,delegateAgents:false};
 const hire=(name,role)=>f.post('/api/room',{action:'agent',id:randomUUID(),project,name,role,avatarPresetId:'otto',model:'x',permissions:perms},{cookie:alice.cookie}).then(r=>r.data.agentId);
 const lukas=await hire('Lukas','developer'),kern=reviewer?await hire('Frau Kern','reviewer'):null;
 const task=(await f.post('/api/room',{action:'task',id:randomUUID(),project,title:'Footer-Text ändern',description:'',kind:'code',criteria:'Neuer Text steht im Footer'},{cookie:alice.cookie})).data.task;
 const devToken=randomUUID(),device=randomUUID();
 f.app.db.prepare('INSERT INTO devices(id,owner,name,hash,seen,revoked) VALUES(?,?,?,?,?,0)').run(device,alice.id,'Alices PC',digest(devToken),Date.now()+3600000);
 f.app.db.prepare('INSERT INTO runner_project_state(device,projects,updated) VALUES(?,?,?)').run(device,JSON.stringify([{id:project,check:true}]),Date.now());
 const ask=async(agent,name,body)=>{
  const id=randomUUID();await f.post('/api/room',{action:'message',id,project,topicTask:task,body:'@'+name+' '+body},{cookie:alice.cookie});
  await f.post('/api/agent-runs',{project,agent,message:id},{cookie:alice.cookie});
  return (await f.post('/api/agent-worker/claim',{},w)).data.job;
 };
 const tool=(job,name,args={})=>f.post('/api/agent-worker/tool',{run:job.run,lease:job.lease,callId:randomUUID().slice(0,16),tool:name,args},w);
 const finish=(job,output='ok')=>f.post('/api/agent-worker/finish',{run:job.run,lease:job.lease,status:'completed',output},w);
 /** Lukas starts a code run; the Werkstatt prepares the copy and takes the code run. */
 const codeRun=async(instruction='Ändere den Footer-Text.',answer='Ich lege los.')=>{
  const job=await ask(lukas,'Lukas',instruction);
  const called=await tool(job,'code.change',{instruction});assert.equal(called.status,200,JSON.stringify(called.data));
  await finish(job,answer);
  f.app.db.prepare("UPDATE jobs SET status='completed',result='{}' WHERE project=? AND action='prepare'").run(project);
  return (await f.post('/api/runner/poll',{},{token:devToken})).data.job;
 };
 const report=(code,body)=>f.post('/api/runner/report',{id:code.id,lease:code.lease,...body},{token:devToken});
 const thread=async()=>(await f.get('/api/collaboration/task?id='+task)).data;
 const room=async()=>(await f.get('/api/room?project='+project)).data;
 const lead=(await room()).agents.find(a=>a.lead);
 return {...f,w,project,task,lukas,kern,lead,ask,tool,finish,codeRun,report,thread,room,devToken};
}

