import {randomUUID} from 'node:crypto';
import {reviewState} from './reviews.mjs';
import {selfApproval,can} from './project-roles.mjs';

// Versioned domain records reuse the existing persistence contract. All reads and
// transitions live here; UI and legacy endpoints must use the same rules.
export const teamError=(status,message)=>Object.assign(new Error(message),{status});
export function metadata(db,key,fallback=null){const r=db.prepare('SELECT value FROM workspace_meta WHERE key=?').get(key);return r?JSON.parse(r.value):fallback;}
export function storeMetadata(db,key,value){db.prepare('INSERT INTO workspace_meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key,JSON.stringify(value));}
// The project history keeps milestones and real work. Background jobs (reading, listing,
// copying, setup checks) stay in the task's job log; older stored entries are filtered out.
export const jobEventLabels={submit:'Code zur Prüfung geteilt','save-file':'Datei gespeichert','create-file':'Datei erstellt',review:'Prüfstand erstellt',check:'Tests abgeschlossen',preview:'Vorschau erstellt',codex:'KI-Bearbeitung abgeschlossen'};
export const quietJobActions=['inspect','prepare','status','files','read-file','deploy-key','worktree','codex-account'];
export function teamEvent(db,{actor,project,task=null,kind,body}){
 const value={id:randomUUID(),actor,project,task,kind,body,created:Date.now()};
 storeMetadata(db,'team:v1:event:'+value.id,value);return value;
}
// Reading files in a task copy keeps the task kind; only work that can change the copy
// (queued, running or finished, also interrupted) makes it a code task with code gates.
const changingActions=['save-file','create-file','codex','review','submit'];
export function hasCodeChanges(db,task){
 return !!db.prepare(`SELECT j.id FROM jobs j JOIN workspaces w ON w.job=json_extract(j.payload,'$.worktree')
 WHERE w.task=? AND j.action IN (${changingActions.map(()=>'?').join(',')}) AND j.status!='cancelled'
 AND NOT (j.action IN ('save-file','create-file') AND j.status='failed') LIMIT 1`).get(task.id,...changingActions);
}
export function taskContract(db,task){
 const saved=metadata(db,'team:v1:task:'+task.id,{});
 return {criteria:'',requiresReview:false,blocked:'',cancelled:false,revision:0,...saved,kind:hasCodeChanges(db,task)?'code':saved.kind??'general'};
}
export function latestCodeResult(db,task){
 const job=db.prepare(`SELECT j.* FROM jobs j JOIN workspaces w ON w.job=json_extract(j.payload,'$.worktree')
 WHERE w.task=? AND j.action IN ('review','submit') AND j.status='completed' ORDER BY j.created DESC,j.rowid DESC LIMIT 1`).get(task.id);
 if(!job)return null;
 const result=JSON.parse(job.result??'{}'),payload=JSON.parse(job.payload);
 const integration=db.prepare("SELECT * FROM jobs WHERE action='integrate' AND status='completed' AND json_extract(payload,'$.reviewJob')=? ORDER BY created DESC,rowid DESC LIMIT 1").get(job.id);
 const changed=!!db.prepare("SELECT id FROM jobs WHERE json_extract(payload,'$.worktree')=? AND rowid>(SELECT rowid FROM jobs WHERE id=?) AND action IN ('save-file','create-file','codex') AND status IN ('running','completed','interrupted','cancelling') LIMIT 1").get(payload.worktree,job.id);
 return {id:job.id,owner:job.owner,commit:result.commit,branch:result.branch,created:job.created,shared:job.action==='submit'&&result.published===true,state:reviewState(db,job),integrated:!!integration||result.githubMerged===true,changedAfter:changed,workflow:result.workflow??'direct',contractRevision:payload.contractRevision??0};
}
export function latestGeneralResult(db,task){return metadata(db,'team:v1:result:'+task.id);}
/** A general result's approval as it counts now: the author's own vote only while they may approve alone (a second
 * approver who joined since then must decide), others only while they may review. Same rule as for code. */
function currentGeneralResult(db,task,result){
 if(!result||!task.project)return result;
 const person=id=>db.prepare('SELECT id,role FROM members WHERE id=?').get(id),own=selfApproval(db,result.owner,task.project);
 const latest=new Map();for(const vote of [...(result.votes??[])].reverse())if(vote.decision!=='comment'&&!latest.has(vote.reviewer)&&(vote.reviewer===result.owner?own:can(db,person(vote.reviewer),task.project,'review')))latest.set(vote.reviewer,vote.decision);
 const decisions=[...latest.values()],state=decisions.includes('changes')?'changes_requested':decisions.includes('approved')?'approved':result.state==='accepted'?'accepted':'pending';
 return state===result.state?result:{...result,state};
}
export function completion(db,task){
 const contract=taskContract(db,task),result=contract.kind==='code'?latestCodeResult(db,task):currentGeneralResult(db,task,latestGeneralResult(db,task));
 const missing=[];
 if(contract.cancelled)missing.push('Diese Aufgabe wurde abgebrochen.');
 if(contract.blocked)missing.push('Blockierung zuerst klären: '+contract.blocked);
 if(contract.kind==='code'){
  if(!result)missing.push('Ein getesteter Prüfstand fehlt.');
  else{
   if(!result.shared)missing.push('Der Code ist noch nicht als Branch mit dem Team geteilt.');
   if(result.state!=='approved')missing.push('Die Freigabe fehlt.');
   if(!result.integrated)missing.push('Der freigegebene Stand ist noch nicht zusammengeführt.');
   if(result.changedAfter)missing.push('Nach dem Prüfstand wurde weitergearbeitet. Einen neuen Stand einreichen.');
   if(result.contractRevision!==contract.revision)missing.push('Die Abschlussbedingungen wurden geändert. Einen neuen Prüfstand erstellen.');
  }
 }else if(!result)missing.push('Das erreichte Ergebnis bitte zuerst festhalten.');
 else{
  if(result.contractRevision!==contract.revision)missing.push('Das Ergebnis gehört zu früheren Abschlussbedingungen. Erneut einreichen.');
  if(contract.requiresReview&&result.state!=='approved')missing.push('Die Freigabe fehlt.');
 }
 return {ready:missing.length===0,missing,result};
}
export function assertTaskStatus(db,task,status,actor){
 const contract=taskContract(db,task);
 if(contract.cancelled)throw teamError(409,'Abgebrochene Aufgabe zuerst wieder öffnen.');
 if(status==='done'){
  const gate=completion(db,task);if(!gate.ready)throw teamError(409,gate.missing.join(' '));
 }
 if(status==='review'){
  const result=contract.kind==='code'?latestCodeResult(db,task):latestGeneralResult(db,task);
  if(!result||(contract.kind==='code'&&!result.shared))throw teamError(409,'Zuerst ein Ergebnis mit dem Team zur Prüfung teilen.');
 }
 if(task.assignee&&task.assignee!==actor&&status!=='review')throw teamError(403,'Statusänderungen stimmen wir mit der verantwortlichen Person ab. Aufgabe bei Bedarf ausdrücklich übernehmen.');
}
/** An agent working in a task's conversation right now (waiting in line or running), or null. */
export function agentRunOf(db,task){
 if(!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='agent_runs'").get())return null;
 return db.prepare(`SELECT r.agent,r.status FROM agent_runs r JOIN workspace_meta x ON x.key='room:v1:message:'||r.source_message
  WHERE r.project=? AND r.status IN ('queued','running','cancelling') AND json_extract(x.value,'$.topicTask')=? ORDER BY r.created DESC LIMIT 1`).get(task.project,task.id)??null;
}
export function taskView(db,task){
 const contract=taskContract(db,task),gate=completion(db,task);
 // Live is confirmed per taken-over change; a newer change needs its own confirmation.
 const live=metadata(db,'team:v1:live:'+task.id,null);
 const confirmed=live&&gate.result&&live.result===gate.result.id?{by:live.by,at:live.at}:null;
 const awaitingLive=contract.kind==='code'&&!!gate.result?.integrated&&metadata(db,'room:v1:project:'+task.project,{}).live==='manual'&&!confirmed;
 // The colleague the lead named for this task (also while he cannot start yet), and who works on it right now.
 const intended=metadata(db,'room:v1:task-who:'+task.id,null)?.agent??null;
 return {...task,contract,completion:gate,live:confirmed,awaitingLive,intended,agentRun:agentRunOf(db,task)};
}
export function invalidateTaskResult(db,task){
 if(task.status==='review'||task.status==='done')db.prepare("UPDATE tasks SET status='doing' WHERE id=?").run(task.id);
}
