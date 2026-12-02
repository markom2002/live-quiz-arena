import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const root='FE/build/';const read=p=>fs.readFileSync(root+p,'utf8').replace(/^\uFEFF/,'');
const manifest=JSON.parse(read('manifest.json'));assert.equal(manifest.id,'/');assert.equal(new URL(manifest.start_url,'https://party.example').pathname,'/');assert.equal(manifest.display,'standalone');assert.equal(manifest.scope,'/');
for(const size of[192,512]){const icon=manifest.icons.find(i=>i.sizes===`${size}x${size}`);assert(icon);const image=fs.readFileSync(root+icon.src.replace(/^\//,''));assert.equal(image.readUInt32BE(16),size);assert.equal(image.readUInt32BE(20),size);}
const listeners={};
const deleted=[];
let skipped=false, unregistered=false, deletedDatabase;
const context={
  self:{
    skipWaiting:async()=>{skipped=true;},
    registration:{unregister:async()=>{unregistered=true;}},
    addEventListener:(name,fn)=>{listeners[name]=fn;},
  },
  caches:{
    keys:async()=>['other-app-cache','skocko-static-old'],
    delete:async key=>{deleted.push(key);},
  },
  indexedDB:{
    deleteDatabase:name=>{
      deletedDatabase=name;
      const request={};
      queueMicrotask(()=>request.onsuccess());
      return request;
    },
  },
};
vm.runInNewContext(read('sw.js'),context);
let task;
const event={waitUntil:promise=>{task=promise;}};
listeners.install(event);
await task;
listeners.activate(event);
await task;
assert(skipped);
assert(unregistered);
assert.deepEqual(deleted,['skocko-static-old']);
assert.equal(deletedDatabase,'skocko-outdoor');
assert.equal(listeners.fetch,undefined);
console.log('PASS PWA: manifest, icons and retirement of the previous worker.');
