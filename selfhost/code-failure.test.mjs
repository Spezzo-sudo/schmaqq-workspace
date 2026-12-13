import test from 'node:test';
import assert from 'node:assert/strict';
import {klimafinder} from './team-fixture-test-support.mjs';
import {codeFailure,technicalFailure} from './agent-code.mjs';
import {briefingOf} from './agent-roles.mjs';
import {AUTH_LINE,TECHNICAL_LINE} from './agent-run-http.mjs';
import {taskNextStep} from '../studio/ui/next-step.ts';

// Technical failures are Studio's, not the team's (13.12.2026). In the first real test a server failure came as
// Lukas' report with words like "Worktree" and "Git-Metadaten", and Herr Grau then proposed a task to repair the server.

test('technical failure: judged from what the runner and job recorded, never from the model\'s prose',()=>{
 for(const status of ['failed','interrupted'])assert.equal(codeFailure({status}),'technical',status);
 assert.equal(codeFailure({status:'cancelled'}),null,'stopped by the person');
 // Codex itself failed, or a command could not be executed at all, and nothing changed.
 assert.equal(codeFailure({status:'completed',events:[{type:'error',text:'stream disconnected'}]}),'technical');
 for(const text of ['bwrap: host executable was not found','git status\nfailed\nfatal: not a git repository (or any of the parent directories): .git',
  'rg footer\nfailed\nfailed to spawn: No such file or directory (os error 2)','git diff\nfailed\nfatal: /srv/w/.git points to a missing worktree\nexit code: 128'])
  assert.equal(codeFailure({status:'completed',events:[{type:'command',text:text.includes('\n')?text:'x\nfailed\n'+text}]}),'technical',text);
 // The model's own words never count: a question or an explanation that mentions such things is an answer.
 for(const output of ['Soll ich den Footer auch im Netzwerk-Bereich ändern?','Der Proxy-Hinweis im Footer bleibt; meinst du den Text in .git/info?',
  'Ich habe nichts geändert. Die `.git`-Datei verweist auf ein fehlendes Worktree-Verzeichnis.'])
  assert.equal(codeFailure({status:'completed',error:'',events:[{type:'message',text:output}]}),null,output);
 assert.equal(codeFailure({status:'completed',events:[{type:'command',text:'cat x\ncompleted\nNo such file or directory (os error 2)'}]}),null,'a command that ran is work');
 assert.equal(codeFailure({status:'completed',files:['a.txt'],events:[{type:'error',text:'x'}]}),null,'a run that changed files is real work');
 // The sign-in for coding ran out: the person can fix that.
 for(const error of ['unexpected status 401 Unauthorized: https://chatgpt.com/backend-api/codex','Your refresh token has expired. Please log in again.',
  'Für Programmierläufe zuerst unter Mein Konto die Anmeldung für Programmierläufe verbinden.'])
  assert.equal(codeFailure({status:'failed',error}),'auth',error);
 assert.equal(codeFailure({status:'completed',events:[{type:'error',text:'403 Forbidden from auth.openai.com'}]}),'auth');
 assert.equal(technicalFailure({status:'completed'}),false);
});

test('technical failure: Studio posts one line, the raw words only folded for the owner; no reviewer, no report-back, then "Nochmal"',async t=>{
 const k=await klimafinder(t);
 // The lead handed the task over (as when a person accepts his proposal), so he would report back when Lukas is done.
 const code=await k.codeRun('Ändere den Footer-Text auf „Gemacht mit Liebe“.');
 const run=JSON.parse(k.app.db.prepare('SELECT payload FROM jobs WHERE id=?').get(code.id).payload).agent.run;
 k.app.db.prepare("INSERT INTO workspace_meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run('room:v1:chain-state:'+run,JSON.stringify({limit:6,stopped:false,handedBy:k.lead.id}));
 const status=()=>k.app.db.prepare('SELECT status,assignee FROM tasks WHERE id=?').get(k.task);
 const before=status();
 // What the runner recorded: a command that could not run at all (the copy's .git points nowhere), and nothing changed.
 await k.report(code,{heartbeat:true,events:[{seq:1,type:'command',text:'git status\nfailed\nfatal: not a git repository: /srv/w/.git/worktrees/x'}]});
 await k.report(code,{ok:true,result:{output:'Ich habe nichts geändert. Die `.git`-Datei verweist auf ein fehlendes Worktree-Verzeichnis; die Git-Metadaten fehlen.',status:''}});
 let detail=await k.thread();
 const last=detail.thread.at(-1);
 assert.deepEqual([last.kind,last.senderAgent,last.body],['system',null,TECHNICAL_LINE],'Studio speaks, not Lukas');
 assert.match(last.detail,/Worktree-Verzeichnis/,'the owner of Studio can unfold the raw words');
 assert.ok(!detail.thread.some(m=>m.senderAgent===k.lukas&&/Worktree|\.git|Git-Metadaten/.test(m.body)),'no jargon from Lukas');
 const roomMessage=(await k.room()).messages.find(m=>m.id===last.id);
 assert.ok(roomMessage&&roomMessage.detail===undefined&&!JSON.stringify(roomMessage).includes('Worktree'),'the project chat never carries the raw words');
 assert.equal((await k.post('/api/agent-worker/claim',{},k.w)).data.job,null,'no reviewer, no report-back from the lead');
 assert.deepEqual(status(),before,'the task stays as it was');
 assert.deepEqual([detail.lastFailure.technical,detail.lastFailure.agent,detail.lastFailure.detail],[true,'Lukas',''],'"Jetzt" knows it, without raw words');
 // Asked now, every agent knows: a technical failure, no order.
 const lead=await k.ask(k.lead.id,'Herr Grau','Was ist da los?');
 assert.equal(lead.situation.task.stage,'technical');
 assert.equal(lead.situation.role,'Ein technischer Fehler, kein Auftrag: sag höchstens, dass die Person „Nochmal“ drücken kann.');
 assert.ok(lead.history.some(h=>h.name==='Studio'&&h.body===TECHNICAL_LINE),'the line is Studio\'s, not the person\'s');
 await k.finish(lead);
 // "Nochmal": the same order for the same colleague, in the same copy.
 const again=await k.post('/api/agent-code/retry',{task:k.task},{cookie:k.alice.cookie});
 assert.equal(again.status,200,JSON.stringify(again.data));
 assert.equal(again.data.agent,'Lukas');
 const queued=k.app.db.prepare('SELECT payload FROM jobs WHERE id=?').get(again.data.job);
 const payload=JSON.parse(queued.payload);
 assert.equal(payload.agent.name,'Lukas');
 assert.ok(payload.prompt.includes('Ändere den Footer-Text auf „Gemacht mit Liebe“.'),'the same order');
 assert.equal((await k.post('/api/agent-code/retry',{task:k.task},{cookie:k.alice.cookie})).status,409,'nothing to repeat while it runs');
 const second=(await k.post('/api/runner/poll',{},{token:k.devToken})).data.job;
 assert.equal(second.id,again.data.job);
 await k.report(second,{ok:true,result:{output:'Ich habe den Text im Footer geändert und die Seite angeschaut.',status:' M site/footer.html',diff:'d',branch:'x'}});
 detail=await k.thread();
 assert.match(detail.thread.at(-1).body,/^Fertig mit „Footer-Text ändern“\./);
 assert.equal(detail.lastFailure,null);
 const review=(await k.post('/api/agent-worker/claim',{},k.w)).data.job;
 assert.equal(review.agent,k.kern,'now Prüfung is asked as usual');
 await k.finish(review);
});

test('technical failure: "Nochmal" only for the person whose run it was, and only after a technical failure',async t=>{
 const k=await klimafinder(t);
 assert.equal((await k.post('/api/agent-code/retry',{task:k.task},{cookie:k.alice.cookie})).status,409,'no code run yet');
 const code=await k.codeRun();
 await k.report(code,{ok:true,result:{output:'Der Text stand schon so da; nichts zu tun.',status:''}});
 const detail=await k.thread();
 assert.equal(detail.thread.at(-1).body,'Ich habe nichts geändert.\n\nDer Text stand schon so da; nichts zu tun.','an honest "nothing to do" stays Lukas\' answer');
 assert.equal(detail.lastFailure,null);
 assert.equal((await k.post('/api/agent-code/retry',{task:k.task},{cookie:k.alice.cookie})).status,409);
});

test('technical failure: "Jetzt" offers „Nochmal“ to the person, and only says what happened to the others',()=>{
 const base={kind:'code',status:'doing',own:true,assigned:true,person:'Alice',cancelled:false,blocked:'',ready:false,requiresReview:true,hasCopy:true,hasWorkshop:true};
 const failure={action:'codex',text:'Das Programmieren hat aus technischen Gründen nicht geklappt.',detail:'',technical:true,agent:'Lukas'};
 const mine=taskNextStep({...base,failure:{...failure,mine:true}});
 assert.deepEqual([mine.action,mine.label],['rerun','Nochmal']);
 assert.match(mine.text,/aus technischen Gründen nicht geklappt\. Das liegt nicht an dir\. „Nochmal“ gibt Lukas denselben Auftrag noch einmal\./);
 const theirs=taskNextStep({...base,own:false,failure:{...failure,mine:false}});
 assert.equal(theirs.action,undefined);
 assert.equal(theirs.text,'Bei Alice hat das Programmieren aus technischen Gründen nicht geklappt.');
});

test('technical failure: the lead never proposes to repair Studio, servers or tools',()=>{
 assert.match(briefingOf({lead:true}).never,/nie Aufgaben vor, um Studio, Server oder Werkzeuge zu reparieren/);
 assert.ok(TECHNICAL_LINE.includes('Das liegt nicht an dir; der Inhaber von Studio sieht es im Protokoll.'));
});

test('a question without a change is Lukas\' answer, and the lead reports back as usual',async t=>{
 const k=await klimafinder(t,{reviewer:false});
 const code=await k.codeRun();
 const run=JSON.parse(k.app.db.prepare('SELECT payload FROM jobs WHERE id=?').get(code.id).payload).agent.run;
 k.app.db.prepare("INSERT INTO workspace_meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run('room:v1:chain-state:'+run,JSON.stringify({limit:6,stopped:false,handedBy:k.lead.id}));
 await k.report(code,{ok:true,result:{output:'Im Footer stehen zwei Texte, einer im `site/footer.html` und einer hinter dem Proxy-Hinweis. Welchen soll ich ändern?',status:''}});
 const detail=await k.thread();
 assert.equal(detail.thread.at(-1).senderAgent,k.lukas);
 assert.equal(detail.thread.at(-1).body,'Ich habe nichts geändert.\n\nIm Footer stehen zwei Texte, einer im site/footer.html und einer hinter dem Proxy-Hinweis. Welchen soll ich ändern?');
 assert.equal(detail.lastFailure,null);
 const back=(await k.post('/api/agent-worker/claim',{},k.w)).data.job;
 assert.deepEqual([back.agent,back.followUp],[k.lead.id,true],'the lead reports back');
 await k.finish(back);
});

test('expired sign-in for coding: Studio tells the person how to fix it, then "Nochmal"',async t=>{
 const k=await klimafinder(t);
 const code=await k.codeRun();
 await k.report(code,{heartbeat:true,events:[{seq:1,type:'error',text:'unexpected status 401 Unauthorized: token expired (https://chatgpt.com/backend-api/codex/responses)'}]});
 await k.report(code,{ok:true,result:{output:'',status:''}});
 const detail=await k.thread();
 assert.deepEqual([detail.thread.at(-1).kind,detail.thread.at(-1).body],['system',AUTH_LINE]);
 assert.equal(AUTH_LINE,'Deine ChatGPT-Anmeldung fürs Programmieren ist abgelaufen. Bitte neu verbinden (Mein Konto → KI-Zugänge), dann „Nochmal“.');
 assert.deepEqual([detail.lastFailure.technical,detail.lastFailure.auth],[true,true]);
 const step=taskNextStep({kind:'code',status:'doing',own:true,assigned:true,person:'Alice',cancelled:false,blocked:'',ready:false,requiresReview:true,hasCopy:true,hasWorkshop:true,
  failure:{action:'codex',text:'',detail:'',mine:true,technical:true,auth:true,agent:'Lukas'}});
 assert.deepEqual([step.text,step.action,step.label],[AUTH_LINE,'rerun','Nochmal']);
 assert.equal((await k.post('/api/agent-worker/claim',{},k.w)).data.job,null,'nobody reviews');
});

test('raw words of a code run only for its person and the owner of Studio',async t=>{
 const k=await klimafinder(t,{members:true}),bob=k.bob;
 const code=await k.codeRun();
 await k.report(code,{heartbeat:true,events:[{seq:1,type:'command',text:'git status\nfailed\nfatal: not a git repository: /srv/secret/path/.git'}]});
 await k.report(code,{ok:false,result:{error:'spawn /srv/secret/path/codex ENOENT'}});
 const as=async cookie=>{const r=await fetch(k.host+'/api/development/job?id='+code.id,{headers:{Cookie:cookie}});return {status:r.status,data:await r.json()};};
 const owner=await as(k.alice.cookie);
 assert.match(owner.data.job.result.error,/secret/,'the owner of Studio (and the run\'s person) sees it');
 const other=await as(bob.cookie);
 assert.equal(other.status,200,JSON.stringify(other.data));
 assert.ok(!JSON.stringify(other.data.job.result??{}).includes('secret'),'another project member does not');
 const events=await fetch(k.host+'/api/development/events?job='+code.id,{headers:{Cookie:bob.cookie}}).then(r=>r.json());
 assert.deepEqual(events.events,[],'no error lines or command output for others');
 const own=await fetch(k.host+'/api/development/events?job='+code.id,{headers:{Cookie:k.alice.cookie}}).then(r=>r.json());
 assert.match(own.events[0].text,/secret/);
});
