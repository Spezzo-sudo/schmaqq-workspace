import test from 'node:test';
import {grantServerWorker} from './placement.mjs';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {openStore} from './store.mjs';
import {storeMetadata} from './team-model.mjs';
import {codeChecks,codeReadiness} from './agent-code.mjs';

// "Bereit zum Bauen": the three items for this person and the first open one, by the same placement rule as a code run.
test('code checklist: code, working place and ChatGPT for coding, with the first open step',t=>{
 const dir=mkdtempSync(path.join(os.tmpdir(),'studio-code-checks-'));
 const db=openStore(path.join(dir,'studio.sqlite'),{seedProjects:false});
 t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
 const member={id:'alice',role:'owner'};
 db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?)').run('alice','Alice','alice@fixture.invalid','fixture','owner',Date.now());
 db.prepare('INSERT INTO projects VALUES(?,?,?,?,?,?)').run('p','P','','sage','Im Aufbau',Date.now());
 storeMetadata(db,'room:v1:roles:p',{members:{alice:['admin']},review:'second'});
 const checks=()=>codeChecks(db,{member,project:'p'});
 assert.deepEqual(checks(),{code:false,workplace:false,signin:false,setup:'code'});
 storeMetadata(db,'room:v1:project:p',{revision:0,repository:'https://github.com/fixture/p'});
 assert.deepEqual(checks(),{code:true,workplace:false,signin:false,setup:'workplace'});
 // A working place on the team's server: ChatGPT for coding is needed there.
 const device=(kind,name)=>{const id=randomUUID();
  db.prepare('INSERT INTO devices(id,owner,name,hash,seen,revoked) VALUES(?,?,?,?,?,0)').run(id,'alice',name,randomUUID(),Date.now());
  db.prepare('INSERT INTO runner_project_state(device,projects,updated) VALUES(?,?,?)').run(id,JSON.stringify([{id:'p',check:true}]),Date.now());
  storeMetadata(db,'executor:v1:host:'+id,{kind,os:'linux',arch:'x64',node:'24',cpus:2,memoryMb:2048});if(kind==='server')grantServerWorker(db,id);return id;};
 const server=device('server','Werkstatt');
 assert.deepEqual(checks(),{code:true,workplace:true,signin:false,setup:'signin'});
 assert.equal(codeReadiness(db,{member,project:'p'}),'signin','same meaning as before');
 // On an own PC coding works without it: the item counts as done.
 db.prepare('UPDATE devices SET revoked=1 WHERE id=?').run(server);device('pc','Alices PC');
 assert.deepEqual(checks(),{code:true,workplace:true,signin:true,setup:null});
 assert.equal(codeReadiness(db,{member,project:'p'}),null);
});
