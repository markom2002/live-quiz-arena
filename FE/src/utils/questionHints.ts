export type QuestionHint={level:number;maxLevel:number;mask:string|null;nextCost:number;balance:number;totalLetters?:number;revealedLetters?:number;nextRevealLetters?:number};
const isLetter=(c:string)=>/[\p{L}\p{N}]/u.test(c);
export function hintLetterCount(letters:number,level:number,music=false):number {
  if(level<1||level>2||letters<2)return 0;
  // Keep these counts identical to QuestionBank.HintLetterCount on the game server.
  const target=music?Math.ceil(letters*(level===1?.4:.75)):level===1?Math.round(letters/3):letters<=4?letters-1:Math.floor(letters*2/3);
  return Math.min(letters-1,Math.max(level,target));
}
export function hintLevels(answer:string):number {return Math.min(2,Math.max(0,Array.from(answer).filter(isLetter).length-1));}
export function hintMask(text:string,answer:string,level:number,music=false):string {
  const positions=Array.from(answer).map((c,i)=>isLetter(c)?i:-1).filter(i=>i>=0);
  const hash=(text:string,seed=2166136261)=>{let h=seed;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619)>>>0;return h;};
  const count=hintLetterCount(positions.length,level,music);
  const seed=hash(`${text}|${answer}|`);
  const ranked=positions.map(index=>({index,rank:hash(String(index),seed)}));
  const visible=new Set(ranked.sort((a,b)=>a.rank-b.rank||a.index-b.index).slice(0,count).map(p=>p.index));
  return Array.from(answer).map((c,i)=>isLetter(c)&&!visible.has(i)?'＿':c).join('');
}
export function questionHint(text:string,answer:string,level:number,balance:number,artist?:string):QuestionHint {
  const parts=artist?[artist,answer]:[answer],combined=parts.join(' — ');
  const totalLetters=Array.from(combined).filter(isLetter).length;
  const revealed=(stage:number)=>parts.reduce((sum,part)=>sum+hintLetterCount(Array.from(part).filter(isLetter).length,stage,Boolean(artist)),0);
  const maxLevel=artist?(revealed(2)>revealed(1)?2:revealed(1)>0?1:0):hintLevels(answer);
  return {level,maxLevel,mask:level?parts.map(part=>hintMask(text,part,level,Boolean(artist))).join(' — '):null,nextCost:level?40:15,balance,
    totalLetters,revealedLetters:revealed(level),nextRevealLetters:revealed(level+1)};
}
