import {useEffect,useState} from 'react';
import type {Studio} from './app';
import {api,clock,newId,plural,signOut,when,type Agent,type PlanWindow,type Project} from './api';
import {Face,photoOf} from './avatar';
import {duration,failures,stepLabel,taskState,teamOrder} from './model';
import {Brand,Checklist,Dialog,Field,Plus,ScrollHint} from './parts';

import {inboxTasks} from './next-step';
import {ProposalCard} from './chat';

type Entry={key:string;title:string;detail:string;open:()=>void};
function Queue({label,rows,blocked=false}:{label:string;rows:Entry[];blocked?:boolean}){
 const [all,setAll]=useState(()=>!!history.state?.[label]);
 if(!rows.length)return null;
 return <section className="ui-block">
  <h2 className="ui-label">{label} <small>{rows.length}</small></h2>
  <div className="ui-inbox">
   {(all?rows:rows.slice(0,5)).map(row=><button key={row.key} className="ui-row" onClick={row.open}>
    <span className={'ui-dot '+(blocked?'fail':'approve')}/>
    <span className="ui-row-text"><b>{row.title}</b><small>{row.detail}</small></span><span aria-hidden="true">›</span>
   </button>)}
   {rows.length>5&&<button className="ui-link" aria-expanded={all} onClick={()=>{history.replaceState({...history.state,[label]:!all},'');setAll(!all);}}>{all?'Weniger anzeigen':'Alle '+rows.length+' anzeigen'}</button>}
  </div>
 </section>;
}

/** The previous visit is local to this browser and account. A refresh never advances the current cutoff. */
function Changes({studio}:{studio:Studio}){
 const {me,overview,projects,go,members}=studio;
 const key='studio:last-home:'+me.id;
 const read=()=>{try{return Number(localStorage.getItem(key))||0;}catch{return 0;}};
 const [since,setSince]=useState(read);
 const at=overview?.at;
 useEffect(()=>{
  if(!at||document.hidden)return;
  try{localStorage.setItem(key,String(Math.max(at,read())));}catch{/* Storage is optional. */}
 },[at,key]);
 useEffect(()=>{
  const resume=()=>{if(!document.hidden){setSince(read());}};
  document.addEventListener('visibilitychange',resume);
  return()=>document.removeEventListener('visibilitychange',resume);
 },[key]);
 const changes=overview?.changes??[];
 const recent=changes.slice(0,100),fresh=recent.filter(c=>c.created>since);
 if(!recent.length)return null;
 return <div className="ui-block">
  <details id="changes" className="ui-fold">
   <summary>{since?'Seit deinem letzten Besuch':'Letzte Änderungen'} <span>{since?fresh.length:recent.length}{changes.length>100&&fresh.length===100?'+':''}</span></summary>
   <p className="ui-muted">{since?'Auf diesem Gerät · '+when(since):'Erster Besuch auf diesem Gerät'} · bis zu 100 letzte Einträge</p>
   {recent.map(c=><button key={c.id} className="ui-row" onClick={()=>go({page:'project',project:c.project,task:c.task})}>
    <span className={'ui-dot '+(since&&c.created>since?'approve':'open')}/>
    <span className="ui-row-text"><b>{c.title}</b><small>{projects.find(p=>p.id===c.project)?.title} · {c.label}</small>
     <small>{members.find(m=>m.id===c.actor)?.name??'Team'} · {when(c.created)}</small></span>
   </button>)}
  </details>
 </div>;
}

function TeamWork({studio}:{studio:Studio}){
 const {team,members,me,projects,go,issues}=studio;
 const rows=team.tasks.filter(t=>t.assignee&&t.assignee!==me.id&&!t.contract.cancelled&&
  (t.status!=='done'||t.awaitingLive)&&projects.some(p=>p.id===t.project));
 if(!rows.length)return null;
 const person=(id:string|null)=>members.find(m=>m.id===id)?.name??'Team';
 return <div className="ui-block">
  <details className="ui-fold" id="team-work"><summary>Aufgaben im Team <span>{rows.length}</span></summary>
   {rows.sort((a,b)=>person(a.assignee).localeCompare(person(b.assignee))).map(t=>
    <button className="ui-row" key={t.id} onClick={()=>go({page:'project',project:t.project,task:t.id})}>
     <Face name={person(t.assignee)} size={32}/><span className="ui-row-text">
      <small>{person(t.assignee)} · {projects.find(p=>p.id===t.project)?.title}</small>
      <b>{t.title}</b><small>{issues[t.id]||taskState(t).label}</small>
     </span>›
    </button>)}
  </details>
 </div>;
}

export function Decision({studio,selected,select}:{studio:Studio;selected:string;select:(id:string)=>void}){
 const {overview,go,projects}=studio;
 const titleOf=(id:string)=>projects.find(p=>p.id===id)?.title??'';
 const current=overview?.decisions.find(d=>d.card.id===selected&&titleOf(d.project));
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>setError(''),[selected]);
 async function decide(decision:'accept'|'reject'){
  setBusy(true);setError('');
  try{
   await api('/api/agent-proposals/decide',{proposal:selected,decision});
   select('');await studio.reload();
  }catch(e){setError((e as Error).message);await studio.reload();}
  finally{setBusy(false);}
 }
 if(!current)return null;
 return <Dialog title={titleOf(current.project)} onClose={()=>select('')}>
   <ProposalCard p={current.card} busy={busy} onDecide={d=>void decide(d)}
    nameOf={id=>agentOf(studio,current.project,id)?.name??'Team'} onOpenTask={task=>go({page:'project',project:current.project,task})}/>
   {error&&<p role="alert">{error}</p>}
  </Dialog>;
}

export function StartScreen({studio}:{studio:Studio}){
 const {me,projects,team,go,overview}=studio;
 const [creating,setCreating]=useState(false),[selected,select]=useState('');

 const titleOf=(id:string)=>projects.find(p=>p.id===id)?.title??'';
 const visible=team.tasks.filter(t=>titleOf(t.project));
 const {waiting,blocked}=inboxTasks(visible,me.id,overview?.rights??{},studio.issues,studio.active);
 const decisions=overview?.decisions.filter(d=>titleOf(d.project))??[];

 const taskRow=({task,text}:typeof waiting[number]):Entry=>({key:task.id,title:task.title,
  detail:titleOf(task.project)+' · '+text,open:()=>go({page:'project',project:task.project,task:task.id})});
 const todo:Entry[]=decisions.map(({project,card})=>({key:card.id,title:card.title,
  detail:titleOf(project)+' · '+(card.kind==='plan'?'Plan prüfen':card.kind==='hire'?'Einstellung prüfen':'Vorschlag prüfen'),
  open:()=>select(card.id)}));
 todo.push(...waiting.map(taskRow));
 const problems=blocked.map(taskRow);
 for(const f of overview?.failures??[]){
  if(!titleOf(f.project)||f.task&&visible.some(t=>t.id===f.task))continue;
  const who=agentOf(studio,f.project,f.agent)?.name??'Agent';
  problems.push({key:f.message+f.agent,title:who+' hat nicht geantwortet',
   detail:titleOf(f.project)+' · '+when(f.created)+' · '+(failures[f.errorCode??'']??'Auftrag prüfen'),
   open:()=>go({page:'project',project:f.project,task:f.task??'',chat:f.chat})});
 }
 const rank=(id:string)=>blocked.some(b=>b.task.project===id)||overview?.failures.some(f=>f.project===id&&!f.task)?0
  :decisions.some(d=>d.project===id)||waiting.some(w=>w.task.project===id)?1
  :overview?.working.some(w=>w.project===id)?2:3;
 const ordered=projects.map(p=>({p,rank:rank(p.id)})).sort((a,b)=>a.rank-b.rank);
 const running=overview?.working.filter(w=>titleOf(w.project)).length??0;
 const summary=[todo.length&&plural(todo.length,'offener Schritt','offene Schritte'),problems.length&&problems.length+' blockiert',
  running&&plural(running,'laufender Auftrag','laufende Aufträge')].filter(Boolean).join(' · ');
 return <section className="ui-start">
  <StudioHeader studio={studio}/>
  <div className="ui-greeting"><h1>{greeting()}, {me.name.split(' ')[0]}.</h1>
   <p>{!overview?'Der aktuelle Arbeitsstand ist noch unbekannt.':summary||(projects.length?'Keine offenen Schritte für dich.':'Leg dein erstes Projekt an und sag Herrn Grau, was du vorhast.')}</p>
   {studio.agentsReady===false&&<p className="ui-warn">Der KI-Zugang ist gerade nicht erreichbar.</p>}
  </div>
  <div className={'ui-zentrale'+(summary?' split':'')}>
   {summary&&<div className="ui-zentrale-main">
    <Queue label="Wartet auf dich" rows={todo}/>
    <Queue label="Blockiert" rows={problems} blocked/>
    {running>0&&<Working studio={studio}/>}
   </div>}
   <div className="ui-zentrale-side">
    <Changes studio={studio}/>
    <TeamWork studio={studio}/>
    <div className="ui-block">
     <h2 className="ui-label">Projekte</h2>
     {overview&&projects.length===0&&<div className="ui-hello">
      <p>Keine aktiven Projekte.</p>
      <button className="ui-btn primary" onClick={()=>setCreating(true)}><Plus/> Projekt anlegen</button>
      <button className="ui-btn" onClick={()=>go({page:'archive'})}>Archiv öffnen</button>
     </div>}
     <div className="ui-project-grid">
      {ordered.map(({p})=><ProjectCard key={p.id} studio={studio} project={p}/>)}
      {projects.length>0&&<button className="ui-row card add" onClick={()=>setCreating(true)}><Plus/><span className="ui-row-text"><b>Projekt anlegen</b><small>Name und Ziel, Herr Grau ist dabei.</small></span></button>}
     </div>
    </div>
   </div>
  </div>
  {!studio.desktop&&<ScrollHint/>}
  <Decision studio={studio} selected={selected} select={select}/>
  {creating&&<NewProject studio={studio} onClose={()=>setCreating(false)}/>}
 </section>;
}

const agentOf=(studio:Studio,project:string,id:string|null)=>studio.overview?.agents.find(a=>a.project===project&&a.id===id)??null;

/** Who works where right now, one line each. */
function Working({studio}:{studio:Studio}){
 const {overview,projects,team,go}=studio;
 const [now,setNow]=useState(()=>Date.now());
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),5000);return()=>clearInterval(t);},[]);
 const rows=overview!.working.filter(w=>projects.some(p=>p.id===w.project));
 return <div className="ui-block">
  <h2 className="ui-label">Läuft gerade <small>{rows.length}</small></h2>
  {rows.map((w,i)=>{
   const agent=agentOf(studio,w.project,w.agent),project=projects.find(p=>p.id===w.project)!.title;
   const task=w.task?team.tasks.find(t=>t.id===w.task):null;
   const who=agent?.name??(w.kind==='code'?'Die Entwicklung':'Ein Agent');
   const what=w.status==='queued'?'wartet':w.status==='cancelling'?'hört auf':w.kind==='code'?'ändert den Code':stepLabel(w.step);
   return <button key={i} className="ui-row" onClick={()=>go({page:'project',project:w.project,...(task?{task:task.id}:{})})}>
    {agent?<Face agent={agent} size={36} working/>:<span className="ui-tile small" style={{background:tileColor(project)}}>{project.slice(0,2).toUpperCase()}</span>}
    <span className="ui-row-text"><b>{who} {what}</b><small>{project}{task?' · '+task.title:''} · seit {duration(now-w.started)}</small></span>
   </button>;
  })}
 </div>;
}

function ProjectCard({studio,project:p}:{studio:Studio;project:Project}){
 const {team,go,overview}=studio;
 const tasks=team.tasks.filter(t=>t.project===p.id&&!t.contract.cancelled&&(t.status!=='done'||t.awaitingLive));
 const blocked=tasks.filter(t=>studio.issues[t.id]||t.contract.blocked).length;
 const pending=overview?.decisions.filter(d=>d.project===p.id).length??0;
 const agents=teamOrder(overview?.agents.filter(a=>a.project===p.id));
 const busy=new Set(overview?.working.filter(w=>w.project===p.id).map(w=>w.agent));
 return <button className="ui-row project card" onClick={()=>go({page:'project',project:p.id,tab:'overview'})}>
  <span className="ui-tile" style={{background:tileColor(p.title)}}>{p.title.slice(0,2).toUpperCase()}</span>
  <span className="ui-row-text"><b>{p.title}</b><small className="ui-row-excerpt">{p.lastExcerpt||p.description||'Noch keine Nachricht'}</small>
   <span className="ui-chips small">{blocked>0&&<span className="ui-pill ui-danger">{blocked} blockiert</span>}{tasks.length?<span className="ui-pill">{tasks.length} offen</span>:!pending&&<span className="ui-pill quiet">keine offenen Aufgaben</span>}{pending>0&&<span className="ui-pill approve">{plural(pending,'Vorschlag','Vorschläge')}</span>}</span>
   {agents.length>0&&<span className="ui-faces" aria-label={'Team: '+agents.map(a=>a.name).join(', ')}>{agents.slice(0,6).map(a=><Face key={a.id} agent={a} size={24} working={busy.has(a.id)}/>)}</span>}</span>
  <span className="ui-row-end">{p.lastMessage?<small>{when(p.lastMessage)}</small>:null}{(p.unread??0)>0&&<b className="ui-count" aria-label={p.unread+' ungelesen'}>{p.unread}</b>}</span>
 </button>;
}

const thousands=(n:number)=>n>=1000000?(n/1000000).toLocaleString('de-CH',{maximumFractionDigits:1})+' Mio.':n>=1000?Math.round(n/1000)+' Tsd.':String(n);

/** Your ChatGPT plan: how much is used (as the last code run reported it) and what the team used this week. */
export function PlanBlock({studio}:{studio:Studio}){
 const {overview,go}=studio;
 if(!overview)return null;
 const {limits,usage}=overview,now=overview.at; // the time of the overview, refreshed with it
 const meter=(title:string,w:PlanWindow|null)=>{
  if(!w)return null;
  const refilled=w.resets!=null&&w.resets<=now;
  const tone=refilled?'ok':w.used>=90?'fail':w.used>=70?'work':'ok';
  return <div className="ui-meter">
   <div className="ui-meter-head"><span>{title}</span><b>{refilled?'wieder frei':w.used+' % verbraucht'}</b></div>
   <div className="ui-meter-track" role="meter" aria-label={title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={refilled?0:w.used}><i className={tone} style={{width:(refilled?0:Math.max(w.used,2))+'%'}}/></div>
   {!refilled&&w.resets&&<small className="ui-muted">Wieder voll {when(w.resets)==clock(w.resets)?'um '+clock(w.resets):'am '+new Date(w.resets).toLocaleString('de-CH',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</small>}
  </div>;
 };
 return <div className="ui-block">
  <h2 className="ui-label">Dein ChatGPT</h2>
  <div className="ui-panel">
   {limits?<>
    {limits.reached&&<p className="ui-warn">Das Kontingent ist aufgebraucht. Das Team kann erst wieder für dich programmieren, wenn es sich auffüllt.</p>}
    {meter('Die nächsten Stunden',limits.short)}
    {meter('Diese Woche',limits.week)}
    <small className="ui-muted">Stand {when(limits.at)===clock(limits.at)?clock(limits.at):when(limits.at)+' '+clock(limits.at)}, nach dem letzten Programmierauftrag für dich.</small>
   </>:<p className="ui-muted">Noch keine Angabe. Sobald das Team zum ersten Mal für dich programmiert hat, steht hier, wie viel von deinem ChatGPT-Kontingent verbraucht ist.</p>}
   {usage.runs>0&&<p className="ui-muted">In den letzten 7 Tagen für dich: {plural(usage.runs,'Programmierauftrag','Programmieraufträge')}{usage.reported?` · ${thousands(usage.input-usage.cached)} neu gelesen · ${thousands(usage.cached)} aus dem Zwischenspeicher · ${thousands(usage.output)} geschrieben`:''}.</p>}
   <button className="ui-link" onClick={()=>go({page:'account',account:'ki'})}>KI-Zugänge ›</button>
  </div>
 </div>;
}

/** The last seven days in a few numbers, then per project. */
export function WeekBlock({studio}:{studio:Studio}){
 const {overview,projects,team}=studio;
 if(!overview||!projects.length)return null;
 const rows=projects.map(p=>({p,w:overview.week[p.id]??{answers:0,messages:0,codeRuns:0}}));
 const sum=(k:'answers'|'messages'|'codeRuns')=>rows.reduce((n,r)=>n+r.w[k],0);
 const open=team.tasks.filter(t=>projects.some(p=>p.id===t.project)&&!t.contract.cancelled&&(t.status!=='done'||t.awaitingLive)).length;
 const tiles:[string,number][]=[['Antworten der Agenten',sum('answers')],['Programmieraufträge',sum('codeRuns')],['Nachrichten von euch',sum('messages')],['Offene Aufgaben',open]];
 const active=rows.filter(r=>r.w.answers+r.w.messages+r.w.codeRuns>0).sort((a,b)=>(b.w.answers+b.w.messages+b.w.codeRuns)-(a.w.answers+a.w.messages+a.w.codeRuns));
 return <div className="ui-block">
  <h2 className="ui-label">Die letzten 7 Tage</h2>
  <div className="ui-tiles">{tiles.map(([label,value])=><div key={label} className="ui-stat"><b>{value.toLocaleString('de-CH')}</b><small>{label}</small></div>)}</div>
  {active.length>0&&<table className="ui-week">
   <thead><tr><th scope="col">Projekt</th><th scope="col">Antworten</th><th scope="col">Aufträge</th><th scope="col">Nachrichten</th></tr></thead>
   <tbody>{active.map(r=><tr key={r.p.id}><th scope="row">{r.p.title}</th><td>{r.w.answers}</td><td>{r.w.codeRuns}</td><td>{r.w.messages}</td></tr>)}</tbody>
  </table>}
 </div>;
}

function greeting(){const h=new Date().getHours();return h<11?'Guten Morgen':h<18?'Hallo':'Guten Abend';}

export function tileColor(title:string){
 const colors=['#2f6f5e','#3b4a8c','#8c4a3b','#5e3b8c','#6f6a2f','#2f5f6f'];
 let h=0;for(const c of title)h=(h*31+c.charCodeAt(0))>>>0;return colors[h%colors.length];
}

function NewProject({studio,onClose}:{studio:Studio;onClose:()=>void}){
 const [title,setTitle]=useState(''),[goal,setGoal]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [id]=useState(newId),[members,setMembers]=useState<string[]>([]);
 async function create(e:React.FormEvent){
  e.preventDefault();setBusy(true);setError('');
  try{const r=await api<{project:string}>('/api/room',{action:'create',id,title:title.trim(),description:goal.trim(),members});await studio.reload();onClose();studio.go({page:'project',project:r.project});}
  catch(err){setError((err as Error).message);}finally{setBusy(false);}
 }
 return <Dialog title="Projekt anlegen" onClose={onClose}>
  <form onSubmit={create} className="ui-form">
   <p className="ui-muted">Herr Grau ist automatisch dabei.</p>
   <Field label="Name"><input value={title} onChange={e=>setTitle(e.target.value)} required maxLength={120} autoFocus placeholder="z. B. Website Café Sonne"/></Field>
   <Field label="Was wollt ihr erreichen?"><textarea value={goal} onChange={e=>setGoal(e.target.value)} maxLength={1000} rows={3} placeholder="Ein, zwei Sätze"/></Field>
   <Checklist title="Wer ist dabei?" items={studio.members.filter(m=>!m.removed&&m.id!==studio.me.id)} selected={members} onChange={setMembers}/>
   {error&&<p className="ui-error" role="alert">{error}</p>}
   <div className="ui-actions"><button type="button" className="ui-btn" onClick={onClose}>Abbrechen</button><button className="ui-btn primary" disabled={busy||!title.trim()}>Projekt anlegen</button></div>
  </form>
 </Dialog>;
}

function StudioHeader({studio,onClose}:{studio:Studio;onClose?:()=>void}){
 return <header className="ui-top">
  <MenuButton studio={studio} open={!!onClose} onClick={onClose??studio.openMenu}/>
  <Brand onHome={onClose?()=>studio.route.page==='start'?onClose():studio.go({page:'start',project:''}):undefined}/>
 </header>;
}

function MenuButton({studio,open=false,onClick}:{studio:Studio;open?:boolean;onClick:()=>void}){
 const name=studio.me.name.trim();
 const initialsName=/\s/.test(name)?name:[...name][0]??'?';
 return <button className="ui-me" aria-label={open?'Schließen':'Menü öffnen ('+studio.me.name+')'} aria-expanded={open} onClick={onClick}>
  <Face name={initialsName} photo={photoOf(studio.members.find(m=>m.id===studio.me.id))} size={30}/>
  <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
 </button>;
}

/** The menu behind your picture. */
export function Menu({studio,onClose}:{studio:Studio;onClose:()=>void}){
 const {me,go,agentsReady}=studio;
 const [creating,setCreating]=useState(false);
 useEffect(()=>{
  const closeOnEscape=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!creating)onClose();};
  addEventListener('keydown',closeOnEscape);return()=>removeEventListener('keydown',closeOnEscape);
 },[onClose,creating]);
 if(creating)return <NewProject studio={studio} onClose={()=>{setCreating(false);onClose();}}/>;
 return <div className="ui-sheet-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
  <nav className="ui-sheet left" aria-label="Menü">
   <StudioHeader studio={studio} onClose={onClose}/>
   <div className="ui-sheet-account"><b>{me.name}</b><small>{me.email}</small></div>
   <button onClick={()=>go({page:'account'})}>Mein Konto</button>
   <button onClick={()=>setCreating(true)}>Projekt anlegen</button>
   {studio.members.some(m=>m.id===me.id&&m.role==='owner')&&<button onClick={()=>{go({page:'account',account:'verwaltung'});}}>Jemanden einladen</button>}
   <button onClick={()=>go({page:'archive'})}>Projekte und Archiv</button>
   <button onClick={()=>go({page:'guide'})}>So funktioniert Studio</button>
   <button onClick={()=>void signOut()}>Abmelden</button>
   <p className="ui-sheet-foot"><span className={'ui-dot '+(agentsReady===false?'fail':agentsReady?'ok':'idle')}/>KI-Zugang {agentsReady===false?'gerade nicht erreichbar':agentsReady?'bereit':'wird geprüft'}</p>
  </nav>
 </div>;
}
