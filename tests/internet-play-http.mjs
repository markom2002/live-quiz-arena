import assert from 'node:assert/strict';
const base=process.env.ARENA_TEST_URL;
assert(base?.startsWith('https://'),'Set ARENA_TEST_URL to the active HTTPS invitation');
async function call(path,token,body) {
  const response=await fetch(`${base}/api/arena/${path}`,{
    method:body===undefined?'GET':'POST',
    headers:{'Content-Type':'application/json',...(token?{'X-Player-Token':token}:{})},
    body:body===undefined?undefined:JSON.stringify(body),
    signal:AbortSignal.timeout(20000)
  });
  assert.equal(response.status,200,path);
  return response.json();
}
const health=await call('health');
assert(health.ok);
const connection=await call('connection');
assert.equal(connection.instanceId,health.instanceId);
assert.equal(connection.publicUrl,base);
for(const path of ['/','/arena','/manifest.json','/sw.js','/icons/app-192.png','/icons/app-512.png']) {
  assert.equal((await fetch(base+path)).status,200,path);
}
const host=await call('rooms',null,{name:'Internet host',seconds:10});
let guest;
try {
  guest=await call(`rooms/${host.code}/join`,null,{name:'Internet guest'});
  await call(`rooms/${host.code}/participation`,host.token,{participates:true});
  for(const token of [host.token,guest.token]) await call(`rooms/${host.code}/vote`,token,{categories:['Sport','Nauka']});
  await call(`rooms/${host.code}/start`,host.token,{});
  await new Promise(resolve=>setTimeout(resolve,4500));
  const state=await call(`rooms/${host.code}`,guest.token);
  assert.equal(state.phase,'question');
  assert.equal(state.players.length,2);
  await call(`rooms/${host.code}/answer`,guest.token,{index:state.index,answer:'Proba preko interneta'});
  assert.equal((await call(`rooms/${host.code}`,guest.token)).submitted,true);
  console.log('PASS HTTPS: create, invite, join, vote, start, answer and install resources.');
} finally {
  if(guest) await call(`rooms/${host.code}/leave`,guest.token,{});
  await call(`rooms/${host.code}/leave`,host.token,{});
}
