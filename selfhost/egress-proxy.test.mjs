import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import tls from 'node:tls';
import {createEgressProxy,clientHelloHost} from './deploy/worker/egress-proxy.mjs';

// A real ClientHello as Node's TLS client sends it, for a given server name (or none).
function clientHello(servername){
 return new Promise((resolve,reject)=>{
  // Collect the whole first TLS record: under load it can arrive in pieces.
  const sink=net.createServer(s=>{let got=Buffer.alloc(0);s.on('data',d=>{got=Buffer.concat([got,d]);if(got.length>=5&&got.length>=5+got.readUInt16BE(3)){resolve(got.subarray(0,5+got.readUInt16BE(3)));s.destroy();sink.close();}});});
  sink.listen(0,'127.0.0.1',()=>{const c=tls.connect({host:'127.0.0.1',port:sink.address().port,...(servername===undefined?{}:{servername}),rejectUnauthorized:false});c.on('error',()=>{});});
  sink.on('error',reject);
 });
}

// Sends one CONNECT request and returns the proxy's status line, plus the tunnel if it opened.
function connectThrough(port,target){
 return new Promise((resolve,reject)=>{
  const socket=net.connect(port,'127.0.0.1',()=>socket.write(`CONNECT ${target} HTTP/1.1\r\nHost: ${target}\r\n\r\n`));
  let data='';socket.on('error',reject);
  socket.on('data',chunk=>{data+=chunk;const end=data.indexOf('\r\n\r\n');if(end>=0){socket.removeAllListeners('data');resolve({status:Number(data.split(' ')[1]),socket,rest:data.slice(end+4)});}});
  socket.on('close',()=>resolve({status:Number(data.split(' ')[1])||0,socket}));
 });
}

test('egress proxy tunnels only allowed hosts on 443 to public addresses',async t=>{
 // Upstream stand-in: an echo server. The proxy connects to it instead of the real address.
 const upstream=net.createServer(s=>s.pipe(s));await new Promise(r=>upstream.listen(0,'127.0.0.1',r));
 const resolved={'studio.schmaqq.com':['187.77.68.24'],'registry.npmjs.org':['104.16.1.35'],'github.com':['10.0.0.5'],'codeload.github.com':['140.82.121.10','127.0.0.1']};
 const denied=[];
 const proxy=createEgressProxy({
  lookup:(host,cb)=>resolved[host]?cb(null,resolved[host].map(address=>({address}))):cb(new Error('nx')),
  connect:()=>net.connect(upstream.address().port,'127.0.0.1'),log:m=>denied.push(m)});
 await new Promise(r=>proxy.listen(0,'127.0.0.1',r));const port=proxy.address().port;
 t.after(()=>{proxy.close();upstream.close();});

 const ok=await connectThrough(port,'studio.schmaqq.com:443');
 assert.equal(ok.status,200);
 const hello=await clientHello('studio.schmaqq.com');
 ok.socket.write(hello);const echoed=await new Promise(r=>ok.socket.once('data',d=>r(d)));assert.ok(Buffer.compare(echoed.subarray(0,hello.length),hello)===0,'the ClientHello reaches the site unchanged');ok.socket.destroy();

 assert.equal((await connectThrough(port,'example.com:443')).status,403,'Hosts outside the list are refused');
 assert.equal((await connectThrough(port,'studio.schmaqq.com:22')).status,403,'Only port 443');
 assert.equal((await connectThrough(port,'187.77.68.24:443')).status,403,'No IP literals');
 assert.equal((await connectThrough(port,'github.com:443')).status,403,'An allowed name pointing to a private address is refused');
 assert.equal((await connectThrough(port,'codeload.github.com:443')).status,403,'Any private address among the answers is refused');
 const plain=await fetch(`http://127.0.0.1:${port}/http://example.com/`);assert.equal(plain.status,405,'Plain HTTP is not proxied');
 assert.ok(denied.some(m=>m.includes('example.com')),'Denials log the host');
});

test('Codex units have their own narrow way out: OpenAI sign-in and Codex only, no GitHub, no npm',async t=>{
 const {codexAllow,defaultAllow,egressListeners}=await import('./deploy/worker/egress-proxy.mjs');
 assert.deepEqual([...codexAllow].sort(),['api.openai.com','auth.openai.com','chatgpt.com']);
 for(const host of ['github.com','ssh.github.com','codeload.github.com','objects.githubusercontent.com','registry.npmjs.org','studio.schmaqq.com','ab.chatgpt.com'])assert.ok(!codexAllow.includes(host),host);
 assert.ok(defaultAllow.includes('registry.npmjs.org')&&defaultAllow.includes('github.com'),'normal jobs keep today\'s list');
 const [normal,codex]=egressListeners({});
 assert.deepEqual([normal.listen,codex.listen],['127.0.0.60:3128','127.0.0.61:3128']);
 assert.deepEqual(codex.allow,[...codexAllow]);
 assert.deepEqual(egressListeners({EGRESS_CODEX_ALLOW:'chatgpt.com, auth.openai.com'})[1].allow,['chatgpt.com','auth.openai.com'],'an operator may narrow it further');
 // The real proxy with the Codex list refuses GitHub and npm, tunnels chatgpt.com.
 const upstream=net.createServer(s=>s.pipe(s));await new Promise(r=>upstream.listen(0,'127.0.0.1',r));
 const proxy=createEgressProxy({allow:codex.allow,lookup:(host,cb)=>cb(null,[{address:'104.18.32.47'}]),connect:()=>net.connect(upstream.address().port,'127.0.0.1'),log:()=>{}});
 await new Promise(r=>proxy.listen(0,'127.0.0.1',r));const port=proxy.address().port;
 t.after(()=>{proxy.close();upstream.close();});
 const ok=await connectThrough(port,'chatgpt.com:443');assert.equal(ok.status,200);ok.socket.destroy();
 for(const host of ['github.com','registry.npmjs.org','codeload.github.com'])assert.equal((await connectThrough(port,host+':443')).status,403,host);
});

test('the TLS server name must be exactly the CONNECT host: other names, none, ECH and plain bytes are refused',async t=>{
 const received=[];
 const upstream=net.createServer(s=>s.on('data',d=>{received.push(d);s.write(d);}));await new Promise(r=>upstream.listen(0,'127.0.0.1',r));
 const log=[];
 const proxy=createEgressProxy({allow:['chatgpt.com','ssh.github.com'],helloMs:20000,lookup:(host,cb)=>cb(null,[{address:'104.18.32.47'}]),connect:()=>net.connect(upstream.address().port,'127.0.0.1'),log:m=>log.push(m)});
 await new Promise(r=>proxy.listen(0,'127.0.0.1',r));const port=proxy.address().port;
 t.after(()=>{proxy.close();upstream.close();});
 const tunnel=async(target,bytes,split=false)=>{
  const c=await connectThrough(port,target);assert.equal(c.status,200);
  if(split){for(let i=0;i<bytes.length;i+=7){c.socket.write(bytes.subarray(i,i+7));await new Promise(r=>setImmediate(r));}}else c.socket.write(bytes);
  return new Promise(resolve=>{c.socket.once('data',()=>{c.socket.destroy();resolve('open');});c.socket.once('close',()=>resolve('closed'));});
 };
 const good=await clientHello('chatgpt.com');
 assert.equal(clientHelloHost(good).host,'chatgpt.com');
 assert.equal(await tunnel('chatgpt.com:443',good),'open','matching name passes');
 assert.equal(await tunnel('chatgpt.com:443',good,true),'open','also when the ClientHello comes in small pieces');
 assert.equal(await tunnel('chatgpt.com:443',await clientHello('CHATGPT.com.')),'open','case and a trailing dot do not matter');
 const before=received.length;
 assert.equal(await tunnel('chatgpt.com:443',await clientHello('evil.example')),'closed','another site on the same front is refused');
 assert.equal(await tunnel('chatgpt.com:443',await clientHello('')),'closed','no server name is refused');
 assert.equal(await tunnel('chatgpt.com:443',Buffer.from('GET / HTTP/1.1\r\nHost: evil.example\r\n\r\n')),'closed','plain bytes are refused');
 // Encrypted ClientHello: the same hello with an added 0xfe0d extension.
 const ech=withExtension(good,0xfe0d,Buffer.alloc(8));
 assert.equal(clientHelloHost(ech).error,'encrypted ClientHello');
 assert.equal(await tunnel('chatgpt.com:443',ech),'closed','ECH is refused');
 assert.equal(received.length,before,'nothing of a refused tunnel reached the site');
 assert.ok(log.some(m=>m.includes('evil.example')&&m.includes('chatgpt.com')));
 // Git over SSH on 443 has no TLS: tunnelled as before, the address is still checked.
 assert.equal(await tunnel('ssh.github.com:443',Buffer.from('SSH-2.0-OpenSSH_9.6\r\n')),'open');
});

function withExtension(hello,type,data){
 const r=Buffer.from(hello.subarray(5,5+hello.readUInt16BE(3)));
 let at=4+2+32;at+=1+r[at];at+=2+r.readUInt16BE(at);at+=1+r[at];
 const extLength=r.readUInt16BE(at);
 const ext=Buffer.alloc(4+data.length);ext.writeUInt16BE(type,0);ext.writeUInt16BE(data.length,2);data.copy(ext,4);
 const body=Buffer.concat([r.subarray(0,at),Buffer.from([(extLength+ext.length)>>8,(extLength+ext.length)&255]),r.subarray(at+2),ext]);
 const helloLength=body.length-4;body[1]=helloLength>>16;body[2]=(helloLength>>8)&255;body[3]=helloLength&255;
 const head=Buffer.from([0x16,0x03,0x01,body.length>>8,body.length&255]);
 return Buffer.concat([head,body]);
}

test('preparation of Python projects may download packages; Codex runs still may not',async()=>{
 const {defaultAllow,codexAllow}=await import('./deploy/worker/egress-proxy.mjs');
 for(const host of ['pypi.org','files.pythonhosted.org']){assert.ok(defaultAllow.includes(host),host);assert.ok(!codexAllow.includes(host),host);}
});
