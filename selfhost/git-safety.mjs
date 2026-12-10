// Git on job copies, safely (security review, 09.12.2026).
// On the server worker project code runs as a separate user that may write everything in its copy, including the
// `.git` file that tells Git where the repository is. Git commands of the worker itself (status, diff, add, commit,
// push …) must never read a Git directory or settings planted there: a redirected `.git` with core.fsmonitor,
// core.sshCommand, diff.external, a pager or a filter would run commands as the worker. So every Git command of the
// worker on a copy names the trusted Git directory (repo/.git/worktrees/<name>, which jobs never see) and the copy
// explicitly, after checking that the copy still points there, and switches off everything that could start a program.
import {lstatSync,readFileSync,realpathSync,readdirSync} from 'node:fs';
import path from 'node:path';

const fail=()=>new Error('Die Arbeitskopie zeigt nicht mehr auf ihr Repository. Aus Sicherheitsgründen gestoppt; bitte die Arbeitskopie neu anlegen.');
const same=(a,b)=>process.platform==='win32'?a.toLowerCase()===b.toLowerCase():a===b;
const real=p=>{try{return realpathSync(p);}catch{throw fail();}};
function smallFile(file){
 let stat;try{stat=lstatSync(file);}catch{throw fail();}
 if(!stat.isFile()||stat.isSymbolicLink()||stat.size>4096)throw fail();
 return readFileSync(file,'utf8').trim();
}

/** Settings that keep Git from starting any program on the worker's behalf, whatever a copy contains. */
export function safeGitConfig(noHooks){
 return ['-c','core.fsmonitor=false','-c',`core.hooksPath=${noHooks}`,'-c','diff.external=','-c','core.pager=cat',
  '-c','pager.status=false','-c','pager.diff=false','-c','core.untrackedCache=false','-c','protocol.ext.allow=never',
  '-c','submodule.recurse=false','-c','fetch.recurseSubmodules=false','-c','diff.ignoreSubmodules=all','-c','status.submoduleSummary=false'];
}

/**
 * The trusted Git directory of a copy, or an error. The copy's `.git` must be a plain file naming
 * <repo>/.git/worktrees/<name> of one of the given (trusted) repositories, and that directory's own records
 * (gitdir, commondir), which only the worker can write, must point back to exactly this copy and that repository.
 */
export function trustedCopyGit(dir,repositories){
 const workTree=real(dir),gitFile=path.join(workTree,'.git');
 const named=/^gitdir: (.+)$/.exec(smallFile(gitFile));if(!named)throw fail();
 const admin=real(path.resolve(workTree,named[1]));
 const worktrees=path.dirname(admin),gitDir=path.dirname(worktrees);
 if(path.basename(worktrees)!=='worktrees')throw fail();
 const trusted=repositories.map(repo=>{try{return realpathSync(path.join(repo,'.git'));}catch{return null;}}).filter(Boolean);
 if(!trusted.some(g=>same(g,gitDir)))throw fail();
 const back=smallFile(path.join(admin,'gitdir'));
 if(!same(real(path.resolve(admin,back)),gitFile))throw fail();
 const common=smallFile(path.join(admin,'commondir'));
 if(!same(real(path.resolve(admin,common)),gitDir))throw fail();
 return {gitDir:admin,workTree};
}

/**
 * A repository inside the copy (`sub/.git`, as a folder or a file) would be recorded by `git add` as a submodule
 * entry; Git commands that look into submodules then run that repository's own settings (filters, fsmonitor …) as the
 * worker. Refused before every `add` (review, 09.12.2026). Links are not followed.
 */
export function assertNoNestedRepository(root){
 const stack=[root];
 while(stack.length){
  const dir=stack.pop();
  for(const entry of readdirSync(dir,{withFileTypes:true})){
   const full=path.join(dir,entry.name);
   if(entry.name.toLowerCase()==='.git'&&dir!==root)throw new Error('In der Arbeitskopie liegt ein eigenes Git-Repository („'+path.relative(root,full).split(path.sep).join('/')+'“). Aus Sicherheitsgründen gestoppt; bitte diesen Ordner entfernen.');
   if(entry.isDirectory()&&!entry.isSymbolicLink()&&!(dir===root&&entry.name==='.git'))stack.push(full);
  }
 }
}
/** Submodule entries (mode 160000) in `git ls-files -s -z` output. */
export function gitlinks(listing){
 return listing.split('\0').filter(line=>line.startsWith('160000 ')).map(line=>line.slice(line.indexOf('\t')+1));
}
export const GITLINK_REFUSED='Die Arbeitskopie enthält ein eingebettetes Repository (Submodul). Das unterstützt der Team-Server aus Sicherheitsgründen nicht; bitte entfernen.';
