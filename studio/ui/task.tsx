import {useCallback,useEffect,useMemo,useState} from 'react';
import type {Studio} from './app';
import {accessOf,api,newId,q,type Resource,type TaskDetail} from './api';
import {Chat} from './chat';
import {CodeSignIn} from './account';
import {activeAgents,jobOf,runActive,taskState} from './model';
import {taskNextStep,type TaskStepAction} from './next-step';
import {Bar,Dialog,ErrorLine,Field,More} from './parts';
import {outsideScope,splitDiff} from './diff';

/** Is the server ready for this project's code (its trial run passed)? */
export function serverFor(resources:Resource[],project:string,me:string){
 const ready=(r:Resource)=>r.online&&!!r.development?.some(p=>p.id===project&&p.readiness?.ready);
 return resources.find(r=>r.owner===me&&ready(r))??resources.find(r=>r.team&&ready(r))??null;
}

/** A task: what happens now (one step, one button), and its conversation with the team. */
export function TaskScreen({studio}:{studio:Studio}){
 const {route,go,me,room,roles,resources,desktop}=studio;
 const [detail,setDetail]=useState<TaskDetail|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(''),[change,setChange]=useState<'own'|'review'|null>(null);
 const [menu,setMenu]=useState(false),[editing,setEditing]=useState(false),[resultForm,setResultForm]=useState(false);
 const load=useCallback(async()=>{try{setDetail(await api<TaskDetail>('/api/collaboration/task?id='+q(route.task)));setError('');}catch(e){setError((e as Error).message);}},[route.task]);
 useEffect(()=>{let alive=true;api<TaskDetail>('/api/collaboration/task?id='+q(route.task)).then(d=>{if(alive){setDetail(d);setError('');}}).catch(e=>{if(alive)setError((e as Error).message);});return()=>{alive=false;};},[route.task,room]);
 const close=()=>history.state?.studioBack?history.back():go({task:''},true);
 if(!room)return null;
 if(!detail)return <section className="ui-screen"><Bar onBack={close} title="Aufgabe"/><ErrorLine text={error}/>{!error&&<p className="ui-loading">Wird geladen …</p>}</section>;
 const task=detail.task,contract=task.contract,access=accessOf(roles,me.id),state=taskState(task);
 const own=task.assignee===me.id,person=room.members.find(m=>m.id===task.assignee)?.name??'Jemand';
 const result=task.completion.result,myCopy=detail.workspaces.find(w=>w.owner===me.id);
 const server=serverFor(resources,room.project.id,me.id);
 const stale=contract.kind==='code'&&!!result&&!result.integrated&&(result.changedAfter===true||(result.contractRevision??0)!==contract.revision);
 const review=detail.reviews[0];
 const meta=room.meta,team=activeAgents(room.agents);
 // The colleague the lead named for this task; a developer named for a code task is the one to ask.
 const named=team.find(a=>a.id===task.intended)??null;
 const coder=(contract.kind==='code'&&named&&jobOf(named).code?named:null)??team.find(a=>jobOf(a).code);
 // Somebody already asked a colleague here (my request, or anyone's the server knows of): no second request.
 const ownRun=studio.runs.runs.find(r=>runActive(r)&&room.messages.find(m=>m.id===r.message)?.topicTask===task.id);
 const busyId=ownRun?.agent??task.agentRun?.agent,agentBusy=busyId?team.find(a=>a.id===busyId)?.name??'Ein Agent':undefined;
 const step=taskNextStep({kind:contract.kind,status:task.status,own,assigned:!!task.assignee,person,cancelled:contract.cancelled,blocked:contract.blocked,
  ready:task.completion.ready,requiresReview:contract.kind==='code'||contract.requiresReview,activeJob:busy||detail.activeJobs[0]?.action,activeBehind:detail.activeJobs[0]?.behind,activeAgent:busy?undefined:detail.activeJobs.find(j=>j.agentName)?.agentName??undefined,
  result:result?{shared:result.shared,state:result.state,integrated:result.integrated,stale,mine:result.owner===me.id,automatic:result.workflow==='pull-request',dropped:review?.dropped}:null,
  hasCopy:!!myCopy,hasWorkshop:!!server||!!myCopy,hasChange:myCopy?.changed,behind:myCopy?.behind,
  failure:busy?null:detail.lastFailure?{action:detail.lastFailure.action,text:detail.lastFailure.text,detail:detail.lastFailure.detail,mine:detail.lastFailure.owner===me.id,interrupted:detail.lastFailure.interrupted,technical:detail.lastFailure.technical,auth:detail.lastFailure.auth,agent:detail.lastFailure.agent}
   :review?.mergeWait?{action:'integrate',text:'Die Änderung konnte nicht übernommen werden.',detail:review.mergeWait.reason,mine:result?.owner===me.id||access.admin}:null,
  awaitingLive:!!task.awaitingLive,liveHow:meta.liveHow,canDevelop:access.develop,canReview:access.review,isAdmin:access.loaded?access.admin:undefined,
  selfApprove:access.selfApprove,alone:access.alone,reviewers:access.loaded?access.reviewers:undefined,agentBusy});

 async function run<T>(label:string,fn:()=>Promise<T>):Promise<T|undefined>{
  setBusy(label);setError('');
  try{const r=await fn();await Promise.all([load(),studio.reload()]);return r;}catch(e){setError((e as Error).message);}finally{setBusy('');}
 }
 /** A step on the server (share for approval, take over, bring up to date): start it and wait until it is done. */
 async function serverStep(operation:string,source?:string){
  const start=()=>api<{id:string}>('/api/development',{action:'job',operation,device:operation==='integrate'&&server?server.device:'auto',project:room!.project.id,...(source?{source}:{worktree:myCopy?.id})});
  let queued:{id:string}|null=null;
  for(let i=0;!queued;i++){try{queued=await start();}catch(e){if(i>=9||!/läuft (noch|gerade) ein Vorgang/.test((e as Error).message))throw e;await new Promise(r=>setTimeout(r,2000));}}
  return {id:queued.id,result:await finished(queued.id)};
 }
 async function finished(id:string){
  for(let i=0;i<900;i++){
   const {job}=await api<{job:{status:string;result?:{error?:string;commit?:string;diff?:string}}}>('/api/development/job?id='+q(id));
   if(job.status==='completed')return job.result??{};
   if(!['queued','running','cancelling'].includes(job.status))throw new Error(job.result?.error??'Das hat auf dem Server nicht geklappt.');
   await new Promise(r=>setTimeout(r,1000));
  }
  throw new Error('Der Server hat noch nicht geantwortet. Schau gleich nochmal nach.');
 }
 // "Freigeben und übernehmen": the author or the project lead may take a change over; the first take-over in a project
 // needs the answer where the result can be seen, which only the lead gives (in the same dialog).
 const mayTakeOver=(owner:string)=>access.develop&&(owner===me.id||access.admin)&&(!!meta.live||access.admin);
 /** Approve exactly this version; with `integrate` the server takes it over in the same request. The approval stays
  * even if taking over does not work; then the task offers "Nochmal übernehmen". Returns a reason to show, if any. */
 async function approve(job:string,commit:string,integrate:boolean,live?:'show'|'manual'):Promise<string>{
  const r=await api<{integration?:{state:'done'|'queued'|'failed';job?:string;reason?:string}}>('/api/development/reviews',{id:newId(),job,commit,decision:'approved',body:'Freigegeben.',
   ...(integrate?{integrate:true,...(live?{live}:{}),...(server?{device:server.device}:{})}:{})});
  const done=r.integration;
  if(done?.state==='failed')return 'Freigegeben. Übernehmen hat noch nicht geklappt: '+(done.reason??'bitte gleich nochmal versuchen.');
  if(done?.state==='queued'&&done.job){try{await finished(done.job);}catch{return 'Freigegeben. Übernehmen hat noch nicht geklappt.';}}
  return '';
 }
 async function approveOwn(live?:'show'|'manual'){
  const why=await run('submit',async()=>{
   const shared=await serverStep('submit');
   // Who may approve alone: "Freigeben" (and, if allowed, "übernehmen") is one step.
   if(access.selfApprove&&shared.result.commit)return approve(shared.id,shared.result.commit,mayTakeOver(me.id),live);
   return '';
  });setChange(null);if(why)setError(why);
 }
 function act(next:TaskStepAction){
  const failed=detail!.lastFailure?.action??(review?.mergeWait?'integrate':undefined);
  if(next==='claim'||next==='start'||next==='edit'){if(coder)void sendToCoder();else void run('status',()=>api('/api/collaboration/task',{task:task.id,action:'claim'}));}
  else if(next==='submit'||next==='resubmit')setChange('own');
  else if(next==='look'){if(contract.kind==='code')setChange('review');else setResultForm(true);}
  else if((next==='integrate'||next==='retry'&&failed==='integrate')&&result?.workflow==='pull-request')void run('integrate',()=>api('/api/github-workflow',{action:'merge',job:result.id}));
  else if((next==='integrate'||next==='retry'&&failed==='integrate')&&result)void run('integrate',()=>serverStep('integrate',result.id));
  else if(next==='rerun')void run('rerun',async()=>{await api('/api/agent-code/retry',{task:task.id});await studio.reloadRuns();});
  else if(next==='retry')void run('submit',()=>serverStep('submit'));
  else if(next==='update')void run('update',()=>serverStep('update'));
  else if(next==='finish')void run('finish',()=>api('/api/collaboration/task',{task:task.id,action:'status',status:'done'}));
  else if(next==='reopen')void run('reopen',()=>api('/api/team',{task:task.id,action:'reopen',revision:contract.revision}));
  else if(next==='live')void run('live',()=>api('/api/team',{task:task.id,action:'went-live'}));
  else if(next==='result')setResultForm(true);
  else if(next==='setup')go({info:true,task:''});
 }
 async function sendToCoder(){
  await run('message',async()=>{
   const id=newId(),sent=await api<{ask?:string|null}>('/api/room',{action:'message',id,project:room!.project.id,topicTask:task.id,body:'@'+coder!.name+' bitte übernimm diese Aufgabe.'});
   if(sent.ask&&studio.runs.configured)await api('/api/agent-runs',{project:room!.project.id,agent:sent.ask,message:id});
   await studio.reloadRuns();
  });
 }
 // The first take-over in a project asks once how changes go online; never again afterwards.
 const askOnline=!busy&&step.action==='integrate'&&!meta.live;
 async function chooseOnline(value:'show'|'manual'){
  await run('live',()=>api('/api/team',{action:'live',project:room!.project.id,revision:meta.revision,live:value}));act('integrate');
 }
 // Code tasks: before the team can change code for me, the server checks three things (checklist "Bereit zum Bauen"):
 // the project's code, a working place, my ChatGPT for coding. Until all are done, the first open one is the next step,
 // with exactly one button; afterwards "<Name> beauftragen".
 const asks=step.action==='claim'||step.action==='start'||step.action==='edit';
 // Only where this person would hand out the work now; viewers and someone else's task keep their own next step.
 const setup=asks&&contract.kind==='code'&&!result&&task.status!=='done'&&!agentBusy?detail.coding?.setup??null:null;
 const unconnected=setup==='code'||setup==='workplace';
 const ready=setup&&detail.coding?readyItems(detail.coding):null;
 // The step text in the words of the company: the team changes code, people look and approve.
 const label=unconnected?(setup==='workplace'?'Projektinfo':'GitHub einrichten'):setup==='signin'?'':asks?(coder?coder.name+' beauftragen':'Übernehmen')
  :step.action==='submit'||step.action==='resubmit'?'Ansehen':step.action==='look'?'Ansehen':step.label;
 const intended=named?named.name+' ist dafür vorgesehen. ':'';
 const text=setup?`Bereit zum Bauen? Danach kannst du ${coder?.name??'die Entwicklung'} beauftragen.`
  :asks
  ?(contract.kind==='code'?(coder?(named===coder?intended:`${coder.name} kann das machen. `)+'Oder schreib im Gespräch, wer es machen soll.':'Noch macht niemand den Code. Stell jemanden für die Entwicklung ein oder frag Herrn Grau.')
   :intended+'Schreib im Gespräch, wer sich darum kümmert, oder kümmere dich selbst.')
  :step.action==='submit'||step.action==='resubmit'?'Es gibt eine Änderung. Schau sie an und gib sie frei.':step.text;
 return <section className="ui-screen task">
  <Bar onBack={close} title={task.title} sub={<><span className={'ui-dot '+state.tone}/>{state.label} · {agentBusy??(task.assignee?person:named?named.name+' (vorgesehen)':'noch niemand')}</>}
   end={<div className="ui-bar-menu">
    <button className="ui-icon" aria-label="Mehr" aria-expanded={menu} onClick={()=>setMenu(m=>!m)}><More/></button>
    {menu&&<div className="ui-popover" onMouseLeave={()=>setMenu(false)}>
     <button onClick={()=>{setMenu(false);setEditing(true);}}>Bearbeiten</button>
     {task.status==='done'&&<button onClick={()=>{setMenu(false);act('reopen');}}>Wieder öffnen</button>}
     {!desktop&&<button onClick={()=>go({task:'',info:true})}>Projektinfo</button>}
    </div>}
   </div>}/>
  {detail.usage&&detail.usage.reported>0&&<p className="ui-usage">Verbrauch der Entwicklung ({detail.usage.runs===1?'1 Auftrag':detail.usage.runs+' Aufträge'}): {tokens(detail.usage.input)} neu gelesen · {tokens(detail.usage.cached)} aus dem Zwischenspeicher · {tokens(detail.usage.output)} geschrieben</p>}
  <details className="ui-about"><summary>Worum es geht</summary>
   {task.description&&<p>{task.description}</p>}{contract.criteria&&<p><b>Fertig, wenn:</b> {contract.criteria}</p>}
   <p className="ui-muted">{contract.kind==='code'?'Code-Aufgabe':'Sonstige Aufgabe'}</p>
  </details>
  <div className={'ui-now '+state.tone}>
   <span className="ui-label">Jetzt</span>
   <p>{busy?busyText(busy):text}</p>
   {ready&&!busy&&<ul className="ui-ready" aria-label="Bereit zum Bauen">{ready.map(i=><li key={i.label} className={i.done?'done':''}><span aria-hidden="true">{i.done?'✓':'○'}</span>{i.label}<span className="ui-sr">{i.done?' – erledigt':' – offen'}</span></li>)}</ul>}
   {askOnline&&!access.admin?<p className="ui-muted">Vorher legt die Projektleitung einmal fest, wo man das Ergebnis sieht. Sag ihr Bescheid.</p>
   :askOnline?<OnlineChoice value={null} onChange={v=>void chooseOnline(v)}/>
   :!busy&&(unconnected||step.action)&&label&&<button className="ui-btn primary" onClick={()=>unconnected?go({info:true,task:''}):act(step.action!)}>{label}</button>}
   {setup==='signin'&&!busy&&<CodeSignIn studio={studio} compact bare who={coder?.name} onConnected={()=>void load()}/>}
   <ErrorLine text={error}/>
  </div>
  <Chat studio={studio} place={{kind:'task',task:task.id,thread:detail.thread,onChanged:()=>void load()}} key={task.id}/>
  {change==='own'&&<ChangeView studio={studio} title="Die Änderung" load={async()=>(await serverStep('status')).result.diff??''}
   onClose={()=>setChange(null)} coder={coder?.name} task={task.id}
   approve={access.selfApprove?(mayTakeOver(me.id)?{label:'Freigeben und übernehmen',hint:'',askOnline:!meta.live,run:approveOwn}:{label:'Freigeben',hint:'Danach übernimmst du sie.',run:approveOwn})
    :{label:'Zur Freigabe geben',hint:'Jemand anderes im Team schaut sie an und gibt sie frei'+(access.reviewers?' ('+access.reviewers+').':'.'),run:approveOwn}}/>}
  {change==='review'&&review&&<ChangeView studio={studio} title={review.owner===me.id?'Deine Änderung':'Änderung von '+review.ownerName} task={task.id} onClose={()=>setChange(null)}
   load={async()=>{const d=await api<{diff:string;preview:string|null}>('/api/collaboration/task-diff?task='+q(task.id)+'&review='+q(review.id));return d.preview?{diff:d.diff,preview:d.preview}:d.diff;}}
   approve={{...(mayTakeOver(review.owner)?{label:'Freigeben und übernehmen',hint:'',askOnline:!meta.live}
     :{label:'Freigeben',hint:review.owner===me.id?'Danach übernimmst du sie.':'Danach übernimmt '+(review.ownerName||'die Person, die sie gebaut hat')+' sie.'}),
    run:async(live?:'show'|'manual')=>{const takeOver=mayTakeOver(review.owner);const why=await run(takeOver?'integrate':'vote',()=>approve(review.id,review.commit,takeOver,live));setChange(null);if(why)setError(why);}}}
   reject={async note=>{await run('vote',()=>api('/api/development/reviews',{id:newId(),job:review.id,commit:review.commit,decision:'changes',body:note}));setChange(null);}}/>}
  {editing&&<EditTask studio={studio} detail={detail} onClose={()=>setEditing(false)} onSaved={()=>void load()}/>}
  {resultForm&&<ResultForm studio={studio} detail={detail} mine={own} onClose={()=>setResultForm(false)} onSaved={()=>void load()}/>}
 </section>;
}
/** The three items of "Bereit zum Bauen", in order; an older server only names the first open one. */
function readyItems(c:{setup:'code'|'workplace'|'signin'|null;code?:boolean;workplace?:boolean;signin?:boolean}){
 const order=['code','workplace','signin'] as const,first=c.setup?order.indexOf(c.setup):3;
 const done=(k:typeof order[number],i:number)=>c[k]??i<first;
 return [{label:'Code des Projekts verbunden (GitHub)',done:done('code',0)},{label:'Arbeitsplatz bereit',done:done('workplace',1)},{label:'ChatGPT fürs Programmieren verbunden',done:done('signin',2)}];
}
/** Asked once per project, before the first take-over: where can the result be seen? Only the project lead answers. */
function OnlineChoice({value,onChange}:{value:'show'|'manual'|null;onChange:(v:'show'|'manual')=>void}){
 return <div className="ui-choice" role="radiogroup" aria-label="Wo soll man das Ergebnis sehen?">
  <p><b>Vorher einmal: Wo soll man das Ergebnis sehen?</b></p>
  <button role="radio" aria-checked={value==='show'} onClick={()=>onChange('show')}><b>Bei uns ansehen</b><small>Studio baut nach jedem Übernehmen den aktuellen Stand und zeigt ihn unter einer festen Adresse.</small></button>
  <button role="radio" aria-checked={value==='manual'} onClick={()=>onChange('manual')}><b>Wir stellen es selbst online</b><small>Nach dem Übernehmen macht es jemand aus dem Team und tippt „Ist jetzt online“.</small></button>
 </div>;
}
const busyText=(what:string)=>({submit:'Die Änderung wird geprüft und zur Freigabe gegeben …',integrate:'Die Änderung wird übernommen …',update:'Wird auf den neuen Stand gebracht …',
 vote:'Wird gespeichert …',message:'Wird beauftragt …'} as Record<string,string>)[what]??'Einen Moment …';

/** Files and lines of a change; approve it, or send it back with a note. */
function ChangeView({studio,title,load,onClose,approve,reject,coder,task}:{studio:Studio;title:string;load:()=>Promise<string|{diff:string;preview:string}>;onClose:()=>void;task:string;
 approve:{label:string;hint:string;askOnline?:boolean;run:(live?:'show'|'manual')=>Promise<void>};reject?:(note:string)=>Promise<void>;coder?:string}){
 const [diff,setDiff]=useState<string|null>(null),[preview,setPreview]=useState(''),[error,setError]=useState(''),[note,setNote]=useState(''),[busy,setBusy]=useState(false);
 const [live,setLive]=useState<'show'|'manual'|null>(null);
 useEffect(()=>{let alive=true;load().then(d=>{if(!alive)return;if(typeof d==='string')setDiff(d);else{setDiff(d.diff);setPreview(d.preview);}}).catch(e=>{if(alive)setError((e as Error).message);});return()=>{alive=false;};},[]);// eslint-disable-line react-hooks/exhaustive-deps
 const files=useMemo(()=>splitDiff(diff??''),[diff]);
 const room=studio.room!,outside=outsideScope(diff??'',room.meta.scope,room.neighbours);
 async function back(){
  if(reject){setBusy(true);try{await reject(note.trim());}finally{setBusy(false);}return;}
  // Own change: the note goes to the colleague in the task's conversation.
  setBusy(true);setError('');
  try{const id=newId(),sent=await api<{ask?:string|null}>('/api/room',{action:'message',id,project:room.project.id,topicTask:task,body:(coder?'@'+coder+' ':'')+note.trim()});
   if(sent.ask&&studio.runs.configured)await api('/api/agent-runs',{project:room.project.id,agent:sent.ask,message:id});await studio.reload();await studio.reloadRuns();onClose();}
  catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <Dialog title={title} onClose={onClose} wide>
  {diff===null&&!error&&<p className="ui-loading">Die Änderung wird geholt …</p>}
  <ErrorLine text={error}/>
  {diff!==null&&!files.length&&<p className="ui-muted">Noch keine Änderung im Code.</p>}
  {preview&&<a className="ui-btn" href={preview} target="_blank" rel="noreferrer">Vorschau öffnen</a>}
  {outside.length>0&&<p className="ui-warn">Ändert Dateien außerhalb des Bereichs dieses Projekts: {outside.map(o=>o.file+(o.owner?' ('+o.owner+')':'')).join(', ')}</p>}
  {files.map(f=><details key={f.name} className="ui-file" open={files.length<=3}><summary><b>{f.name}</b><small>+{f.added} −{f.removed}</small></summary>
   <pre>{f.lines.map((l,i)=><span key={i} className={l.startsWith('+')?'add':l.startsWith('-')?'del':l.startsWith('@@')?'hunk':''}>{l+'\n'}</span>)}</pre></details>)}
  {diff!==null&&files.length>0&&<div className="ui-decide">
   {approve.askOnline&&<OnlineChoice value={live} onChange={setLive}/>}
   <Field label={reject?'Was soll anders werden?':'Zurück an '+(coder??'das Team')+': was soll anders werden?'}><textarea rows={2} value={note} onChange={e=>setNote(e.target.value)} maxLength={4000}/></Field>
   <div className="ui-actions">
    <button className="ui-btn" disabled={busy||!note.trim()} onClick={()=>void back()}>{reject?'Änderungen wünschen':'Zurückgeben'}</button>
    <button className="ui-btn primary" disabled={busy||!!approve.askOnline&&!live} onClick={()=>{setBusy(true);void approve.run(live??undefined).finally(()=>setBusy(false));}}>{approve.label}</button>
   </div>
   {approve.hint&&<small className="ui-muted">{approve.hint}</small>}
  </div>}
 </Dialog>;
}
function EditTask({studio,detail,onClose,onSaved}:{studio:Studio;detail:TaskDetail;onClose:()=>void;onSaved:()=>void}){
 const t=detail.task;
 const [title,setTitle]=useState(t.title),[description,setDescription]=useState(t.description),[criteria,setCriteria]=useState(t.contract.criteria),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function save(e:React.FormEvent){
  e.preventDefault();setBusy(true);setError('');
  try{await api('/api/team',{action:'contract',task:t.id,revision:t.contract.revision,title:title.trim(),description,kind:t.contract.kind,criteria,requiresReview:t.contract.requiresReview,blocked:t.contract.blocked,cancelled:t.contract.cancelled});
   await studio.reload();onSaved();onClose();}
  catch(err){setError((err as Error).message);}finally{setBusy(false);}
 }
 return <Dialog title="Aufgabe bearbeiten" onClose={onClose}><form className="ui-form" onSubmit={save}>
  <Field label="Titel"><input value={title} onChange={e=>setTitle(e.target.value)} required maxLength={160}/></Field>
  <Field label="Worum es geht"><textarea rows={4} value={description} onChange={e=>setDescription(e.target.value)} maxLength={12000}/></Field>
  <Field label="Fertig, wenn …"><textarea rows={2} value={criteria} onChange={e=>setCriteria(e.target.value)} maxLength={4000}/></Field>
  <ErrorLine text={error}/>
  <div className="ui-actions"><button type="button" className="ui-btn" onClick={onClose}>Abbrechen</button><button className="ui-btn primary" disabled={busy||!title.trim()}>Speichern</button></div>
 </form></Dialog>;
}

/** Tasks without code: write down what came out, or approve someone else's result. */
function ResultForm({studio,detail,mine,onClose,onSaved}:{studio:Studio;detail:TaskDetail;mine:boolean;onClose:()=>void;onSaved:()=>void}){
 const t=detail.task,result=t.completion.result;
 const [body,setBody]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [id]=useState(newId);
 async function call(data:Record<string,unknown>){setBusy(true);setError('');try{await api('/api/team',{task:t.id,...data});await studio.reload();onSaved();onClose();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 const deciding=!mine&&result&&result.state!=='approved';
 return <Dialog title={deciding?'Ergebnis ansehen':'Ergebnis festhalten'} onClose={onClose}>
  {result?.body&&<blockquote className="ui-quote">{result.body}</blockquote>}
  {deciding?<>
   <Field label="Rückmeldung (optional)"><textarea rows={2} value={body} onChange={e=>setBody(e.target.value)} maxLength={4000}/></Field>
   <ErrorLine text={error}/>
   <div className="ui-actions"><button className="ui-btn" disabled={busy||!body.trim()} onClick={()=>void call({action:'vote',result:result!.id,decision:'changes',body})}>Änderungen wünschen</button>
    <button className="ui-btn primary" disabled={busy} onClick={()=>void call({action:'vote',result:result!.id,decision:'approved',body})}>Freigeben</button></div>
  </>:<>
   <Field label="Was ist herausgekommen?"><textarea rows={5} value={body} onChange={e=>setBody(e.target.value)} maxLength={12000}/></Field>
   <ErrorLine text={error}/>
   <div className="ui-actions"><button className="ui-btn" onClick={onClose}>Abbrechen</button><button className="ui-btn primary" disabled={busy||!body.trim()} onClick={()=>void call({action:'result',id,body,revision:t.contract.revision})}>Festhalten</button></div>
  </>}
 </Dialog>;
}

/** 1.234.567 as "1,2 Mio.", 45.300 as "45 Tsd." – a feeling for the size, not an exact figure. */
const tokens=(n:number)=>n>=1e6?(n/1e6).toFixed(1).replace('.',',')+' Mio.':n>=1000?Math.round(n/1000)+' Tsd.':String(n);
