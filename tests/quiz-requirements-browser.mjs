import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';

const root=process.cwd(),base='http://127.0.0.1:5196',debug='http://127.0.0.1:9341';
const output=path.join(root,'.qa');await mkdir(output,{recursive:true});
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let server,browser,socket;
async function eventually(check,message){for(let i=0;i<80;i++){try{const result=await check();if(result)return result;}catch{}await delay(150);}throw Error(message);}
async function call(route,token,body,expected=200){
  const response=await fetch(base+route,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(token?{'X-Player-Token':token}:{})},body:body===undefined?undefined:JSON.stringify(body)});
  const data=await response.json();assert.equal(response.status,expected,JSON.stringify(data));return data;
}
try{
  server=spawn('dotnet',[path.join(root,'.qa/map-rules-checks/MapChecks.dll'),'--serve'],{cwd:root,env:{...process.env,ARENA_FIXTURE_URL:base},windowsHide:true,stdio:'ignore'});
  await eventually(async()=> (await fetch(base+'/')).ok,'Isolated test server did not start');
  const host=await call('/api/arena/rooms',null,{name:'Voditelj'}),room='/api/arena/rooms/'+host.code;
  const ana=await call(room+'/join',null,{name:'Ana'}),boris=await call(room+'/join',null,{name:'Boris'});
  for(const player of [ana,boris])await call(room+'/vote',player.token,{categories:['Sport','Nauka']});
  await call(room+'/start',host.token,{});await call('/test/requirements/'+host.code,host.token,{});
  const advance=seconds=>call('/test/advance/'+seconds,null,{});
  const nextQuestion=async()=>{
    let current=await call(room,ana.token);const index=current.index;
    while(current.phase!=='finished'&&current.index===index){
      await advance(Math.max(1,Math.ceil((Date.parse(current.deadline)-Date.parse(current.serverNow))/1000)));
      current=await call(room,ana.token);
    }
    return current;
  };
  await advance(4);
  let state=await call(room,ana.token);assert.equal(state.musicCount,10);assert.equal(state.totalQuestions,25);
  for(const player of [ana,boris])await call(room+'/answer',player.token,{index:0,answer:'u gradu Lisabonu'});
  state=await call(room,ana.token);assert.equal(state.phase,'reveal');
  assert.equal(Date.parse(state.deadline)-Date.parse(state.serverNow),2000);
  await nextQuestion();
  for(const player of [ana,boris])await call(room+'/hint',player.token,{index:1,level:1});
  state=await call(room,ana.token);const other=await call(room,boris.token);
  assert.equal(state.hint.mask,other.hint.mask);assert.equal(state.hint.totalLetters,24);assert.equal(state.hint.revealedLetters,8);
  assert.equal(state.answer,null);assert.equal(state.question.answers,undefined);
  await call(room+'/hint',ana.token,{index:1,level:2});
  await call(room+'/hint',ana.token,{index:1,level:2},400);
  state=await call(room,ana.token);assert.equal(state.hint.revealedLetters,16);assert.equal(state.hint.balance,95);
  assert.equal(state.hint.bonusEligible,false);
  console.log('PASS ten-song finale, long-answer hints, shared positions, charges and answer privacy.');

  browser=spawn(process.env.EDGE_PATH||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',[
    '--headless','--disable-gpu','--no-first-run','--autoplay-policy=document-user-activation-required','--remote-debugging-port=9341',
    '--user-data-dir='+path.join(output,'requirements-browser-'+Date.now()),'about:blank',
  ],{windowsHide:true,stdio:'ignore'});
  const target=await eventually(async()=> (await (await fetch(debug+'/json/list')).json()).find(t=>t.type==='page'),'Edge did not start');
  socket=new WebSocket(target.webSocketDebuggerUrl);await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
  let serial=0;const pending=new Map();
  socket.onmessage=event=>{const data=JSON.parse(event.data),waiting=pending.get(data.id);if(waiting){pending.delete(data.id);data.error?waiting.reject(Error(JSON.stringify(data.error))):waiting.resolve(data.result);}};
  const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++serial;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
  const evaluate=async expression=>{const result=await send('Runtime.evaluate',{expression,returnByValue:true});if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));return result.result.value;};
  const navigate=async route=>{await send('Page.navigate',{url:base+route});};
  await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:390,height:950,deviceScaleFactor:1,mobile:true});
  await navigate('/');await eventually(()=>evaluate('Boolean(document.querySelector("h1"))'),'Home did not render');
  await evaluate(`localStorage.setItem('pugs-arena',${JSON.stringify(JSON.stringify(ana))});sessionStorage.clear()`);
  await navigate('/arena');
  await eventually(()=>evaluate('Boolean(document.querySelector(".hint-letters"))'),'Recovered hint did not render');
  assert(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),'Long hint overflows the mobile viewport');
  await delay(1500); // Capture the settled layout after its entrance animation.
  const capture=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(path.join(output,'requirements-long-hint-phone.png'),Buffer.from(capture.data,'base64'));
  await navigate('/');await eventually(()=>evaluate('document.body.innerText.includes("Vrati se u meč")'),'Home recovery button missing');
  await navigate('/arena?code=');await eventually(()=>evaluate('Boolean(document.querySelector("form"))'),'PIN form did not render');
  assert(await evaluate('Boolean(localStorage.getItem("pugs-arena"))'),'PIN form erased recovery token');
  await navigate('/arena');await eventually(()=>evaluate('Boolean(document.querySelector(".hint-letters"))'),'Returning through PIN form lost hint');
  await evaluate('sessionStorage.clear()');await send('Page.reload',{ignoreCache:true});
  await eventually(()=>evaluate('Boolean(document.querySelector(".hint-letters"))'),'Reload did not restore from durable storage');
  const point=await evaluate('(()=>{const e=document.querySelector(".question-skip button");e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()');
  for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,button:'left',clickCount:1,...point});
  assert(await evaluate('navigator.userActivation.hasBeenActive'),'Trusted game gesture missing');
  await eventually(()=>evaluate('document.body.innerText.includes("PITANJE JE PRESKOČENO")'),'Dalje did not lock the player turn');
  state=await call(room,ana.token);assert.equal(state.phase,'question');assert.equal(state.skipped,true);assert.equal(state.hint.balance,95);
  await call(room+'/answer',ana.token,{index:1,answer:'Sjedinjene Američke Države'},400);
  await call(room+'/skip',ana.token,{index:1},400);
  await call(room+'/skip',boris.token,{index:1});state=await call(room,ana.token);assert.equal(state.phase,'reveal');
  state=await nextQuestion();assert.equal(state.index,2);assert.equal(state.hint.balance,95);assert.equal(state.hint.level,0);assert.equal(state.skipped,false);
  await advance(11);await call(room+'/answer',ana.token,{index:2,answer:'Mars'});
  await call(room+'/answer',ana.token,{index:2,answer:'Mars'},400);
  state=await call(room,ana.token);assert.equal(state.players.find(p=>p.name==='Ana').score,195);assert.equal(state.players.find(p=>p.name==='Ana').questionPoints,100);
  console.log('PASS mobile recovery, Dalje, waiting for others, immediate all-response reveal, locked skips and late-answer scoring.');

  while((await call(room,ana.token)).index<15)await nextQuestion();state=await call(room,ana.token);assert.equal(state.index,15);
  await call(room+'/hint',ana.token,{index:15,level:1});
  await call(room+'/hint',boris.token,{index:15,level:1});
  state=await call(room,ana.token);
  assert.equal(state.hint.mask,(await call(room,boris.token)).hint.mask);
  assert(state.hint.mask.includes(' — '),'Music hint must mask both artist and title');
  assert.equal(state.hint.totalLetters,18);assert.equal(state.hint.revealedLetters,8);
  await call(room+'/hint',ana.token,{index:15,level:2});
  await eventually(()=>evaluate('document.querySelector(".hint-letters")?.textContent.includes("Izvođač — pjesma")'),'Combined music hint did not render');
  assert(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),'Music hint overflows mobile viewport');
  await call(room+'/answer',ana.token,{index:15,answer:'Vesna Zmijanac Song 0'});await call(room+'/answer',boris.token,{index:15,answer:'Zmijanac'});
  state=await call(room,ana.token);assert.equal(state.players.find(p=>p.name==='Ana').questionPoints,100);
  await nextQuestion();await call(room+'/answer',ana.token,{index:16,answer:'Ceca'});await call(room+'/skip',boris.token,{index:16});
  await nextQuestion();await advance(3);await call(room+'/answer',ana.token,{index:17,answer:'Džej'});await call(room+'/skip',boris.token,{index:17});
  while((await call(room,ana.token)).index<24)await nextQuestion();
  for(const player of [ana,boris])await call(room+'/skip',player.token,{index:24});
  state=await nextQuestion();
  assert.equal(state.phase,'finished');assert.equal(state.victory.score,340);assert.deepEqual(state.victory.winnerNames,['Ana']);
  assert.equal(state.victory.song.index,15);assert.equal(state.victory.song.player,'Ana');
  await eventually(()=>evaluate('Boolean(document.querySelector(".winner-celebration"))'),'Final leaderboard did not render');
  await eventually(()=>evaluate('[...document.querySelectorAll(".victory-audio-controls button")].some(b=>b.textContent.includes("Pauziraj"))'),'Winner music did not start after earlier trusted gesture');
  assert(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),'Final leaderboard overflows mobile viewport');
  await delay(1500);
  const final=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(path.join(output,'requirements-winner-phone.png'),Buffer.from(final.data,'base64'));
  console.log('PASS first/last-name and nickname scores, fastest recognised winner song, final mobile leaderboard and automatic background audio.');
}finally{
  socket?.close();browser?.kill();server?.kill();
}
