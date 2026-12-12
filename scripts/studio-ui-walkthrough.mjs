// Walk through the Studio app like a newcomer, on a throwaway local server (never production):
// start → create a project → hire → ask the lead → a test agent proposes a plan → accept → the colleague starts.
// Phone (390 px) and desktop (1440 px). Fails on any page error. Screenshots go to the given folder.
//
// Usage: node scripts/studio-ui-walkthrough.mjs <screenshot-folder>
//   PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs  CHROME=/path/to/chrome   (optional)
// Requires a built app: npm run studio:build
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomBytes,randomUUID} from 'node:crypto';
import {createStudioServer} from '../selfhost/server.mjs';
import {openStore,digest,passwordHash} from '../selfhost/store.mjs';
import {queueShowcases} from '../selfhost/showcase.mjs';

const out=path.resolve(process.argv[2]??'studio-walkthrough');mkdirSync(out,{recursive:true});
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const dir=mkdtempSync(path.join(os.tmpdir(),'studio-walkthrough-')),filename=path.join(dir,'s.sqlite');
const db=openStore(filename,{seedProjects:false}),me=randomUUID(),colleague=randomUUID(),session=randomBytes(32).toString('base64url'),worker='w'.repeat(43);
db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?)').run(me,'Neu','neu@fixture.invalid',passwordHash(randomBytes(12).toString('hex')),'owner',Date.now());
db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?)').run(colleague,'Lena Weber','lena@fixture.invalid',passwordHash(randomBytes(12).toString('hex')),'member',Date.now());
db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(session),me,Date.now()+3600000);db.close();
const app=createStudioServer({filename,origin:'http://127.0.0.1:4466',previewOrigin:'http://127.0.0.1:4467',resetMailer:null,hermesWorkers:[{owner:me,token:worker}]});
await new Promise(r=>app.server.listen(4466,'127.0.0.1',r));await new Promise(r=>app.previewServer.listen(4467,'127.0.0.1',r));
const host='http://127.0.0.1:4466',errors=[];
// The app runs under a Content-Security-Policy: any blocked script, style, image or connection is a failure.
const watch=(page,name)=>{page.on('pageerror',e=>errors.push(name+': '+e.message));page.on('console',m=>{if(/Content.Security.Policy|Refused to/i.test(m.text()))errors.push(name+': CSP: '+m.text());});};
const post=async(route,body,token)=>{const r=await fetch(host+route,{method:'POST',headers:{Origin:host,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{Cookie:'studio_session='+session})},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw new Error(route+': '+d.error);return d;};
const browser=await chromium.launch({...(process.env.CHROME?{executablePath:process.env.CHROME}:{}),args:['--no-sandbox']});
async function screen(name,url,width,act=async()=>{},options={}){
 const ctx=await browser.newContext({viewport:{width,height:width>1000?900:844},...options});
 await ctx.addCookies([{name:'studio_session',value:session,url:host}]);
 const page=await ctx.newPage();watch(page,name);
 await page.goto(host+url);await page.waitForTimeout(1200);await act(page);await page.waitForTimeout(800);
 const tapHighlight=await page.locator('button,a,input,textarea,select,summary,[role=button],[tabindex]').evaluateAll(elements=>
  elements.find(el=>getComputedStyle(el).webkitTapHighlightColor!=='rgba(0, 0, 0, 0)')?.outerHTML.split('>')[0]);
 if(tapHighlight)throw new Error(name+' hat noch eine Browser-Markierung beim Tippen: '+tapHighlight);
 const compressedHeading=await page.locator('.ui-bar').evaluateAll((bars,desktop)=>bars.some(bar=>{
  const title=bar.querySelector('.ui-bar-title b'),heading=bar.querySelector('.ui-bar-heading'),brand=bar.querySelector('.ui-brand');
  return title.scrollWidth>title.clientWidth||getComputedStyle(title).whiteSpace==='nowrap'||
   (!desktop&&heading.getBoundingClientRect().top<brand.getBoundingClientRect().bottom);
 }),width>=1000);
 if(compressedHeading)throw new Error(name+' hat einen abgeschnittenen Titel oder Titel neben dem Logo.');
 // The header must keep its full height, also in a scrolling screen: a squeezed header lets the title run over the content.
 const squeezed=await page.locator('.ui-bar').evaluateAll(bars=>bars.some(bar=>bar.getBoundingClientRect().height<bar.scrollHeight-1));
 if(squeezed)throw new Error(name+': Die Kopfzeile ist zusammengedrückt, der Titel läuft über den Inhalt.');
 await page.screenshot({path:path.join(out,name+'.png')});const text=await page.locator('body').innerText();await ctx.close();return text;
}
const expect=(text,what)=>{if(!text.includes(what))throw new Error('Nicht gefunden: '+what);};
async function checkScrollHint(page,selector,name){
 const screen=page.locator(selector),arrow=screen.getByRole('button',{name:'Weiter nach unten',exact:true});
 await screen.evaluate(el=>{el.scrollTop=0;});
 await arrow.waitFor({state:'visible'});
 const box=await arrow.boundingBox();
 const viewport=page.viewportSize();
 if(!box||box.width<44||box.height<44||box.x+box.width>viewport.width||box.y+box.height>viewport.height)
  throw new Error(name+' zeigt den Pfeil nicht vollständig im sichtbaren Bereich.');
 await page.screenshot({path:path.join(out,name+'.png')});
 await arrow.tap();
 await page.waitForFunction(selector=>document.querySelector(selector).scrollTop>0,selector);
 await screen.evaluate(el=>{el.scrollTo({top:el.scrollHeight,behavior:'instant'});});
 await arrow.waitFor({state:'hidden'});
}
try{
 expect(await screen('01-start','/',390,async page=>{
  await page.getByText('Keine aktiven Projekte.',{exact:true}).waitFor();
  if(await page.getByRole('button',{name:'Weiter nach unten',exact:true}).isVisible())throw new Error('Pfeil trotz kurzer Zentrale.');
 }),'Keine aktiven Projekte');
 expect(await screen('01b-project-create','/',390,async page=>{
  await page.getByRole('button',{name:'Projekt anlegen',exact:true}).click();
  if(await page.getByRole('checkbox',{name:'Lena Weber'}).isChecked())throw new Error('Studio-Konto war vorausgewählt.');
 }),'Wer ist dabei?');
 const project=(await post('/api/room',{action:'create',id:randomUUID(),title:'Café Sonne',description:'Eine Website'})).project;
 expect(await screen('02-project','/?p='+project,390,async p=>{
  const stream=p.locator('.ui-stream'),portrait=stream.locator('.ui-intro .ui-face');
  const [chat,face]=await Promise.all([stream.boundingBox(),portrait.boundingBox()]);
  if(!chat||!face||face.y<chat.y||face.y+face.height>chat.y+chat.height||
     await stream.evaluate(el=>el.scrollTop)!==0)throw new Error('Begrüßung im leeren Chat ist beim Öffnen abgeschnitten.');
  const team=p.getByRole('button',{name:'Team',exact:true}),agent=p.getByRole('button',{name:/Herr Grau · Leitung/});
  const compactHeight=await stream.evaluate(el=>el.clientHeight);
  if(await team.getAttribute('aria-expanded')!=='false'||!await agent.locator('.ui-face').isVisible())throw new Error('Die Team-Leiste öffnet nicht kompakt mit sichtbarem Agenten.');
  await team.tap();
  await agent.getByText('Leitung',{exact:true}).waitFor();
  if(compactHeight-await stream.evaluate(el=>el.clientHeight)<60)throw new Error('Die kompakte Leiste schafft zu wenig Platz.');
  await team.tap();
  await agent.getByText('Leitung',{exact:true}).waitFor({state:'hidden'});
  const tab=p.getByRole('tab',{name:'Chat',exact:true});
  await tab.tap();
  if(await tab.evaluate(el=>el.matches(':focus-visible')))throw new Error('Antippen zeigt den Tastaturrahmen.');
  await p.keyboard.press('Tab');
  await tab.focus();
  if(await tab.evaluate(el=>getComputedStyle(el).outlineColor)!=='rgb(17, 18, 37)'||
     await tab.evaluate(el=>getComputedStyle(el).outlineStyle)!=='solid')throw new Error('Sichtbarer Tastaturrahmen fehlt.');
  await tab.blur();
 },{viewport:{width:390,height:620},isMobile:true,hasTouch:true}),'Ich bin Herr Grau, eure Projektleitung');
 expect(await screen('03-hire','/?p='+project,390,async p=>{await p.getByRole('button',{name:'Team',exact:true}).click();await p.getByRole('button',{name:'Team erweitern',exact:true}).click();await p.getByRole('button',{name:'Agent einstellen',exact:true}).click();}),'Gestaltung und Text');
 for(const [name,role,face] of [['Otto','developer','otto'],['Frau Kern','reviewer','frau-kern']])
  await post('/api/room',{action:'agent',id:randomUUID(),project,name,role,avatarPresetId:face,model:'x',permissions:{readProject:true,writeMessages:true,manageTasks:false,editCode:false,prepareReviews:false,delegateAgents:false}});
 const room=await (await fetch(host+'/api/room?project='+project,{headers:{Cookie:'studio_session='+session}})).json(),lead=room.agents.find(a=>a.lead);
 expect(await screen('direktchat-agent-390','/?p='+project+'&chat=agent:'+lead.id,390,async p=>{
  const portrait=p.locator('.ui-intro img');
  await p.waitForFunction(()=>document.querySelector('.ui-intro img')?.naturalWidth>0);
  await p.screenshot({path:path.join(out,'direktchat-agent-bild-390.png')});
  await p.route('**/herr-grau.webp',route=>route.abort());
  await p.reload();
  await p.waitForFunction(()=>document.querySelector('.ui-intro img[src$="herr-grau-sm.webp"]')?.naturalWidth>0);
  await portrait.waitFor();
  await p.getByRole('button',{name:'Profil von Herr Grau'}).click();
  await p.getByRole('dialog',{name:'Herr Grau'}).waitFor();
  await p.getByRole('button',{name:'Schließen'}).click();
  await p.route('**/herr-grau-sm.webp',route=>route.abort());
  await p.reload();
  await p.locator('.ui-intro .ui-face').getByText('HG',{exact:true}).waitFor();
 }),'Leitung · privat');
 const message=randomUUID();
 await post('/api/room',{action:'message',id:message,project,body:'@Herr Grau Wir brauchen eine Website mit Öffnungszeiten.'});
 await post('/api/agent-runs',{project,agent:lead.id,message});
 const job=(await post('/api/agent-worker/claim',{},worker)).job;
 await post('/api/agent-worker/tool',{run:job.run,lease:job.lease,callId:randomUUID().slice(0,16),tool:'plan.propose',args:{goal:'Website für das Café',tasks:[
  {title:'Startseite mit Öffnungszeiten für das Café und alle Veranstaltungen im ganzen Jahr',done_when:'Öffnungszeiten stehen oben.',kind:'code',who:'Otto'},{title:'Texte liefern',done_when:'Zwei Sätze liegen vor.',kind:'general',who:'Mensch'}],hire:[]}},worker);
 await post('/api/agent-worker/finish',{run:job.run,lease:job.lease,status:'completed',output:'Gerne, hier ist ein Plan.'},worker);
 for(const width of [320,390,768,1440]){
  expect(await screen('zentrale-'+width,'/',width,async p=>{
   const row=p.getByRole('button',{name:/Website für das Café.*Plan prüfen/});
   await row.waitFor();
   if(await p.locator('.ui-start').evaluate(e=>e.scrollWidth>e.clientWidth))throw new Error('Zentrale zu breit');
  }),'Wartet auf dich'.toUpperCase());
 }
 expect(await screen('entscheidung','/',390,async p=>{
  await p.getByRole('button',{name:/Website für das Café.*Plan prüfen/}).click();
 }),'Plan annehmen');
 expect(await screen('projekt-entscheidung','/',390,async p=>{
  await p.locator('.ui-project-grid .project').first().tap();
  await p.getByRole('button',{name:/Website für das Café.*Vorschlag prüfen/}).tap();
 },{hasTouch:true,isMobile:true}),'Plan annehmen');
 expect(await screen('04-plan','/?p='+project,390,async p=>{
  const bottom=await p.locator('.ui-stream').evaluate(el=>el.scrollHeight-el.clientHeight-el.scrollTop);
  if(bottom>1)throw new Error('Chat öffnet nicht bei der neuesten Nachricht.');
 }),'Plan annehmen');
 const accepted=await screen('05-accepted','/?p='+project,390,async p=>{
  await p.getByText('Plan annehmen').click();
  // The project has no code yet: Otto is not started (08.12.2026), the plan is accepted and the task waits for the setup.
  await p.getByRole('button',{name:'Öffnen ›'}).first().waitFor();
  const stream=p.locator('.ui-stream');
  const atBottom=el=>el.scrollHeight-el.clientHeight-el.scrollTop<2;
  await p.waitForFunction(atBottom,await stream.elementHandle());
  const team=p.getByRole('button',{name:'Team',exact:true});
  await team.click();
  await p.waitForFunction(atBottom,await stream.elementHandle());
  await stream.evaluate(el=>{el.scrollTop=0;});
  await p.waitForFunction(()=>document.querySelector('.ui-stream').scrollTop===0);
  await team.click();
  await p.getByRole('button',{name:'Team',exact:true,expanded:false}).waitFor();
  if(await stream.evaluate(el=>el.scrollTop)!==0)throw new Error('Die Team-Leiste hat beim Lesen älterer Nachrichten den Chat verschoben.');
 },{viewport:{width:390,height:620}});
 expect(accepted,'Öffnen ›');expect(accepted,'Otto');
 if(accepted.includes('@Otto bitte übernimm'))throw new Error('Otto wurde ohne Code des Projekts beauftragt.');
 for(const width of [320,390,768,1440]){
  await screen('projekt-ueberblick-'+width,'/?p='+project+'&tab=overview',width,async p=>{
   await p.locator('.ui-overview').waitFor();
   const fit=await p.locator('.ui-tabs').evaluate(el=>el.scrollWidth<=el.clientWidth&&
    [...el.children].every(b=>b.getBoundingClientRect().height>=44));
   if(!fit||await p.locator('.ui-overview').evaluate(el=>el.scrollWidth>el.clientWidth))throw new Error('Überblick passt nicht bei '+width);
   if(width<1000){
    const list=p.locator('.ui-overview');
    await p.locator('#members summary').tap();
    await p.locator('#members').scrollIntoViewIfNeeded();
    const before=await list.evaluate(el=>el.scrollTop);
    await p.locator('#members').getByText('Otto',{exact:true}).tap();
    await p.getByRole('button',{name:'Zurück',exact:true}).tap();
    await list.waitFor();
    if(!await p.locator('#members').evaluate(el=>el.open)||Math.abs(await list.evaluate(el=>el.scrollTop)-before)>2)
     throw new Error('Rückweg zum Team verschoben');
    await p.locator('#members summary').tap();
    await p.getByRole('tab',{name:/Aufgaben/}).tap();
    await p.getByText('Startseite mit Öffnungszeiten').first().tap();
    await p.getByRole('button',{name:'Zurück',exact:true}).tap();
    await p.locator('.ui-tasks').waitFor();
    await p.getByRole('tab',{name:'Überblick'}).tap();
   }
  },width<1000?{hasTouch:true,isMobile:true}:{});
 }
 expect(await screen('06-tasks','/?p='+project+'&tab=tasks',390),'Startseite mit Öffnungszeiten');
 expect(await screen('07-info','/?p='+project+'&info=1',390),'GitHub einrichten');
 expect(await screen('07b-new-code','/?p='+project+'&info=1',390,async p=>{
  const input=p.getByLabel('Link zu deinem Projekt auf GitHub'),arrow=p.getByRole('button',{name:'Weiter nach unten',exact:true});
  await p.locator('.ui-screen.info').evaluate(el=>{el.scrollTop=0;});
  await arrow.waitFor({state:'visible'});await input.focus();await arrow.waitFor({state:'hidden'});
  await input.scrollIntoViewIfNeeded();}),'Auf GitHub anlegen');
 expect(await screen('06b-task','/?p='+project+'&tab=tasks',320,async p=>{
  await p.getByText('Startseite mit Öffnungszeiten').first().click();
  const more=p.getByRole('button',{name:'Mehr',exact:true});
  await more.click();
  const [menu,button]=await Promise.all([p.locator('.ui-popover').boundingBox(),more.boundingBox()]);
  if(!menu||!button||menu.y<button.y+button.height)throw new Error('Aufgabenmenü liegt über dem Knopf.');
  await more.click();
  // "Bereit zum Bauen": three lines, exactly one button for the first open item, compact on a small phone.
  const now=p.locator('.ui-now');
  if(await now.locator('.ui-ready li').count()!==3)throw new Error('Checkliste „Bereit zum Bauen“ hat nicht drei Zeilen.');
  if(await now.getByRole('button').count()!==1||!await now.getByRole('button',{name:'GitHub einrichten',exact:true}).isVisible())throw new Error('Im Kasten Jetzt steht nicht genau ein Knopf „GitHub einrichten“.');
  const box=await now.boundingBox();if(!box||box.height>260)throw new Error('Checkliste ist auf dem Handy zu hoch.');
 }),'Bereit zum Bauen? Danach kannst du Otto beauftragen.');
 // "Bei uns ansehen": a server workplace builds the shared state; the fixed address shows it.
 const device=randomUUID(),deviceToken=randomUUID();
 app.db.prepare('INSERT INTO devices(id,owner,name,hash,seen,revoked) VALUES(?,?,?,?,?,0)').run(device,me,'Server',digest(deviceToken),Date.now());
 app.db.prepare("INSERT INTO jobs(id,owner,device,project,action,payload,status,created,result) VALUES(?,?,?,?,'probe','{}','completed',?,'{}')").run(randomUUID(),me,device,project,Date.now());
 const meta=(await (await fetch(host+'/api/room?project='+project,{headers:{Cookie:'studio_session='+session}})).json()).meta;
 await post('/api/team',{action:'live',project,revision:meta.revision,live:'show'});queueShowcases(app.db);
 const show=(await post('/api/runner/poll',{},deviceToken)).job;
 await post('/api/runner/report',{id:show.id,lease:show.lease,ok:true,result:{previewBundle:{'index.html':Buffer.from('<!doctype html><meta charset="utf-8"><body style="font-family:sans-serif;padding:40px"><h1>Café Sonne</h1><p>Mo–Fr 7–18 Uhr</p></body>').toString('base64')}}},deviceToken);
 expect(await screen('07c-ansehen','/?p='+project+'&info=1',390),'Ansehen ›');
 const url=(await (await fetch(host+'/api/room?project='+project,{headers:{Cookie:'studio_session='+session}})).json()).showcase.url;
 const page=await browser.newPage();await page.goto(url);expect(await page.locator('body').innerText(),'Mo–Fr 7–18 Uhr');await page.screenshot({path:path.join(out,'07d-seite.png')});await page.close();
 expect(await screen('08-account','/?page=account&bereich=ki',390),'Einmal verbinden, dann kann jeder Agent');
 const longTitle='Internes Projekt mit ausführlichem Namen für beide Projektgruppen';
 const internal=(await post('/api/room',{action:'create',id:randomUUID(),title:longTitle,description:'Nur für das eigene Team'})).project;
 expect(await screen('projektname-lang-320','/?p='+internal,320),longTitle);
 const team=await browser.newContext({viewport:{width:390,height:844}});
 await team.addCookies([{name:'studio_session',value:session,url:host}]);
 const leadPage=await team.newPage();watch(leadPage,'Projektteam');
 await leadPage.goto(host+'/?p='+project+'&info=1');
 await leadPage.getByRole('button',{name:'+ Team erweitern',exact:true}).click();
 const dialog=leadPage.getByRole('dialog');
 await dialog.getByLabel('Studio-Konto').waitFor();
 await leadPage.screenshot({path:path.join(out,'team-erweitern-390.png')});
 await dialog.getByLabel('Studio-Konto').selectOption(colleague);
 await dialog.getByRole('button',{name:'Dazunehmen',exact:true}).click();
 await leadPage.getByText('Lena Weber',{exact:true}).waitFor();
 await leadPage.getByRole('button',{name:'+ Team erweitern',exact:true}).click();
 await dialog.getByLabel('E-Mail',{exact:true}).fill('fruehschicht@fixture.invalid');
 await dialog.getByRole('button',{name:'Einladungslink erstellen'}).click();
 const inviteField=dialog.getByLabel('Einladungslink');
 await inviteField.waitFor();
 const guest=await browser.newContext({viewport:{width:390,height:844}});
 const guestPage=await guest.newPage();watch(guestPage,'Einladung');
 await guestPage.goto(await inviteField.inputValue());
 await guestPage.getByLabel('Dein Name',{exact:true}).fill('Robin Früh');
 await guestPage.locator('input[name=password]').fill(randomBytes(14).toString('hex'));
 await guestPage.getByRole('button',{name:'Beitreten'}).click();
 await guestPage.waitForURL(host+'/?p='+project);
 await guestPage.getByRole('button',{name:'Projektinfo'}).waitFor();
 const guestRooms=await guestPage.request.get(host+'/api/rooms').then(r=>r.json());
 if(guestRooms.rooms.map(r=>r.id).join(',')!==project)throw new Error('Einladung hat andere Projekte geöffnet.');
 await dialog.getByRole('button',{name:'Schließen'}).click();
 await leadPage.getByRole('button',{name:'Robin Früh verwalten'}).click();
 leadPage.once('dialog',d=>d.accept());
 await dialog.getByRole('button',{name:'Aus dem Projekt nehmen'}).click();
 await leadPage.getByRole('button',{name:'Robin Früh verwalten'}).waitFor({state:'hidden'});
 const afterRemoval=await guestPage.request.get(host+'/api/room?project='+project);
 if(afterRemoval.status()!==403)throw new Error('Projekt bleibt nach dem Herausnehmen sichtbar.');
 await guestPage.waitForURL(host+'/');
 await guestPage.getByText('Keine aktiven Projekte',{exact:false}).first().waitFor();
 await guest.close();await team.close();
 expect(await screen('direktchat-mensch-320','/?p='+project+'&chat=member:'+colleague,320),'Nur ihr zwei lest hier.');

 for(const width of [390,1440]){
  expect(await screen('projektinfo-'+width,'/?p='+project+'&info=1',width,async p=>{
   const person=p.getByText('Lena Weber',{exact:true}).last(); // desktop: also in the conversations column
   await person.scrollIntoViewIfNeeded();
  }),'Macht mit');
  expect(await screen('mein-konto-team-'+width,'/?page=account&bereich=verwaltung',width,async p=>{
   const section=p.locator('#invite');
   await section.getByRole('checkbox',{name:'Café Sonne'}).check();
   if(await section.getByRole('checkbox',{name:'Internes Projekt'}).isChecked())throw new Error('Falsches Projekt vorausgewählt.');
   await section.getByLabel('E-Mail',{exact:true}).fill('neues-mitglied@fixture.invalid');
   await section.getByRole('button',{name:'Einladen',exact:true}).scrollIntoViewIfNeeded();
  }),'Für welche Projekte?');
 }
 for(const width of [390,1440]){
  expect(await screen('konto-uebersicht-'+width,'/?page=account',width),'Studio verwalten');
 }
 expect(await screen('13-profil','/?page=account',390,async p=>{
  await p.getByRole('button',{name:'Profil',exact:true}).click();
  const png=await p.evaluate(()=>{
   const c=document.createElement('canvas');c.width=c.height=32;
   const g=c.getContext('2d');g.fillStyle='#305c42';g.fillRect(0,0,32,32);return c.toDataURL().split(',')[1];
  });
  await p.locator('input[type=file]').setInputFiles({name:'foto.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await p.getByRole('button',{name:'Foto speichern',exact:true}).click();
  await p.getByText('Foto gespeichert.',{exact:true}).waitFor();
  const src=await p.locator('.ui-profile-card img').getAttribute('src');
  await p.screenshot({path:path.join(out,'profilfoto-390.png')});
  if(!src||(await p.request.get(host+src)).status()!==200)throw new Error('Profilfoto fehlt.');
  const anonymous=await browser.newContext();
  try{if((await anonymous.request.get(host+src)).status()!==401)throw new Error('Profilfoto ist öffentlich.');}finally{await anonymous.close();}
  await p.getByRole('button',{name:'Foto entfernen',exact:true}).click();
  await p.getByText('Foto entfernt.',{exact:true}).waitFor();
  if((await p.request.get(host+src)).status()!==404)throw new Error('Entferntes Profilfoto ist noch abrufbar.');
  await p.getByRole('button',{name:'Zurück',exact:true}).click();
  await p.getByRole('navigation',{name:'Mein Konto',exact:true}).waitFor();
 }),'Mein Konto');
 expect(await screen('09-guide','/?page=guide',390),'Herr Grau plant');
 expect(await screen('11-start-with-projects','/',390),'Café Sonne');
 expect(await screen('10-desktop','/?p='+project+'&tab=tasks',1440),'Café Sonne');
 expect(await screen('14-scroll','/?page=guide',390,async p=>{
  const arrow=p.getByRole('button',{name:'Weiter nach unten',exact:true});
  await arrow.waitFor({state:'visible'});
  await arrow.click();
  await p.waitForFunction(()=>document.querySelector('.ui-screen.page').scrollTop>0);
  await p.locator('.ui-screen.page').evaluate(el=>{el.scrollTop=el.scrollHeight;});
  await arrow.waitFor({state:'hidden'});
  await p.emulateMedia({reducedMotion:'reduce'});
  const home=p.getByRole('link',{name:'SCHMAQQ Studio – Start'});
  if(await home.locator('svg g').first().evaluate(el=>getComputedStyle(el).animationName)!=='none')throw new Error('Logo bewegt sich trotz reduzierter Bewegung.');
  await home.click();
  await p.waitForURL(host+'/');
 }),'Café Sonne');
 expect(await screen('15-logo','/',390,async p=>{
  const logo=p.getByRole('link',{name:'SCHMAQQ Studio – Start'}),mark=logo.locator('svg');
  const box=await mark.boundingBox();
  await mark.click({position:{x:box.width-2,y:box.height/2}});
  const wave=await mark.locator('g').evaluateAll(parts=>parts.map(el=>({name:getComputedStyle(el).animationName,delay:parseFloat(el.style.animationDelay)})));
  if(wave[0].name!=='ui-mark-wave'||wave[0].delay<=wave.at(-1).delay)throw new Error('Logo-Welle beginnt nicht am rechten Tipp-Punkt.');
  await p.waitForTimeout(150);
  await p.screenshot({path:path.join(out,'schmaqq-rote-welle-390.png')});
 }),'Café Sonne');
 expect(await screen('12-navigation','/',390,async page=>{
  const open=page.getByRole('button',{name:/Menü öffnen/}),menu=page.getByRole('navigation',{name:'Menü',exact:true});
  if(await open.locator('.ui-face').textContent()!=='N'||!await open.locator('svg').isVisible())throw new Error('Menüknopf zeigt kein eindeutiges Kürzel mit Pfeil.');
  await open.click();await menu.getByRole('button',{name:'Schließen',exact:true}).click();await menu.waitFor({state:'hidden'});
  await open.click();await page.goBack();await menu.waitFor({state:'hidden'});
  await open.click();await page.keyboard.press('Escape');await menu.waitFor({state:'hidden'});
  await page.getByRole('button',{name:/Internes Projekt/}).first().click();
  await page.getByRole('button',{name:'Projektinfo',exact:true}).click();
  await page.getByRole('button',{name:'Mehr',exact:true}).click();
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Archivieren',exact:true}).click();
  await page.waitForURL(host+'/');
  await page.goBack();
  await page.getByText('Dieses Projekt ist archiviert.',{exact:true}).waitFor();
  await page.screenshot({path:path.join(out,'archivhinweis-390.png')});
 }),'Archiv öffnen');
 for(const width of [320,390]){
  const phone={hasTouch:true,isMobile:true,reducedMotion:'reduce',viewport:{width,height:620}};
  await screen('pfeil-projekt-ende-'+width,'/?p='+project+'&tab=overview',width,
   page=>checkScrollHint(page,'.ui-overview','pfeil-projekt-'+width),phone);
  await screen('pfeil-zentrale-ende-'+width,'/',width,async page=>{
   await page.route('**/api/team',route=>route.fulfill({json:{tasks:Array.from({length:8},(_,i)=>({
    id:'scroll-'+i,title:'Arbeit '+(i+1),project,assignee:me,status:'todo',
    contract:{kind:'general',cancelled:false,blocked:''},completion:{ready:false,result:null}
   }))}}));
   await page.reload();
   await page.getByRole('button',{name:'Alle 8 anzeigen'}).waitFor();
   await checkScrollHint(page,'.ui-start','pfeil-zentrale-'+width);
  },phone);
 }
 // Stress the list without creating persistent tasks or changing project membership.
 await screen('zentrale-20','/',390,async page=>{
  await page.route('**/api/team',route=>route.fulfill({json:{tasks:Array.from({length:20},(_,i)=>({
   id:'fixture-'+i,title:'Arbeit '+(i+1),project,assignee:me,status:'todo',
   contract:{kind:'general',cancelled:false,blocked:''},completion:{ready:false,result:null}
  }))}}));
  await page.reload();
  await page.getByRole('button',{name:'Alle 20 anzeigen'}).click();
  await page.getByText('Arbeit 20',{exact:true}).waitFor();
  if(await page.locator('.ui-inbox .ui-row').count()!==20)throw new Error('Unvollständige Aufgabenliste');
 });
 await screen('zentrale-ausfall','/',390,async page=>{
  await page.route('**/api/overview',route=>route.fulfill({status:503,json:{error:'Test'}}));
  await page.reload();
  await page.getByRole('alert').getByText('Nochmal').waitFor();
  if((await page.locator('body').innerText()).includes('Keine offenen Schritte'))throw new Error('Falsche Entwarnung');
  await page.unroute('**/api/overview');
  await page.getByRole('button',{name:'Nochmal'}).click();
  await page.getByRole('alert').waitFor({state:'hidden'});
 });
 if(errors.length)throw new Error('Fehler auf der Seite:\n'+errors.join('\n'));
 console.log('WALKTHROUGH=PASS ('+out+')');
}finally{await browser.close();app.server.close();app.previewServer.close();rmSync(dir,{recursive:true,force:true});}
