import test from 'node:test';
import assert from 'node:assert/strict';
import {readSource,saveSource} from './files.mjs';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';

test('a later external edit prevents saving an older revision',()=>{
 const root=mkdtempSync(path.join(tmpdir(),'studio-recovery-'));
 try{
  writeFileSync(path.join(root,'page.html'),'before');
  const original=readSource(root,'page.html');
  const write=saveSource(root,'page.html',original.revision,'after');
  const snapshot={...original,content:'after',revision:write.revision};
  writeFileSync(path.join(root,'page.html'),'external change');
  assert.throws(()=>saveSource(root,'page.html',snapshot.revision,'before'),/Speicherkonflikt/);
  assert.equal(readSource(root,'page.html').content,'external change');
 }finally{rmSync(root,{recursive:true,force:true});}
});
