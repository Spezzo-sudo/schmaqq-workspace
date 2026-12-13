import test from 'node:test';
import assert from 'node:assert/strict';
import {codeInstruction,codePrompt,plainReport,REPORT_RULE} from './agent-code.mjs';
import {klimafinder} from './team-fixture-test-support.mjs';

// The code report people read is two or three plain sentences: what changed, what was checked, what to do now
// (13.12.2026). Before, it was the code run's raw final message, with developer words.

test('plain report: Codex is asked last for three plain sentences without developer words',()=>{
 const prompt=codePrompt({task:{title:'Footer',description:''},contract:{criteria:''},agent:{name:'Lukas'},instruction:'Ändere den Footer-Text.'});
 assert.ok(prompt.endsWith('Ändere den Footer-Text.\n\n'+REPORT_RULE));
 assert.match(REPORT_RULE,/^Schreib zum Schluss für Nicht-Entwickler in höchstens drei Sätzen: was du geändert hast[^.]*, was du geprüft hast und was die Person jetzt tun kann\. Keine Fachwörter wie Commit, Branch, Diff, Git/);
 // "Nochmal" for an older run reads the order back from the handover package, without the report rule.
 const none={prepare:()=>({get:()=>undefined})};
 assert.equal(codeInstruction(none,{id:'x',payload:JSON.stringify({prompt})}),'Ändere den Footer-Text.');
});

test('plain report: sentences with developer words stay with the job, at most three sentences reach people',()=>{
 assert.equal(plainReport('Ich habe den Footer-Text in site/footer.html geändert. Den Commit habe ich nicht gemacht. Die Seite zeigt den neuen Text. Du kannst es jetzt unter „Anschauen“ ansehen. Noch ein Satz.'),
  'Ich habe den Footer-Text in site/footer.html geändert. Die Seite zeigt den neuen Text. Du kannst es jetzt unter „Anschauen“ ansehen.');
 assert.equal(plainReport(''),'');
});

test('plain report: file names in backticks stay, only exact developer words count, a reason is never lost',()=>{
 assert.equal(plainReport('Ich habe `site/footer.html` geändert. Die Differenz zur Branche ist klein.'),
  'Ich habe site/footer.html geändert. Die Differenz zur Branche ist klein.','backticks go, names stay; Differenz and Branche are plain German');
 // Filtering would leave nothing: the first two sentences stay, with the words softened.
 assert.equal(plainReport('Siehe `git diff`. Branch ist sauber. Noch ein Satz mit Commit.'),'Siehe Versionsverwaltung Änderung. Stand ist sauber.');
 // A run that changed nothing: its reason is kept, softened, never dropped.
 assert.equal(plainReport('Die .git-Datei fehlt, deshalb nichts geändert. Bitte sag mir, welchen Footer du meinst.',{keepReason:true}),
  'Die Versionsverwaltung-Datei fehlt, deshalb nichts geändert. Bitte sag mir, welchen Footer du meinst.');
 assert.equal(plainReport('Der Text stand schon so da.',{keepReason:true}),'Der Text stand schon so da.');
});

test('plain report: the task shows the plain words, the job keeps the full text',async t=>{
 const k=await klimafinder(t);
 const code=await k.codeRun();
 const raw='Ich habe den Footer-Text in site/footer.html geändert. Der Diff ist klein, kein Commit. Ich habe die Seite im Browser geprüft. Du kannst es dir jetzt ansehen.';
 await k.report(code,{ok:true,result:{output:raw,status:' M site/footer.html',diff:'d',branch:'x'}});
 const report=(await k.thread()).thread.filter(m=>m.senderAgent===k.lukas).at(-1).body;
 assert.equal(report,'Fertig mit „Footer-Text ändern“.\n\nIch habe den Footer-Text in site/footer.html geändert. Ich habe die Seite im Browser geprüft. Du kannst es dir jetzt ansehen.\n\nGeändert: site/footer.html\n\n@Frau Kern bitte prüf die Änderung.');
 assert.equal(JSON.parse(k.app.db.prepare('SELECT result FROM jobs WHERE id=?').get(code.id).result).output,raw,'the full text stays with the job');
 const review=(await k.post('/api/agent-worker/claim',{},k.w)).data.job;await k.finish(review);
});
