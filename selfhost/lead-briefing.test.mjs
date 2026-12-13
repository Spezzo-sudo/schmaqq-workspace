import test from 'node:test';
import assert from 'node:assert/strict';
import {briefingOf,jobTitle,HIRABLE} from './agent-roles.mjs';
import {jobOf} from '../studio/ui/model.ts';
import {klimafinder} from './team-fixture-test-support.mjs';

// The lead's briefing (13.12.2026). In the first real test Herr Grau wrote "Developer" and "Lukas übernimmt die
// Änderung und prüft das Ergebnis", although reviewing is Frau Kern's job.

test('lead briefing: German job names, reviewing is never the developer\'s, hire Prüfung once when it is missing',()=>{
 const never=briefingOf({lead:true}).never;
 assert.match(never,/nur mit ihren deutschen Namen: Leitung, Entwicklung, Recherche, Prüfung, Gestaltung und Text; nie „Developer“/);
 assert.match(never,/Prüfen ist nie Sache der Entwicklung/);
 assert.match(never,/fehlt die Prüfung im Team, schlägst du einmal vor, jemanden für Prüfung einzustellen/);
 assert.match(briefingOf({role:'developer'}).never,/Du prüfst und gibst deine eigene Änderung nicht frei/);
 // Studio's job titles are the app's, for every role.
 for(const role of [...Object.keys(HIRABLE),'frontend','debugger','strategy','security','support','coordinator'])for(const lead of [false,true])
  assert.equal(jobTitle({role,lead}),jobOf({role,lead}).title,role+lead);
});

test('lead briefing: the task proposal guidance never has the developer review, and the lead learns who reviews',async t=>{
 const k=await klimafinder(t,{reviewer:false});
 const job=await k.ask(k.lead.id,'Herr Grau','Der Footer-Text soll anders lauten.');
 const propose=job.toolPolicy.tools.find(tool=>tool.id==='task.propose');
 assert.match(propose.guidance,/Sag nicht, dass es sein Ergebnis selbst prüft: prüfen tut die Prüfung im Team oder die Person\./);
 assert.ok(job.toolPolicy.allowed.includes('team.hire'),'he can propose the hire');
 assert.match(job.situation.role,/schlag einmal vor, jemanden für Prüfung einzustellen/);
 assert.ok(!/Developer|developer/.test(JSON.stringify(job.situation)+job.context),'no English job names in what he reads about the team');
 await k.finish(job);
});
