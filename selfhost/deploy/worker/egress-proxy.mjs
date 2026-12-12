/** Allowlist egress proxy for the server worker.
 * The worker has no direct network access (no internet, no DNS, no local sockets);
 * its programs reach the outside only through this HTTPS CONNECT proxy. Only
 * listed host names on port 443 are tunnelled, and only to public addresses: the
 * proxy resolves the name itself and connects to the checked address, so DNS
 * tricks cannot point an allowed name at the server's own services.
 * Plain HTTP requests are refused. Denials are logged with host name only.
 */
import http from 'node:http';
import net from 'node:net';
import dns from 'node:dns';
import path from 'node:path';
import {existsSync,realpathSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {publicAddress} from '../../studio-plugin-auth.mjs';

// ssh.github.com: git over SSH on port 443 with per-repository deploy keys.
// auth.openai.com, chatgpt.com, api.openai.com: kept for the normal job list as before (unchanged behaviour).
// pypi.org and files.pythonhosted.org: Python projects (e.g. Klimafinder) install their build tools in the preparation (12.12.2026).
export const defaultAllow=Object.freeze(['studio.schmaqq.com','registry.npmjs.org','pypi.org','files.pythonhosted.org','github.com','ssh.github.com','codeload.github.com','objects.githubusercontent.com','auth.openai.com','chatgpt.com','api.openai.com']);
/** Codex units (sign-in, status, code runs) have their own, narrow way out on a second listener: only the hosts the
 * pinned Codex (0.169.0) talks to with a ChatGPT sign-in. Found in the binary's own endpoint strings:
 * auth.openai.com (device code /api/accounts/deviceauth/*, token refresh /oauth/token, revoke), chatgpt.com
 * (/backend-api/codex: model requests, usage, plugins) and api.openai.com (Responses API base, used by Codex for some
 * requests; it was on the list for Codex before). Not listed: ab.chatgpt.com (only telemetry, /otlp/v1/metrics),
 * persistent.oaistatic.com (images) and above all github.com and the npm registry: a code run whose prompt was
 * manipulated cannot push to or download from anywhere else. Codex therefore cannot install packages in its run; tests
 * use the node_modules the normal job prepared in the copy. */
export const codexAllow=Object.freeze(['auth.openai.com','chatgpt.com','api.openai.com']);
const hostPattern=/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

/**
 * The host name a TLS ClientHello asks for (SNI), read from the first TLS record. Checked against the CONNECT target:
 * otherwise a tunnel to an allowed name on a shared front (a CDN) could ask that front for any other site
 * (review, 09.12.2026). Returns {need:true} while the record is incomplete, {error} when it must be refused,
 * {host} when it is fine. Encrypted ClientHello (ECH, 0xfe0d) hides the real name and is refused.
 */
export const HELLO_LIMIT=16384+5;
export function clientHelloHost(buffer){
 if(buffer.length<5)return {need:true};
 if(buffer[0]!==0x16||buffer[1]!==0x03)return {error:'not a TLS handshake'};
 const recordLength=buffer.readUInt16BE(3);
 if(recordLength<4||recordLength>16384)return {error:'invalid TLS record'};
 if(buffer.length<5+recordLength)return {need:true};
 const r=buffer.subarray(5,5+recordLength);
 if(r[0]!==0x01)return {error:'not a ClientHello'};
 const helloLength=(r[1]<<16)|(r[2]<<8)|r[3];
 if(helloLength+4>r.length)return {error:'ClientHello spans several records'};
 const h=r.subarray(4,4+helloLength);
 let at=2+32;
 const need=n=>{if(at+n>h.length)throw new Error('short');};
 try{
  need(1);at+=1+h[at];
  need(2);at+=2+h.readUInt16BE(at);
  need(1);at+=1+h[at];
  need(2);const end=at+2+h.readUInt16BE(at);at+=2;
  if(end>h.length)return {error:'invalid extensions'};
  let host=null;
  while(at+4<=end){
   const type=h.readUInt16BE(at),length=h.readUInt16BE(at+2),data=h.subarray(at+4,at+4+length);at+=4+length;
   if(at>end)return {error:'invalid extension'};
   if(type===0xfe0d)return {error:'encrypted ClientHello'};
   if(type===0x0000){
    if(host!==null||data.length<5||data[2]!==0)return {error:'invalid server name'};
    const nameLength=data.readUInt16BE(3);if(5+nameLength>data.length)return {error:'invalid server name'};
    host=data.subarray(5,5+nameLength).toString('latin1').toLowerCase().replace(/\.$/,'');
   }
  }
  return host?{host}:{error:'no server name'};
 }catch{return {error:'invalid ClientHello'};}
}

export function createEgressProxy({allow=defaultAllow,maxConnections=64,idleMs=600000,helloMs=10000,raw=['ssh.github.com'],
 lookup=(host,cb)=>dns.lookup(host,{all:true},cb),connect=(address,port)=>net.connect({host:address,port}),log=message=>console.error(message)}={}){
 // Hosts tunnelled without TLS (git over SSH on 443): their address is checked, there is no name to compare.
 const plain=new Set(raw);
 const allowed=new Set(allow.map(h=>String(h).trim().toLowerCase()).filter(Boolean));
 let open=0;
 const server=http.createServer((req,res)=>{res.writeHead(405,{'Content-Type':'text/plain'});res.end('Only HTTPS CONNECT to allowed hosts.\n');});
 server.on('connect',(req,client,head=Buffer.alloc(0))=>{
  const deny=(reason,status=403)=>{log(`egress denied: ${reason}`);client.end(`HTTP/1.1 ${status} Forbidden\r\nConnection: close\r\n\r\n`);};
  client.on('error',()=>{});
  const match=/^([^:\s]+):(\d{1,5})$/.exec(req.url??'');
  const host=match?.[1].toLowerCase(),port=Number(match?.[2]);
  if(!match||port!==443||!hostPattern.test(host))return deny('invalid target '+String(req.url).slice(0,100));
  if(!allowed.has(host))return deny('host not allowed '+host);
  if(open>=maxConnections)return deny('too many connections',503);
  open++;let closed=false;const done=()=>{if(!closed){closed=true;open--;}};client.once('close',done);
  lookup(host,(error,addresses)=>{
   if(error||!addresses?.length)return deny('dns failure '+host,502);
   const list=addresses.map(a=>typeof a==='string'?a:a.address);
   if(!list.every(publicAddress))return deny('non-public address for '+host);
   const upstream=connect(list[0],port);
   upstream.setTimeout(idleMs,()=>upstream.destroy());client.setTimeout(idleMs,()=>client.destroy());
   upstream.once('connect',()=>{
    client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
    const tunnel=first=>{if(first.length)upstream.write(first);upstream.pipe(client);client.pipe(upstream);client.resume();};
    if(plain.has(host))return tunnel(head);
    // Nothing reaches the site before the ClientHello names exactly the host of the CONNECT.
    let seen=head;
    const stop=reason=>{cleanup();log(`egress denied: ${reason} (${host})`);client.destroy();upstream.destroy();};
    const timer=setTimeout(()=>stop('no TLS ClientHello in time'),helloMs);
    const onData=chunk=>{
     seen=Buffer.concat([seen,chunk]);
     if(seen.length>HELLO_LIMIT)return stop('ClientHello too large');
     check();
    };
    const cleanup=()=>{clearTimeout(timer);client.off('data',onData);};
    const check=()=>{
     const hello=clientHelloHost(seen);
     if(hello.need)return;
     if(hello.error)return stop(hello.error);
     if(hello.host!==host)return stop('server name '+hello.host.slice(0,100)+' differs from');
     cleanup();client.pause();tunnel(seen);
    };
    client.on('data',onData);client.once('close',cleanup);client.once('end',()=>stop('closed before the ClientHello'));
    if(seen.length)check();
   });
   upstream.on('error',()=>{if(!client.destroyed)client.end('HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n');});
   client.once('close',()=>upstream.destroy());upstream.once('close',()=>client.destroy());
  });
 });
 return server;
}

// Real paths: the unit starts .../current/selfhost/... through the release symlink.
/** Both listeners of the service: the normal one for jobs and the worker, the narrow one for Codex units. */
export function egressListeners(env=process.env){
 const list=value=>value.split(',').map(h=>h.trim()).filter(Boolean);
 return [
  {listen:env.EGRESS_LISTEN??'127.0.0.60:3128',allow:env.EGRESS_ALLOW?list(env.EGRESS_ALLOW):[...defaultAllow]},
  {listen:env.EGRESS_CODEX_LISTEN??'127.0.0.61:3128',allow:env.EGRESS_CODEX_ALLOW?list(env.EGRESS_CODEX_ALLOW):[...codexAllow]}
 ];
}
if(process.argv[1]&&existsSync(process.argv[1])&&realpathSync(path.resolve(process.argv[1]))===realpathSync(fileURLToPath(import.meta.url))){
 for(const {listen,allow} of egressListeners()){
  const [host,port]=listen.split(':');
  createEgressProxy({allow}).listen(Number(port),host,()=>console.log(`egress proxy on ${host}:${port}, allowed: ${allow.join(', ')}`));
 }
}
