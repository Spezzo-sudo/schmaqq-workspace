import {completion,metadata,taskContract} from './team-model.mjs';
import {canCode,canLead,canResearch,canReview,jobKey,jobTitle} from './agent-roles.mjs';

// The "Lagebild" (13.12.2026): what every agent knows about its mission and its part in the whole, computed by Studio
// from facts, never by a model. In the first real test the agents did not know who reviews, that a code run is started
// by a person, or that a failing server is not team work. The worker puts this block into the trusted part of the
// prompt, before all data; names, title and goal are written by people and are cleaned there like any other text.

const line=(text,n)=>String(text??'').replace(/\s+/g,' ').trim().slice(0,n);

/** Files a finished code run left changed in the copy (the runner reports the short status after the run). */
export function changedFiles(result){
 return String(result?.status??'').split('\n').map(row=>row.slice(3).trim()).filter(Boolean);
}

/** The latest code run of a task's working copies, or null. */
export function latestCodeJob(db,taskId){
 return db.prepare(`SELECT j.* FROM jobs j JOIN workspaces w ON w.job=json_extract(j.payload,'$.worktree')
  WHERE w.task=? AND w.archived=0 AND j.action='codex' ORDER BY j.created DESC,j.rowid DESC LIMIT 1`).get(taskId)??null;
}

/** A code run that could not run for technical reasons (Studio's problem, not the team's): marked when reported. */
export function technicalCodeFailure(db,job){
 if(!job)return false;
 if(['failed','interrupted'].includes(job.status))return true;
 return job.status==='completed'&&!!metadata(db,'room:v1:code-failed:'+job.id);
}

/** The reviewer's last verdict in the task after a point in time: 'fits', 'changes' or null. */
function verdictAfter(db,task,reviewers,since){
 if(!reviewers.length)return null;
 const row=db.prepare(`SELECT m.body FROM messages m JOIN workspace_meta x ON x.key='room:v1:message:'||m.id
  WHERE m.channel=? AND json_extract(x.value,'$.topicTask')=? AND json_extract(x.value,'$.senderAgent') IN (SELECT value FROM json_each(?))
   AND m.created>=? ORDER BY m.created DESC,m.rowid DESC LIMIT 1`).get(task.project,task.id,JSON.stringify(reviewers),since);
 if(!row)return null;
 if(/bitte\s+ändern/i.test(row.body))return 'changes';
 return /\bpasst\b/i.test(row.body)?'fits':null;
}

/**
 * Where a task stands, from the server's own records: key and one sentence for the agents.
 * Keys: done, cancelled, open, coding, technical, no-change, change-ready, review-fits, review-changes, submitted,
 * approved, changes-requested, taken-over (code); result-pending, result-approved, result-changes (general).
 */
export function taskStage(db,task,team=[]){
 const contract=taskContract(db,task);
 if(task.status==='done')return {key:'done',text:'Erledigt.'};
 if(contract.cancelled)return {key:'cancelled',text:'Abgebrochen.'};
 const r=completion(db,task).result;
 if(contract.kind!=='code'){
  if(!r)return {key:'open',text:'Offen: noch kein Ergebnis festgehalten.'};
  if(r.state==='approved'||r.state==='accepted')return {key:'result-approved',text:'Ein Ergebnis ist festgehalten und angenommen.'};
  if(r.state==='changes_requested')return {key:'result-changes',text:'Am festgehaltenen Ergebnis wurden Änderungen gewünscht.'};
  return {key:'result-pending',text:'Ein Ergebnis ist festgehalten und wartet darauf, dass eine Person es anschaut.'};
 }
 const job=latestCodeJob(db,task.id);
 const preparing=db.prepare(`SELECT 1 FROM jobs j JOIN workspaces w ON w.job=j.id WHERE w.task=? AND w.archived=0 AND j.action='prepare' AND j.status IN ('queued','running') LIMIT 1`).get(task.id);
 if(job&&['queued','running','cancelling'].includes(job.status)||preparing&&job?.status==='queued')return {key:'coding',text:'Ein Programmierlauf läuft gerade oder wartet darauf, dass er drankommt.'};
 // A change the person handed in after the last code run decides; otherwise the last code run does.
 if(r&&(!job||r.created>=job.created)){
  if(r.integrated)return {key:'taken-over',text:'Die Änderung ist freigegeben und übernommen.'};
  if(r.state==='approved')return {key:'approved',text:'Die Änderung ist freigegeben; die Person übernimmt sie.'};
  if(r.state==='changes_requested')return {key:'changes-requested',text:'Bei der Freigabe wurden Änderungen gewünscht.'};
  if(r.shared)return {key:'submitted',text:'Die Änderung ist zur Freigabe gegeben; eine Person schaut sie an.'};
 }
 if(!job)return {key:'open',text:'Offen: noch keine Änderung.'};
 if(technicalCodeFailure(db,job))return {key:'technical',text:'Der letzte Programmierlauf ist aus technischen Gründen gescheitert (ein Fehler von Studio, nicht des Teams).'};
 if(job.status==='cancelled')return {key:'open',text:'Der letzte Programmierlauf wurde abgebrochen; noch keine fertige Änderung.'};
 let result={};try{result=JSON.parse(job.result??'{}')??{};}catch{/* unreadable result */}
 const files=changedFiles(result);
 if(!files.length)return {key:'no-change',text:'Der letzte Programmierlauf hat nichts geändert.'};
 const count=files.length===1?'1 Datei':files.length+' Dateien';
 const verdict=verdictAfter(db,task,team.filter(canReview).map(a=>a.id),job.created);
 if(verdict==='fits')return {key:'review-fits',files:files.length,text:`Eine Änderung liegt vor (${count}); die Prüfung sagt „passt“. Die Person gibt sie frei und übernimmt sie.`};
 if(verdict==='changes')return {key:'review-changes',files:files.length,text:`Eine Änderung liegt vor (${count}); die Prüfung sagt „bitte ändern“.`};
 return {key:'change-ready',files:files.length,text:`Eine Änderung liegt vor (${count}) und wartet auf die Prüfung.`};
}

const TECHNICAL='Ein technischer Fehler, kein Auftrag: sag höchstens, dass die Person „Nochmal“ drücken kann.';

/** One sentence: what this agent does now, by its job and the task's stage. */
export function roleNow({agent,stage=null,task=null,kind=null,followUp=false,team=[]}){
 if(stage?.key==='technical')return TECHNICAL;
 const reviewer=team.find(a=>canReview(a));
 if(canLead(agent)||agent?.lead){
  if(followUp)return 'Sag der Person kurz, was herauskam und was sie jetzt tun kann.';
  const hire=reviewer?'':' Im Team fehlt die Prüfung: steht Codearbeit an, schlag einmal vor, jemanden für Prüfung einzustellen.';
  return (task?'Ordne die Aufgabe ein und schlag vor, wer aus dem Team sie übernimmt; du arbeitest nicht selbst daran.'
   :'Hör zu, ordne ein und schlag bei Bedarf Aufgaben und Kollegen vor.')+hire;
 }
 const job=jobKey(agent?.role);
 if(canCode(agent)||job==='developer'){
  if(!task||kind!=='code')return 'Beantworte die Frage mit einer konkreten technischen Einschätzung; Code änderst du nur in einer Code-Aufgabe.';
  if(stage?.key==='coding')return 'Ein Programmierlauf läuft schon; starte keinen zweiten und versprich kein Ergebnis.';
  if(['review-changes','changes-requested'].includes(stage?.key))return 'Setze die gewünschten Änderungen um; Studio startet dafür einen Programmierlauf.';
  if(['change-ready','review-fits','submitted','approved','taken-over'].includes(stage?.key))
   return 'Die Änderung liegt vor; prüfen tut '+(reviewer?'die Prüfung':'die Person')+', nicht du. Ändere nur, wenn die Person es ausdrücklich will.';
  return 'Setze die Aufgabe um; Studio startet dafür einen Programmierlauf.';
 }
 if(canReview(agent)||job==='reviewer'){
  if(stage?.key==='change-ready')return 'Prüfe die vorliegende Änderung und urteile „passt“ oder „bitte ändern“.';
  if(task&&kind==='code'&&!['review-fits','review-changes','submitted'].includes(stage?.key))return 'Gerade liegt keine neue Änderung zur Prüfung vor; sag das kurz.';
  return 'Prüfe, was vorliegt, und urteile „passt“ oder „bitte ändern“.';
 }
 if(canResearch(agent)||job==='researcher')return 'Liefere die Antwort mit Quellen direkt in deiner Antwort.';
 if(agent?.role==='creative')return 'Liefere deinen Entwurf direkt in deiner Antwort.';
 return 'Antworte kurz und hilfreich im Gespräch.';
}

/** How this team works: fixed sentences by job title only; names are people's text and stay among the data. */
export function teamWay(team=[]){
 const reviewer=team.find(a=>canReview(a));
 return [
  'Menschen nennen die Ziele und entscheiden.',
  'Die Leitung plant, schlägt Aufgaben und Kollegen vor; sie programmiert und recherchiert nie selbst.',
  'Die Entwicklung ändert Code nur in einem Programmierlauf, den eine Person gestartet hat.',
  reviewer?'Die Prüfung prüft jede Änderung automatisch nach dem Programmierlauf; die Entwicklung prüft nie ihre eigene Änderung.'
   :'Eine Prüfung gibt es im Team noch nicht: die Person prüft jede Änderung selbst; die Entwicklung prüft nie ihre eigene Änderung.',
  'Eine Person gibt die Änderung frei und übernimmt sie.',
  'Nur Menschen stellen etwas online.',
  'Technische Fehler von Studio meldet Studio selbst; sie sind nie eine Aufgabe für das Team.'
 ];
}

/**
 * The whole situation picture for one agent run: mission, how the team works, who is who, where the task stands and
 * what this agent does now. `project` is the project row, `task` the task row (or null), `team` the active agents.
 */
export function situation(db,{project,task=null,agent,team=[],followUp=false}){
 const kind=task?taskContract(db,task).kind:null;
 const stage=task?taskStage(db,task,team):null;
 return {
  mission:{title:line(project?.title,160),goal:line(project?.description,400)},
  way:teamWay(team),
  // Trusted, Studio's own words: which jobs the team has. Names, title and goal go to the data part (review, 13.12.2026).
  jobs:[...new Set(team.map(jobTitle))],
  team:team.slice(0,20).map(a=>({name:line(a.name,60),job:jobTitle(a)})),
  ...(task?{task:{title:line(task.title,160),stage:stage.key,text:stage.text}}:{}),
  role:roleNow({agent,stage,task,kind,followUp,team})
 };
}
