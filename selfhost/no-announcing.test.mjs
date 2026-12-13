import test from 'node:test';
import assert from 'node:assert/strict';
import {klimafinder} from './team-fixture-test-support.mjs';
import {CODING_LINE} from './agent-run-http.mjs';
import {taskNextStep} from '../studio/ui/next-step.ts';
import {runLine} from '../studio/ui/model.ts';

// No announcing before results (13.12.2026). In the first real test Lukas wrote "Die Änderung läuft jetzt in deiner
// Arbeitskopie … Du prüfst das Ergebnis unter „Anschauen“" before anything had happened.

const promise='Die Änderung läuft jetzt in deiner Arbeitskopie. Du prüfst das Ergebnis unter „Anschauen“, Lukas prüft es auch.';

test('no announcing: an answer that started a code run is replaced by one neutral sentence; the code report is the message',async t=>{
 const k=await klimafinder(t);
 const code=await k.codeRun('Ändere den Footer-Text.',promise);
 let thread=(await k.thread()).thread;
 const lukas=thread.filter(m=>m.senderAgent===k.lukas);
 assert.deepEqual(lukas.map(m=>m.body),[CODING_LINE],'the model cannot promise results');
 assert.equal(CODING_LINE,'Ich setze das jetzt um.');
 // While the code run waits or runs, "Jetzt" says who programs.
 const detail=await k.thread();
 assert.equal(detail.activeJobs.find(j=>j.action==='codex')?.agentName,'Lukas');
 await k.report(code,{ok:true,result:{output:'Ich habe den Text im Footer geändert und die Seite geprüft.',status:' M site/footer.html',diff:'d',branch:'x'}});
 thread=(await k.thread()).thread;
 assert.match(thread.filter(m=>m.senderAgent===k.lukas).at(-1).body,/^Fertig mit „Footer-Text ändern“\.\n\nIch habe den Text im Footer geändert/);
 const review=(await k.post('/api/agent-worker/claim',{},k.w)).data.job;await k.finish(review,'Passt.');
 // An answer without a code run stays the colleague's own words.
 const job=await k.ask(k.lukas,'Lukas','Was hast du geändert?');
 assert.ok(!job.toolPolicy.tools.find(tool=>tool.id==='code.change')?.guidance.includes('Arbeitskopie'));
 assert.match(job.toolPolicy.tools.find(tool=>tool.id==='code.change').guidance,/Antworte danach nur mit dem einen Satz „Ich setze das jetzt um\.“/);
 await k.finish(job,'Nur den Footer-Text.');
 assert.equal((await k.thread()).thread.at(-1).body,'Nur den Footer-Text.');
});

test('no announcing: "Jetzt" and the run line say "<Name> programmiert …"',()=>{
 const step=taskNextStep({kind:'code',status:'doing',own:true,assigned:true,person:'Alice',cancelled:false,blocked:'',ready:false,requiresReview:true,hasCopy:true,hasWorkshop:true,activeJob:'codex',activeAgent:'Lukas'});
 assert.deepEqual([step.waiting,step.text],[true,'Lukas programmiert … Was herauskommt, steht danach im Gespräch.']);
 const other=taskNextStep({kind:'code',status:'doing',own:true,assigned:true,person:'Alice',cancelled:false,blocked:'',ready:false,requiresReview:true,hasCopy:true,hasWorkshop:true,activeJob:'submit'});
 assert.match(other.text,/zur Freigabe gegeben/);
 const now=Date.now();
 const line=runLine({status:'running',started:now-3000,steps:[{tool:'code.change',at:now}]},'Lukas',now);
 assert.match(line.text,/^Lukas programmiert/);
});
