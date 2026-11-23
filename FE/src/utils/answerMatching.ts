import {textAnswerMatches,containsAnswerWords,wordMatches,partialAnswerPoints} from './textAnswerMatching';
type Question={answers:string[];artist?:string|null;text?:string};
export const normalizeAnswer=(value:string)=>value.toLowerCase().replace(/đ/g,'dj').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{Nd}]/gu,'');
const words=(value:string):string[]=>value.toLowerCase().replace(/đ/g,'dj').normalize('NFD').replace(/[\u0300-\u036f]/g,'').match(/[\p{L}\p{Nd}]+/gu)||[];
export function fullAnswer(question:Question,answer:string,music:boolean):boolean {
  if(music)return musicFullAnswer(question,answer);
  const value=normalizeAnswer(answer);
  if(!value)return Boolean(answer.trim())&&question.answers.some(expected=>expected.trim().toLowerCase()===answer.trim().toLowerCase());
  const artist=music&&question.artist?normalizeAnswer(question.artist):null;
  return question.answers.some(title=>normalizeAnswer(title)===value || textAnswerMatches(words(question.text||''),words(title),words(answer)) || (artist!==null&&
    (value===artist+normalizeAnswer(title)||value===normalizeAnswer(title)+artist
      ||textAnswerMatches(words(question.text||''),words(`${question.artist} ${title}`),words(answer))
      ||textAnswerMatches(words(question.text||''),words(`${title} ${question.artist}`),words(answer)))));
}
export function musicArtist(question:Question,answer:string):boolean {
  return creditArtistNames(question).some(artist=>containsAnswerWords(words(answer),words(artist)));
}
function creditArtistNames(question:Question):string[] {
  if(!question.artist)return [];
  if(artistIdentity(question.artist)===normalizeAnswer('Aca Lukas'))return ['Aca Lukas'];
  return artistAliases.find(group=>group.some(name=>normalizeAnswer(name)===normalizeAnswer(question.artist!)))||[question.artist];
}
export function musicFullAnswer(question:Question,answer:string):boolean {
  const tokens=words(answer),value=normalizeAnswer(answer);
  const matches=(expected:string,supplied:string)=>normalizeAnswer(expected)===normalizeAnswer(supplied)||textAnswerMatches(words(question.text||''),words(expected),words(supplied));
  return creditArtistNames(question).some(artist=>question.answers.some(title=>{
    if(value===normalizeAnswer(artist)+normalizeAnswer(title)||value===normalizeAnswer(title)+normalizeAnswer(artist))return true;
    for(let split=1;split<tokens.length;split++){
      const first=tokens.slice(0,split).join(' '),second=tokens.slice(split).join(' ');
      if((matches(artist,first)&&matches(title,second))||(matches(title,first)&&matches(artist,second)))return true;
    }
    return false;
  }));
}
export function musicTitle(question:Question,answer:string):boolean {
  const supplied=words(answer);
  return question.answers.some(title=>{
    const tokens=words(title);
    return containsAnswerWords(supplied,tokens);
  });
}
export function partialTitle(question:Question,answer:string):boolean {
  const tokens=words(answer);
  if(tokens.length<2||normalizeAnswer(answer).length<6)return false;
  return question.answers.some(title=>{const titleWords=words(title);return tokens.length>=Math.ceil(titleWords.length/2)
    &&titleWords.some((_,start)=>start+tokens.length<=titleWords.length&&tokens.every((word,i)=>wordMatches(titleWords[start+i],word)));});
}

const artistAliases=[
  ['Svetlana Ceca Raznatovic','Svetlana Raznatovic','Ceca Raznatovic','Ceca'],
  ['Dzej Ramadanovski','Dzej'],['Lepa Brena','Brena','Fahreta Jahic'],
  ['Zdravko Colic','Cola'],['Dino Merlin','Merlin'],['Buba Corelli','Buba'],['Jala Brat','Jala'],['Ajs Nigrutin','Nigrutin'],
  ['Seka Aleksic','Seka'],['Aca Lukas','Lukas'],['Dara Bubamara','Bubamara'],
  ['Stoja','Stojanka Novakovic'],
  ['Nedeljko Bajic Baja','Nedeljko Bajic','Baja'],['Predrag Zivkovic Tozovac','Predrag Zivkovic','Tozovac'],['Jasmin Stavros','Stavros'],
];
const bands=['Bijelo dugme','Crvena jabuka','Plavi orkestar','Riblja corba','Prljavo kazaliste','Divlje jagode','Parni valjak','Van Gogh','Bad Copy','Beogradski Sindikat','Dubioza Kolektiv','Prti Bee Gee','Who See','Bajaga i Instruktori'].map(normalizeAnswer);
export function musicPartialPoints(question:Question,answer:string):number {
  if(musicTitle(question,answer)||partialTitle(question,answer)||musicArtist(question,answer))return 50;
  const tokens=words(answer),artist=words(question.artist||'');
  if(!tokens.length||!artist.length)return 0;
  const aliases=artistAliases.find(group=>group.some(a=>normalizeAnswer(a)===normalizeAnswer(question.artist||'')));
  const personal=aliases?words([...aliases].sort((a,b)=>words(b).length-words(a).length)[0]):artist;
  if(personal.length<2||personal.length>3||bands.includes(normalizeAnswer(question.artist||'')))return 0;
  return Math.min(50,Array.from(new Set(personal)).filter(word=>tokens.some(candidate=>wordMatches(word,candidate))).length*25);
}
export function speedBonus(elapsedMs:number,durationMs:number,hinted=false):number {
  const window=durationMs/2;
  return hinted||window<=0||elapsedMs>=window?0:Math.ceil(Math.max(0,Math.min(50,(window-elapsedMs)/window*50)));
}
export function answerPoints(question:Question,answer:string,music:boolean,elapsedMs:number,hinted:boolean,durationMs=music?25000:20000):number {
  if(fullAnswer(question,answer,music))return 100+speedBonus(elapsedMs,durationMs,hinted);
  return music?musicPartialPoints(question,answer):Math.max(0,...question.answers.map(expected=>partialAnswerPoints(words(expected),words(answer))));
}

export function artistIdentity(artist:string):string {return normalizeAnswer(artistAliases.find(group=>group.some(name=>normalizeAnswer(name)===normalizeAnswer(artist)))?.[0]||artist);}
