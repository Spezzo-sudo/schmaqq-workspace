import test from 'node:test';
import assert from 'node:assert/strict';
import {taskNextStep} from '../studio/ui/next-step.ts';

const base={kind:'code',status:'doing',own:true,assigned:true,person:'Markus',cancelled:false,blocked:'',ready:false,requiresReview:true,result:null,hasCopy:true,hasWorkshop:true};
const step=change=>taskNextStep({...base,...change});

test('a code task names exactly one next step along the whole way',()=>{
 assert.equal(step({assigned:false}).action,'claim');
 assert.equal(step({status:'todo'}).action,'start');
 assert.equal(step({hasWorkshop:false}).action,'setup');
 assert.equal(step({hasCopy:false}).action,'edit');
 assert.deepEqual(step({}),{text:'Es gibt eine Änderung. Schau sie an und gib sie frei.',action:'submit',label:'Ansehen'});
 const running=step({activeJob:'submit'});assert.equal(running.waiting,true);assert.equal(running.action,undefined);assert.match(running.text,/ein paar Minuten/);
 assert.equal(step({result:{shared:true,state:'pending',mine:true}}).action,undefined,'own change waits for someone else');
 assert.equal(step({own:false,result:{shared:true,state:'pending',mine:false}}).action,'look');
 assert.equal(step({result:{shared:true,state:'pending',stale:true,mine:true}}).action,'resubmit');
 assert.equal(step({own:false,result:{shared:true,state:'pending',stale:true,mine:false}}).action,undefined);
 assert.equal(step({result:{shared:true,state:'changes_requested',mine:true}}).action,'look');
 assert.equal(step({result:{shared:true,state:'approved',mine:true}}).action,'integrate','without GitHub the author takes the change over');
 assert.equal(step({result:{shared:true,state:'approved',mine:true,automatic:true}}).action,'integrate','with GitHub, too, approval only approves; the author merges');
 assert.equal(step({own:false,isAdmin:true,result:{shared:true,state:'approved',mine:false}}).action,'integrate','the project admin may merge as well');
 const dropped=step({result:{shared:true,state:'pending',mine:true,dropped:['Markus']}});assert.match(dropped.text,/Freigabe von Markus zählt nicht mehr/);assert.equal(dropped.action,undefined);
 assert.equal(step({own:false,result:{shared:true,state:'approved',mine:false}}).action,undefined);
 assert.equal(step({ready:true}).action,'finish');
 assert.equal(step({status:'done'}).action,'reopen');
 assert.equal(step({status:'done',own:false}).action,undefined);
 assert.equal(step({cancelled:true}).action,undefined);
 assert.equal(step({blocked:'Warte auf Vermieter'}).text,'Hängt fest: Warte auf Vermieter');
 assert.equal(step({own:false}).text,'Markus arbeitet daran.');
});

test('a general task asks for a written result and its approval',()=>{
 assert.equal(step({kind:'general'}).action,'result');
 assert.equal(step({kind:'general',result:{state:'pending',mine:true}}).action,undefined);
 assert.equal(step({kind:'general',own:false,result:{state:'pending',mine:false}}).action,'look');
 assert.equal(step({kind:'general',result:{state:'changes_requested',mine:true}}).action,'result');
});

test('next steps speak everyday language',()=>{
 const inputs=[{},{assigned:false},{status:'todo'},{hasWorkshop:false},{hasCopy:false},{activeJob:'submit'},{activeJob:'integrate'},{activeJob:'check'},
  {result:{shared:true,state:'pending',mine:true}},{own:false,result:{shared:true,state:'pending',mine:false}},{result:{shared:true,state:'approved',mine:true}},
  {result:{shared:true,state:'pending',stale:true,mine:true}},{result:{shared:true,integrated:true,state:'approved',mine:true}},{ready:true},{status:'done'},
  {kind:'general'},{kind:'general',result:{state:'changes_requested',mine:true}}];
 for(const input of inputs){const s=step(input);
  assert.doesNotMatch(s.text+' '+(s.label??''),/\b(Commit|Branch|Repository|Prüfstand|Runner|Worker|Merge|Pull Request|PR|Git)\b/,s.text);}
});

import {taskSummary} from '../studio/ui/next-step.ts';
test('lists use one short status per task and sort it to the right person',()=>{
 const t=(change={})=>({status:'doing',assignee:'me',contract:{kind:'code',blocked:'',cancelled:false,requiresReview:true},completion:{ready:false,result:null},...change});
 const s=(task,me='me')=>taskSummary(task,me,id=>id==='me'?'Marco':'Markus');
 assert.deepEqual(s(t()),{text:'Du bist dran',mine:true,group:'mine'});
 assert.equal(s(t({status:'todo'})).text,'Du bist dran – noch nicht begonnen');
 assert.equal(s(t({assignee:null})).group,'open');
 assert.equal(s(t(),'other').text,'Marco ist dran');
 const shared={owner:'me',state:'pending',shared:true};
 assert.equal(s(t({status:'review',completion:{ready:false,result:shared}})).group,'others','own change waits for the other person');
 assert.deepEqual(s(t({status:'review',completion:{ready:false,result:shared}}),'other'),{text:'Bitte anschauen und freigeben',mine:true,group:'mine'});
 assert.equal(s(t({status:'review',completion:{ready:false,result:{...shared,state:'changes_requested'}}})).text,'Änderung gewünscht – bitte überarbeiten');
 assert.equal(s(t({completion:{ready:false,result:{...shared,state:'approved'}}})).text,'Freigegeben – bitte übernehmen');
 assert.equal(s(t({completion:{ready:false,result:{...shared,state:'approved',workflow:'pull-request'}}})).text,'Freigegeben – bitte übernehmen','GitHub projects merge by the same explicit step');
 assert.equal(s(t({completion:{ready:true,result:{...shared,state:'approved',integrated:true}}})).text,'Fertig – bitte abschliessen');
 assert.equal(s(t({contract:{kind:'code',blocked:'Warte',cancelled:false,requiresReview:true}})).text,'Hängt fest: Warte');
 assert.equal(s(t({status:'done'})).group,'done');
 const general=t({contract:{kind:'general',blocked:'',cancelled:false,requiresReview:true},completion:{ready:false,result:{owner:'me',state:'pending'}}});
 assert.equal(s(general,'other').text,'Bitte anschauen und freigeben');
});


import {taskStages} from '../studio/ui/next-step.ts';
test('the timeline shows the whole way and where the task stands',()=>{
 const base={kind:'code',status:'doing',requiresReview:true,cancelled:false,own:true,person:'Marco',result:null,liveMode:'manual',liveHow:'Marco startet Hermes.',live:false};
 const states=change=>taskStages({...base,...change}).map(s=>s.state).join(',');
 assert.deepEqual(taskStages(base).map(s=>s.label),['Ändern','Anschauen','Übernehmen','Online']);
 assert.equal(states({}),'now,next,next,next');
 assert.equal(states({result:{shared:true,state:'pending'}}),'done,now,next,next');
 assert.equal(states({result:{shared:true,state:'changes_requested'}}),'now,next,next,next','a wished change goes back to Ändern');
 assert.equal(states({result:{shared:true,state:'approved'}}),'done,done,now,next');
 assert.equal(states({status:'done',result:{shared:true,state:'approved',integrated:true}}),'done,done,done,now');
 assert.equal(states({status:'done',live:true,result:{shared:true,state:'approved',integrated:true}}),'done,done,done,done');
 assert.equal(states({liveMode:'merge',status:'done',result:{shared:true,state:'approved',integrated:true}}),'done,done,done,done');
 assert.match(taskStages(base)[3].detail,/Marco startet Hermes/);
 assert.equal(taskStages({...base,kind:'general'}).map(s=>s.label).join(','),'Erledigen,Anschauen,Fertig');
 assert.equal(taskStages({...base,kind:'general',requiresReview:false}).length,2);
});
test('a taken-over change that is not live yet asks for the live step',()=>{
 const s=taskNextStep({kind:'code',status:'done',own:false,assigned:true,person:'Markus',cancelled:false,blocked:'',ready:true,requiresReview:true,hasCopy:true,hasWorkshop:true,awaitingLive:true,liveHow:'Marco startet Hermes.'});
 assert.equal(s.action,'live');assert.match(s.text,/Marco startet Hermes/);
 assert.equal(taskSummary({status:'done',assignee:'me',awaitingLive:true,contract:{kind:'code',blocked:'',cancelled:false,requiresReview:true},completion:{ready:true,result:null}},'me',()=>'').text,'Übernommen – noch nicht online');
});

test('next step follows the project role: self approval in practice, no review button for viewers, setup waits for the admin',()=>{
 const general={kind:'general',status:'doing',own:true,assigned:true,person:'Analyse',cancelled:false,blocked:'',ready:false,requiresReview:true,hasCopy:false,hasWorkshop:true,result:{state:'pending',mine:true}};
 assert.equal(taskNextStep(general).action,undefined,'by default nobody approves their own result');
 assert.match(taskNextStep({...general,reviewers:'Marco'}).text,/Prüfen kann: Marco/);
 assert.equal(taskNextStep({...general,selfApprove:true}).action,'look','practice / "Admin darf allein freigeben"');
 const other={...general,own:false,result:{state:'pending',mine:false}};
 assert.equal(taskNextStep(other).action,'look');
 assert.equal(taskNextStep({...other,canReview:false}).action,undefined,'viewers get no review button');
 assert.equal(taskNextStep({...general,assigned:false,canDevelop:false}).action,undefined);
 const code={...general,kind:'code',result:null,hasWorkshop:false};
 assert.equal(taskNextStep({...code,isAdmin:true}).action,'setup');
 assert.equal(taskNextStep({...code,isAdmin:false}).action,undefined);
 assert.match(taskNextStep({...code,isAdmin:false}).text,/Projekt-Admin/);
});

test('a failed step stays the next step until it is retried, and an empty copy cannot be submitted',()=>{
 const failure={action:'submit',text:'Die Änderung konnte nicht zur Prüfung gegeben werden.',detail:'Gebaute Vorschau fehlt.',mine:true};
 const failed=step({failure});assert.equal(failed.action,'retry');assert.match(failed.text,/Gebaute Vorschau fehlt/);
 assert.equal(step({failure:{...failure,action:'integrate'}}).label,'Nochmal übernehmen');
 assert.equal(step({failure:{...failure,action:'create-file'}}).action,'edit');
 const other=step({own:false,failure:{...failure,mine:false}});assert.equal(other.action,undefined);assert.match(other.text,/Markus/);
 assert.equal(step({failure,activeJob:'submit'}).waiting,true,'running work wins over an old failure');
 const empty=step({hasChange:false});assert.equal(empty.action,'edit');assert.match(empty.text,/Beauftrage jemanden aus der Entwicklung/);
 assert.equal(step({hasChange:true}).action,'submit');
});

test('work queued behind another person on a shared Werkstatt says who is ahead',()=>{
 const queued=step({activeJob:'submit',activeBehind:'Markus'});
 assert.equal(queued.waiting,true);assert.match(queued.text,/Aufgabe von Markus/);assert.match(queued.text,/als Nächstes dran/);
});

test('a copy behind the shared state is brought up to date first, and a stale merge points there',()=>{
 const behind=step({behind:2});assert.equal(behind.action,'update');assert.match(behind.text,/2 neue Änderungen/);
 assert.equal(step({behind:1,result:{shared:true,state:'pending',stale:true,mine:true}}).action,'update');
 assert.equal(step({behind:3,result:{shared:true,state:'pending',mine:true}}).action,undefined,'a version waiting for review is not touched');
 assert.equal(step({behind:0}).action,'submit');
 const conflict=step({failure:{action:'integrate',text:'Die Änderung konnte nicht zusammengeführt werden.',detail:'Zusammenführen gestoppt: Der gemeinsame Stand hat sich inzwischen an denselben Stellen geändert (page.txt).',mine:true}});
 assert.equal(conflict.action,'update');
 const failedUpdate=step({failure:{action:'update',text:'Die Arbeitskopie konnte nicht auf den neuen Stand gebracht werden.',detail:'… page.txt …',mine:true}});
 assert.equal(failedUpdate.action,undefined);assert.match(failedUpdate.text,/page\.txt/);
});

test('ehrlich anzeigen (08.12.2026): one request per colleague, four groups, the approval step as the project has it',()=>{
 // A colleague already asked: no second "<Name> beauftragen".
 for(const change of [{assigned:false},{status:'todo'},{hasCopy:false}]){
  const s=step({...change,agentBusy:'Otto'});
  assert.equal(s.action,undefined);assert.equal(s.waiting,true);assert.match(s.text,/^Otto ist beauftragt/);
 }
 assert.equal(step({agentBusy:'Otto'}).action,'submit','a change to look at stays the next step');
 // Lists: a task nobody took is open; with a colleague working on it, it is running.
 const t={status:'doing',assignee:null,contract:{kind:'code',blocked:'',cancelled:false,requiresReview:true},completion:{ready:false,result:null}};
 assert.equal(taskSummary(t,'me',()=>'').group,'open');
 assert.deepEqual(taskSummary(t,'me',()=>'',{agent:'Otto'}),{text:'Otto ist dran',mine:false,group:'others'});
 // Timeline: who looks at it follows the project rule.
 const base={kind:'code',status:'doing',requiresReview:true,cancelled:false,own:true,person:'Marco',result:null,live:false};
 assert.match(taskStages(base)[1].detail,/^Jemand anderes/);
 assert.equal(taskStages({...base,selfApprove:true})[1].detail,'Du schaust es an und gibst frei');
 assert.equal(taskStages({...base,kind:'general',selfApprove:true})[1].detail,'Du schaust es an und gibst frei');
});

test('task list: a result waiting for approval is "Bei dir" only for someone who may approve',async()=>{
 const {taskSummary}=await import('../studio/ui/next-step.ts');
 const t={status:'review',assignee:'a',contract:{kind:'general',blocked:'',cancelled:false,requiresReview:true},completion:{ready:false,result:{owner:'a',state:'submitted',shared:true}}};
 assert.equal(taskSummary(t,'b',()=>'Anna').group,'mine');
 assert.deepEqual(taskSummary(t,'b',()=>'Anna',{canReview:false}),{text:'Wartet auf die Freigabe',mine:false,group:'others'});
});

test('the inbox keeps every assigned task and respects approval rights and blocks',async()=>{
 const {inboxTasks}=await import('../studio/ui/next-step.ts');
 const tasks=Array.from({length:20},(_,i)=>({id:String(i),project:'p',assignee:'me',status:'todo',contract:{kind:'general',requiresReview:true},completion:{ready:false,result:null}}));
 const inbox=(canReview=false)=>inboxTasks(tasks,'me',{p:{canReview,selfApprove:false}});
 assert.equal(inbox().waiting.length,20);
 tasks[0].contract.blocked='Zugang fehlt';
 tasks[1].assignee='other';
 tasks[1].completion.result={owner:'other',state:'pending'};
 assert.equal(inbox().waiting.length,18);
 assert.equal(inbox(true).waiting.length,19);
 assert.equal(inbox().blocked.length,1);
});

test('mobile progress counts tasks once and keeps outstanding online confirmations open',async()=>{
 const {projectProgress}=await import('../studio/ui/next-step.ts');
 const tasks=['done','todo','doing','todo','done','done'].map((status,i)=>({status,id:String(i),contract:{blocked:i===2?'Foto':'',cancelled:i===5},awaitingLive:i===4}));
 const s=projectProgress(tasks,{},new Set(['2','3']));
 assert.deepEqual([s.total,s.done.length,s.blocked.length,s.open.length,s.working.length],[5,1,1,2,1]);
 assert.equal(s.open[1].id,'4');
});
