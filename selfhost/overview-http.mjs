// The overview on Start ("Zentrale", owner 22.11.2026): what happens across all of one person's projects.
//
// One request for the whole page. It only counts and names what the person may already see elsewhere:
// projects they belong to, the group chats and the chats people made readable for the team. Private chats
// of others never show up, not even as "an agent is working" (that would tell who asked what).

import {taskJobState} from './collaboration.mjs';
import {can,selfApproval} from './project-roles.mjs';
import {hiddenPractice} from './practice.mjs';
import {agentsFor,proposalCard} from './room-http.mjs';
import {unansweredRequests} from './agent-run-store.mjs';
import {mayRead,privateScope} from './chat-scope.mjs';

const DAY = 24 * 3600 * 1000;
const fail = (status, message) => Object.assign(new Error(message), {status});
const json = text => { try { return JSON.parse(text ?? 'null'); } catch { return null; } };
const count = v => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

/** What Codex reported about the ChatGPT plan's limits at the end of a code run, cleaned for the app. */
export function limitsOf(value, at) {
 if (!value || typeof value !== 'object') return null;
 const window = w => w && typeof w === 'object' && Number.isFinite(w.used)
  ? {used: Math.max(0, Math.min(100, Math.round(w.used))), minutes: count(w.minutes) || null, resets: Number.isFinite(w.resets) ? w.resets : null}
  : null;
 const short = window(value.short), week = window(value.week);
 if (!short && !week && !value.reached) return null;
 return {short, week, reached: !!value.reached, at};
}

// The activity feed contains only structured task milestones. Never pass through event bodies.
function milestones(db,ids){
 const changes=[];
 const labels={integrated:'Übernommen','github-merge':'Übernommen',live:'Online bestätigt',
  result:'Ergebnis eingereicht',submit:'Zur Prüfung eingereicht',reopen:'Wieder geöffnet'};
 const rows=db.prepare(`SELECT e.value,t.title FROM workspace_meta e
  JOIN tasks t ON t.id=json_extract(e.value,'$.task') AND t.project=json_extract(e.value,'$.project')
  WHERE e.key LIKE 'team:v1:event:%' AND json_extract(e.value,'$.kind') IN
   ('integrated','github-merge','live','result','submit','reopen','review','vote','status','block')
  ORDER BY json_extract(e.value,'$.created') DESC,e.rowid DESC`);
 for(const row of rows.iterate()){
  const {id,actor,project,task,kind,created,body}=JSON.parse(row.value);
  if(!ids.has(project))continue;
  let label=labels[kind];
  if(kind==='status'&&body.startsWith('Status: done ·'))label='Abgeschlossen';
  if(kind==='block')label=body.startsWith('Blockierung geklärt')?'Blockierung gelöst':'Blockiert';
  if(kind==='review'||kind==='vote'){
   if(body.startsWith('Änderungen angefordert'))label='Änderungen gewünscht';
   if(body==='Prüfstand freigegeben'||body.startsWith('Ergebnis freigegeben:'))label='Freigegeben';
  }
  if(!label)continue;
  changes.push({id,actor,project,task,created,label,title:row.title});
  if(changes.length===101)break;
 }
 return changes;
}

export function overviewFor(db, member, now = Date.now()) {
 const projects = db.prepare("SELECT p.id,p.title FROM projects p WHERE NOT EXISTS (SELECT 1 FROM workspace_meta m WHERE m.key='room:v1:project:'||p.id AND json_extract(m.value,'$.archived')=1)").all()
  .filter(p => !hiddenPractice(db, p.id, member.id) && can(db, member, p.id, 'view'));
 const ids = new Set(projects.map(p => p.id));
 // Agent answers exist only where agents are set up.
 const answers = !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='agent_runs'").get();

 const rights=Object.fromEntries(projects.map(({id})=>[id,{
  canReview:can(db,member,id,'review'), selfApprove:selfApproval(db,member.id,id)
 }]));
 // Reuse the chat's decision and visibility checks, including old messages beyond the first page.
 const decisions=[],failures=[];
 if(answers){
  const proposals=db.prepare(`SELECT a.id,m.id AS message,m.channel FROM agent_proposals a
   JOIN messages m ON m.id=a.message AND m.channel=a.project
   JOIN workspace_meta x ON x.key='room:v1:message:'||m.id AND json_extract(x.value,'$.proposal')=a.id
   WHERE a.owner=? AND a.status='pending' ORDER BY a.created`).all(member.id);
  for(const p of proposals){
   if(!ids.has(p.channel)||!mayRead(db,p.message,member.id))continue;
   const card=proposalCard(db,p.id,{id:p.message,channel:p.channel},member);
   if(card?.canDecide)decisions.push({project:p.channel,card});
  }
  // A retry updates the same row (unique per owner, agent and message).
  const failed=db.prepare(`SELECT r.project,r.agent,r.source_message AS message,r.created,r.error_code AS errorCode,
    json_extract(x.value,'$.topicTask') AS task,s.kind,s.peer FROM agent_runs r
    JOIN messages m ON m.id=r.source_message AND m.channel=r.project
    LEFT JOIN workspace_meta x ON x.key='room:v1:message:'||m.id
    LEFT JOIN chat_private s ON s.message=m.id
    WHERE r.owner=? AND r.status='failed' AND r.completed_message IS NULL ORDER BY r.created DESC`).all(member.id);
  for(const {kind,peer,...r} of failed){
   if(ids.has(r.project)&&mayRead(db,r.message,member.id))failures.push({...r,chat:kind==='agent'?'agent:'+peer:''});
  }
 }

 // The team: every active colleague in every project, with the facts a card needs.
 const agents = projects.flatMap(p => agentsFor(db, p.id).filter(a => a.active !== false).map(a => ({
  id: a.id, project: p.id, name: a.name, role: a.role, lead: !!a.lead, avatar: a.avatar, avatarPresetId: a.avatarPresetId ?? null,
  avatarPackId: a.avatarPackId, created: a.created, active: true, purpose: a.purpose ?? '', updated: a.updated ?? a.created
 })));

 if(answers){
  for(const {id:project} of projects){
   for(const r of unansweredRequests(db,member.id,project,now)){
    if(!agents.some(a=>a.project===project&&a.id===r.agent)||!mayRead(db,r.id,member.id))continue;
    const chat=privateScope(db,r.id)?.kind==='agent'?'agent:'+r.agent:'';
    failures.push({project,chat,agent:r.agent,message:r.id,task:r.task,created:r.created,errorCode:'not-started'});
   }
  }
 }

 // A later successful answer in the same conversation supersedes an old failure.
 const unresolved=failures.filter(f=>{
  if(!agents.some(a=>a.project===f.project&&a.id===f.agent))return false;
  return !db.prepare(`SELECT 1 FROM agent_runs r
   LEFT JOIN workspace_meta x ON x.key='room:v1:message:'||r.source_message
   LEFT JOIN chat_private s ON s.message=r.source_message
   WHERE r.owner=? AND r.project=? AND r.agent=? AND r.created>? AND r.status='completed'
   AND json_extract(x.value,'$.topicTask') IS ? AND coalesce(s.peer,'')=? LIMIT 1`)
   .get(member.id,f.project,f.agent,f.created,f.task??null,f.chat.slice(6));
 });

 // Working right now: answers the person may see, and code runs.
 const lastStep = answers ? db.prepare('SELECT tool FROM agent_run_steps WHERE run=? ORDER BY seq DESC LIMIT 1') : null;
 const working = (answers ? db.prepare("SELECT r.id,r.owner,r.project,r.agent,r.status,r.created,r.claimed,r.source_message,json_extract(x.value,'$.topicTask') AS task FROM agent_runs r LEFT JOIN workspace_meta x ON x.key='room:v1:message:'||r.source_message WHERE r.status IN ('queued','running','cancelling') ORDER BY created").all() : [])
  .filter(r => ids.has(r.project) && (r.owner === member.id || mayRead(db, r.source_message, member.id)))
  .map(r => ({kind: 'answer', project: r.project, agent: r.agent, status: r.status, started: r.claimed ?? r.created, step: lastStep?.get(r.id)?.tool ?? null, task: r.task}));
 const code = db.prepare("SELECT j.project,j.status,j.created,j.started,w.task FROM jobs j LEFT JOIN workspaces w ON w.job=json_extract(j.payload,'$.worktree') WHERE j.action='codex' AND j.status IN ('queued','running','cancelling') ORDER BY j.created").all()
  .filter(j => ids.has(j.project))
  .map(j => ({kind: 'code', project: j.project, agent: null, status: j.status === 'queued' ? 'queued' : 'running', started: j.started ?? j.created, step: 'code.change', task: j.task ?? null}));

 // When each task last moved: the newest message in its conversation (tasks keep no "done at").
 const activity = {};
 for (const row of db.prepare("SELECT json_extract(x.value,'$.topicTask') AS task,max(m.created) AS at FROM messages m JOIN workspace_meta x ON x.key='room:v1:message:'||m.id WHERE NOT EXISTS(SELECT 1 FROM chat_private s WHERE s.message=m.id) AND json_extract(x.value,'$.topicTask') IS NOT NULL GROUP BY 1").all())
  activity[row.task] = row.at;
 const tasks = db.prepare('SELECT id,project,created FROM tasks').all().filter(t => ids.has(t.project));
 // Same latest-step rule as in the task. Never include logs, filenames or raw error details.
 const jobFailures={};
 for(const row of db.prepare(`SELECT DISTINCT t.id,t.project FROM tasks t JOIN workspaces w ON w.task=t.id
    WHERE t.status!='done' AND w.archived=0`).all()){
  if(!ids.has(row.project)||code.some(j=>j.task===row.id))continue;
  const {lastFailure}=taskJobState(db,row.id);
  if(lastFailure?.owner===member.id)jobFailures[row.id]=lastFailure.action==='codex'?'Die KI-Bearbeitung ist nicht fertig geworden.':'Der letzte Arbeitsschritt ist fehlgeschlagen.';
 }
 const moved = Object.fromEntries(tasks.map(t => [t.id, activity[t.id] ?? t.created]));

 // The last seven days, per project.
 const since = now - 7 * DAY;
 const week = Object.fromEntries(projects.map(p => [p.id, {answers: 0, messages: 0, codeRuns: 0}]));
 for (const r of answers ? db.prepare("SELECT project,owner,source_message FROM agent_runs WHERE status='completed' AND created>=?").all(since) : [])
  if (ids.has(r.project) && (r.owner === member.id || mayRead(db, r.source_message, member.id))) week[r.project].answers += 1;
 for (const r of db.prepare("SELECT m.channel AS project,count(*) AS n FROM messages m JOIN workspace_meta x ON x.key='room:v1:message:'||m.id WHERE m.created>=? AND json_extract(x.value,'$.origin')='human' AND NOT EXISTS(SELECT 1 FROM chat_private s WHERE s.message=m.id) GROUP BY m.channel").all(since))
  if (ids.has(r.project)) week[r.project].messages = r.n;
 const usage = {runs: 0, reported: 0, input: 0, cached: 0, output: 0};
 for (const j of db.prepare("SELECT project,owner,result FROM jobs WHERE action='codex' AND status='completed' AND created>=?").all(since)) {
  if (!ids.has(j.project)) continue;
  week[j.project].codeRuns += 1;
  if (j.owner !== member.id) continue;
  // My own usage: code runs I commissioned are paid from my ChatGPT plan.
  usage.runs += 1;
  const u = json(j.result)?.usage;
  if (u && typeof u === 'object') { usage.reported += 1; for (const k of ['input', 'cached', 'output']) usage[k] += count(u[k]); }
 }

 // The plan's limits, as the newest of my code runs reported them.
 let limits = null;
 for (const j of db.prepare("SELECT result,COALESCE(started,created) AS at FROM jobs WHERE owner=? AND action='codex' AND status='completed' ORDER BY created DESC LIMIT 20").all(member.id)) {
  limits = limitsOf(json(j.result)?.limits, j.at);
  if (limits) break;
 }
 return {changes:milestones(db,ids),rights, jobFailures, decisions, failures:unresolved, projects: projects.map(p => p.id), agents, working: [...working, ...code], moved, week, usage, limits, at: now};
}

export function createOverviewRoute({db, user, now = Date.now}) {
 return async function overviewRoute({route, method, req, send}) {
  if (route !== '/api/overview') return false;
  if (method !== 'GET') throw fail(405, 'Methode nicht erlaubt.');
  send(overviewFor(db, user(req), now()));
  return true;
 };
}
