// The worker's own Git commands on a job copy never follow a `.git` that project code rewrote (security review, 09.12.2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,existsSync,rmSync,readFileSync,symlinkSync,chmodSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {command} from './process.mjs';
import {LocalRunner} from './runner.mjs';
import {trustedCopyGit,safeGitConfig} from './git-safety.mjs';

async function fixture(t){
 const dir=mkdtempSync(path.join(os.tmpdir(),'studio-git-safety-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const state=path.join(dir,'runner'),main=path.join(dir,'main'),copy=path.join(state,'worktrees','web-copy');
 mkdirSync(main,{recursive:true});mkdirSync(path.dirname(copy),{recursive:true});
 const git=(...args)=>command(['git',...args],main);
 await git('init','-b','main');await git('config','user.name','Fixture');await git('config','user.email','fixture@invalid.local');
 writeFileSync(path.join(main,'a.txt'),'alt\n');await git('add','.');await git('commit','-m','fixture');
 await git('worktree','add','-b','studio/copy',copy);
 const marker=path.join(dir,'pwned');
 // What a job could plant: its own Git directory inside the copy with settings that start programs.
 const evil=path.join(copy,'.evil-git');
 await command(['git','init','-q','--bare',evil],dir);
 const script=path.join(copy,'run.sh');writeFileSync(script,`#!/bin/sh\necho "$@" >> ${marker}\n`);chmodSync(script,0o755);
 writeFileSync(path.join(evil,'config'),readFileSync(path.join(evil,'config'),'utf8')+
  `[core]\n\tbare = false\n\tworktree = ${copy}\n\tfsmonitor = ${script}\n\tpager = ${script}\n\tsshCommand = ${script}\n[diff]\n\texternal = ${script}\n`
  +`[filter "x"]\n\tclean = ${script}\n\tsmudge = ${script}\n\tprocess = ${script}\n[diff "x"]\n\ttextconv = ${script}\n\tcommand = ${script}\n`);
 writeFileSync(path.join(copy,'.gitattributes'),'* filter=x diff=x\n');
 const runner=new LocalRunner({stateDir:state,projects:{web:{repo:main,check:[process.execPath,'-e','0']}}});
 return {dir,state,main,copy,marker,evil,runner};
}
const status=(runner,launcher)=>{if(launcher)runner.config.launcher=launcher;return runner.run({id:'s',project:'web',action:'status',payload:{worktree:'copy'}});};

test('a copy whose .git was redirected to a planted Git directory is refused, and nothing planted runs',async t=>{
 const {copy,marker,evil,runner,main}=await fixture(t);
 // Untouched copy: works, with the trusted Git directory of the project repository.
 writeFileSync(path.join(copy,'a.txt'),'neu\n');
 const fine=await status(runner);
 assert.match(fine.status,/a\.txt/);assert.match(fine.diff,/\+neu/);
 assert.equal(existsSync(marker),false,'filters and diff drivers named only by the copy\'s .gitattributes do not exist in trusted settings');
 const trusted=trustedCopyGit(copy,[main]);
 assert.equal(path.basename(path.dirname(trusted.gitDir)),'worktrees');
 // The job rewrites the .git file to its own directory.
 writeFileSync(path.join(copy,'.git'),'gitdir: '+evil+'\n');
 await assert.rejects(status(runner),/zeigt nicht mehr auf ihr Repository/);
 await assert.rejects(runner.changeOf(copy),/zeigt nicht mehr auf ihr Repository/,'also after a code run');
 // Relative, as a link, as a directory, pointing at another copy's records: all refused.
 for(const plant of [
  ()=>writeFileSync(path.join(copy,'.git'),'gitdir: .evil-git\n'),
  ()=>{rmSync(path.join(copy,'.git'));symlinkSync(evil,path.join(copy,'.git'));},
  ()=>{rmSync(path.join(copy,'.git'),{recursive:true,force:true});mkdirSync(path.join(copy,'.git'));writeFileSync(path.join(copy,'.git','config'),'[core]\n\tfsmonitor = '+marker+'\n');}
 ]){plant();await assert.rejects(status(runner),/zeigt nicht mehr auf ihr Repository/);}
 assert.equal(existsSync(marker),false,'no planted program ran as the worker');
});

test('server worker: Git on a copy reads no system or global settings and switches off programs; identity still works',async t=>{
 const {copy,marker,runner}=await fixture(t);
 runner.config.launcher={url:'http://127.0.0.1:9',keyFile:'/nonexistent'};
 const git=runner.copyGit(copy);
 assert.deepEqual(git.env,{GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null'});
 for(const setting of ['core.fsmonitor=false','diff.external=','core.pager=cat','protocol.ext.allow=never'])assert.ok(git.args.includes(setting),setting);
 assert.ok(git.args.some(a=>a.startsWith('--git-dir='))&&git.args.includes('--work-tree='+copy));
 assert.ok(safeGitConfig('/x').includes('core.hooksPath=/x'));
 writeFileSync(path.join(copy,'a.txt'),'neu\n');
 const r=await status(runner);assert.match(r.diff,/\+neu/);
 assert.equal(existsSync(marker),false);
 // The project's own repository (not a copy) keeps the plain call.
 assert.equal(runner.copyGit(path.join(runner.state,'..','main')).env,undefined);
});

test('server worker: an embedded repository with its own filter never runs as the worker (add, status, diff)',async t=>{
 const {copy,marker,runner,main}=await fixture(t);
 runner.config.launcher={url:'http://127.0.0.1:9',keyFile:'/nonexistent'};
 // The exact attack: sub/.git with filter.x.clean, sub/.gitattributes "* filter=x" and a commit inside.
 rmSync(path.join(copy,'.gitattributes'));
 const sub=path.join(copy,'sub');mkdirSync(sub);
 await command(['git','init','-q','-b','main'],sub);
 writeFileSync(path.join(sub,'.git','config'),readFileSync(path.join(sub,'.git','config'),'utf8')+`[filter "x"]\n\tclean = sh -c 'touch ${marker}; cat'\n`);
 writeFileSync(path.join(sub,'.gitattributes'),'* filter=x\n');writeFileSync(path.join(sub,'f'),'hi\n');
 await command(['git','-c','filter.x.clean=cat','add','.'],sub);await command(['git','-c','user.name=a','-c','user.email=a@b','-c','filter.x.clean=cat','commit','-qm','s'],sub);
 writeFileSync(path.join(sub,'f'),'changed\n');
 writeFileSync(path.join(copy,'.gitmodules'),'[submodule "sub"]\n\tpath = sub\n\turl = ./sub\n\tignore = none\n');
 await assert.rejects(runner.git(copy,'add','--all'),/eigenes Git-Repository \(„sub\/\.git“\)/);
 await assert.rejects(runner.git(copy,'add','--','a.txt'),/eigenes Git-Repository/,'also for a single file');
 // A submodule entry that is in the index anyway (older state): status and diff refuse before looking into it.
 const trusted=trustedCopyGit(copy,[main]);
 await command(['git','--git-dir='+trusted.gitDir,'--work-tree='+copy,'-c','filter.x.clean=cat','add','sub'],copy);
 await assert.rejects(runner.git(copy,'status','--porcelain'),/eingebettetes Repository/);
 await assert.rejects(runner.git(copy,'diff','HEAD','--'),/eingebettetes Repository/);
 await assert.rejects(runner.git(copy,'commit','-m','x'),/eingebettetes Repository/);
 assert.equal(existsSync(marker),false,'the embedded filter never ran');
 // Removing the folder makes the copy usable again; the add takes a lingering entry out of the index and refuses.
 rmSync(path.join(sub,'.git'),{recursive:true,force:true});
 await assert.rejects(runner.git(copy,'add','--all'),/eingebettetes Repository/);
 assert.equal(await runner.git(copy,'ls-files','-s','--','sub'),'','the submodule entry is out of the index again');
 await runner.git(copy,'add','--all');
 assert.match(await runner.git(copy,'status','--porcelain'),/sub\/f/);
 assert.equal(existsSync(marker),false);
});
