import {spawn}from'node:child_process';import path from'node:path';import assert from'node:assert/strict';
const base=process.env.ARENA_TEST_URL||'http://localhost:5087';
const browser=spawn('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',['--headless','--disable-gpu','--no-first-run','--remote-debugging-port=9335',`--user-data-dir=${path.resolve('.qa/pwa-profile-'+Date.now())}`,'about:blank'],{windowsHide:true,stdio:'ignore'});let socket;
try{
 let target;for(let i=0;i<50;i++){try{target=(await(await fetch('http://127.0.0.1:9335/json/list')).json()).find(t=>t.type==='page');if(target)break;}catch{}await new Promise(r=>setTimeout(r,200));}assert(target);
 socket=new WebSocket(target.webSocketDebuggerUrl);await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});let id=0;const pending=new Map();socket.onmessage=e=>{const d=JSON.parse(e.data);const task=pending.get(d.id);if(task){pending.delete(d.id);d.error?task.reject(Error(JSON.stringify(d.error))):task.resolve(d.result);}};const send=(method,params={})=>new Promise((resolve,reject)=>{const current=++id;pending.set(current,{resolve,reject});socket.send(JSON.stringify({id:current,method,params}));});
 await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:390,height:900,deviceScaleFactor:1,mobile:true});
 await send('Page.navigate',{url:base+'/arena'});await new Promise(r=>setTimeout(r,2500));
 const status=await send('Runtime.evaluate',{expression:`JSON.stringify({secure:isSecureContext,controlled:Boolean(navigator.serviceWorker.controller),heading:document.querySelector('h1')?.innerText})`,returnByValue:true});
 assert(!status.exceptionDetails,JSON.stringify(status.exceptionDetails));const data=JSON.parse(status.result.value);assert(data.secure);assert.equal(data.controlled,false);assert(data.heading);
 const manifest=await send('Page.getAppManifest');assert.equal(JSON.parse(manifest.data.replace(/^\uFEFF/,'' )).display,'standalone');assert.equal(manifest.errors?.length||0,0);
 const install=await send('Page.getInstallabilityErrors');assert.equal(install.installabilityErrors.length,0,JSON.stringify(install));
 console.log('PASS browser installation: secure context, valid manifest and zero installability errors.');
}finally{socket?.close();browser.kill();}
