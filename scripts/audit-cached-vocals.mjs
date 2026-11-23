// Local ASR evidence, not a substitute for listening and not proof of absent vocals.
// Usage: node scripts/audit-cached-vocals.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';

const root=process.cwd();
const cache=path.join(root,'BE/arena-data/audio-cache');
const out=path.join(root,'.qa/vocal-audit');
const model=path.join(root,'.tools/vocal-audit/ggml-base.bin');
const executable=path.join(root,'.tools/vocal-audit/whisper/Release/whisper-cli.exe');
await Promise.all([fs.access(model),fs.access(executable),fs.mkdir(out,{recursive:true})]);
const catalogue=JSON.parse((await fs.readFile('BE/Arena/Data/music-seed.json','utf8')).replace(/^\uFEFF/,''));
const files=(await fs.readdir(cache)).filter(f=>/^\d+\.mp3$/.test(f));
const results=[];
for(const file of files){
 const id=Number(file.slice(0,-4));
 const song=catalogue.find(s=>s.id===id);
 const hash=createHash('sha256').update(await fs.readFile(path.join(cache,file))).digest('hex');
 const prefix=path.join(out,`${id}-${hash.slice(0,12)}`);
 try{
  try{await fs.access(prefix+'.json');}catch{
   const log=await fs.open(prefix+'.log','w');
   try{
    const code=await new Promise((resolve,reject)=>{
     const child=spawn(executable,['-m',model,'-f',path.join(cache,file),'-l','sr','-t','4','-ojf','-of',prefix,'-np'],{windowsHide:true,stdio:['ignore',log.fd,log.fd]});
     child.on('error',reject);child.on('exit',resolve);
    });
    if(code!==0)throw Error(`Whisper exited ${code}`);
   }finally{await log.close();}
  }
  const data=JSON.parse(await fs.readFile(prefix+'.json','utf8'));
  const tokens=data.transcription.flatMap(s=>s.tokens||[]).filter(t=>t.id<50257&&/\p{L}/u.test(t.text));
  const words=data.transcription.map(s=>s.text).join(' ').match(/\p{L}+/gu)||[];
  const unique=new Set(words.map(w=>w.toLowerCase()));
  const meanProbability=tokens.reduce((sum,t)=>sum+t.p,0)/Math.max(1,tokens.length);
  const singingMarker=data.transcription.some(s=>/\[.*(music|muzik|glazb)|♪|♫/i.test(s.text));
  // Even confident ASR can hallucinate lyrics over instrumental music.
  const status=words.length>=6&&unique.size>=5&&meanProbability>=.5&&!singingMarker?'possible_vocal_evidence':'needs_listening';
  const row={id,title:song?.title||'',artist:song?.artist||'',sha256:hash,status,wordCount:words.length,meanTokenProbability:Number(meanProbability.toFixed(3)),analysis:'Complete cached preview; Serbian Whisper base ASR; not human listening or vocal separation',transcriptionFile:path.relative(root,prefix+'.json')};
  results.push(row);
  console.log(`${results.length}/${files.length} ${status}: ${row.artist} / ${row.title}`);
 }catch(error){results.push({id,title:song?.title||'',artist:song?.artist||'',sha256:hash,status:'analysis_error',error:error.message});}
 await fs.writeFile(path.join(out,'cached-results.json'),JSON.stringify(results,null,2)+'\n');
}
const summary={createdAt:new Date().toISOString(),catalogueTracks:catalogue.length,cachedClips:files.length,analysed:results.length,possibleVocalEvidence:results.filter(r=>r.status==='possible_vocal_evidence').length,needsListening:results.filter(r=>r.status==='needs_listening').length,errors:results.filter(r=>r.status==='analysis_error').length,notAnalysed:catalogue.filter(s=>!results.some(r=>r.id===s.id)).length,limitation:'No clip was listened to by a person. ASR can hallucinate or miss singing; possible_vocal_evidence is not confirmed vocals. No songs were removed or marked approved in the game.'};
await fs.writeFile(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
const lines=['# Automatska provjera lokalnih muzičkih isječaka','',`Analizirano: ${summary.analysed}. Mogući vokali prema ASR-u: ${summary.possibleVocalEvidence}. Nejasno: ${summary.needsListening}. Greške: ${summary.errors}. Neanalizirano u katalogu: ${summary.notAnalysed}.`,'','Ovo nije preslušavanje. Prepoznavanje riječi može pogriješiti i na instrumentalu. Nijedna pjesma nije označena kao sigurno vokalna ili instrumentalna niti uklonjena iz igre. Analiziran je čitav lokalni preview, ne samo odsječak izabran algoritmom igre.','','| Izvođač | Pjesma | Rezultat |','| --- | --- | --- |',...results.map(r=>`| ${r.artist.replaceAll('|','/')} | ${r.title.replaceAll('|','/')} | ${r.status==='possible_vocal_evidence'?'Mogući vokali; nije potvrđeno slušanjem':r.status==='needs_listening'?'Potrebno preslušavanje':'Greška analize'} |`)];
await fs.writeFile(path.join(out,'report.md'),lines.join('\n')+'\n');
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cards=results.map(r=>`<article><h2>${escape(r.artist)} — ${escape(r.title)}</h2><p>${r.status==='possible_vocal_evidence'?'Automatski prepoznate moguće riječi; vokali nisu potvrđeni slušanjem.':r.status==='needs_listening'?'Nejasan rezultat — potrebno preslušavanje.':'Analiza nije uspjela.'}</p><audio controls preload="none" src="../../BE/arena-data/audio-cache/${r.id}.mp3"></audio></article>`);
await fs.writeFile(path.join(out,'review.html'),`<!doctype html><html lang="sr-Latn"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Provjera muzičkih isječaka</title><style>body{font:16px system-ui;max-width:850px;margin:32px auto;padding:16px;background:#10212c;color:#f1f5f9}article{padding:16px;margin:16px 0;background:#1d3444;border-radius:12px}h2{font-size:18px}audio{width:100%}</style><h1>Muzički isječci za preslušavanje</h1><p>Automatski analizirano ${summary.analysed} od ${summary.catalogueTracks} pjesama. Neanalizirano: ${summary.notAnalysed}.</p><p>Ovo je ASR provjera, ne preslušavanje. Model može izmisliti riječi preko instrumentala ili propustiti pjevanje. Pjesme nisu automatski odobrene niti uklonjene iz igre.</p>${cards.join('')}</html>`);
console.log(JSON.stringify(summary));
