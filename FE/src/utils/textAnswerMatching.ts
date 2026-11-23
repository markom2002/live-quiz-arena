// Match meaningful words in order; recognise only grammar and contextual labels.
const labels:[string[],string[]][]=[
  [['dinastija','dinastije','dinastiji','dinastiju','dinastijom','porodica','porodice','porodici','porodicu','porodicom','familija','familije','familiji','familiju','vladarska','vladarske','vladarskoj','vladarsku','loza','loze','lozi','lozu','lozom','rod','roda','rodu','rodom'],['dinastij','porodic','familij','loza','loze','rodu','roda']],
  [['grad','grada','gradu','gradom','glavni','glavna','glavnog','glavnom','prestonica','prestonice','prijestonica','prijestonice'],['grad','prestonic','prijestonic','prestolnic']],
  [['rijeka','rijeke','rijeci','rijeku','rijekom','reka','reke','reci','reku','rekom'],['rijek','rijec','reka','reke','reci','reku']],
  [['drzava','drzave','drzavi','drzavu','drzavom','zemlja','zemlje','zemlji','zemlju'],['drzav','zemlj']],
  [['planeta','planete','planeti','planetu','planetom'],['planet']],
  [['pjesma','pjesme','pjesmi','pjesmu','pjesmom','pesma','pesme','pesmi','pesmu','pesmom'],['pjesm','pesm']],
  [['roman','romana','romanu','romanom','knjiga','knjige','knjigu','knjizi','film','filma','filmu','filmom','serija','serije','seriju'],['roman','knjig','knjiz','film','serij']],
  [['godina','godine','godini','godinu','godinom','god'],['godin']],
  [['broj','broja','broju','brojem'],['broj','koliko']],
  [['proces','procesa','procesu','procesom'],['proces']],
  [['sila','sile','sili','silu','silom'],['sila','sile','sili','silu']],
];
const introductions=[['mislim','da','je'],['mislim','da','su'],['odgovor','je'],['to','je'],['to','su'],['u'],['na'],['o'],['iz'],['od'],['sa'],['s'],['za'],['the']];
const adjectiveEndings=['i','a','e','o','u','og','oga','om','ome','oj','im','ima','ih'];
const adjectivesA=new Set(['crna','crvena','srebrna','zlatna','juzna','severna','sjeverna','nova','stara','bela','bijela','plava','zelena','glavna','prva','druga','treca','cetvrta','peta','sesta','sedma','osma','deveta','deseta']);
const qualifiers=['glavn','najvec','najduz','najvis','najmanj','srpsk','vladarsk','srednjovekovn','srednjovjekovn'];
export function wordMatches(expected:string,supplied:string):boolean {
  if(expected===supplied)return true;
  const irregular=['petar petra petru petrom','aleksandar aleksandra aleksandru aleksandrom','zadar zadra zadru zadrom','centar centra centru centrom','vjetar vjetra vjetru vjetrom','vetar vetra vetru vetrom','pas psa psu psom','otac oca ocu ocem','lovac lovca lovcu lovcem','svetac sveca svecu svecem','misao misli mislima','kost kosti kostima','noc noci nocima','smrt smrti smrcu','ljubav ljubavi ljubavlju','rijec rijeci rijecju','rec reci recju'];
  if(irregular.some(group=>{const forms=group.split(' ');return forms.includes(expected)&&forms.includes(supplied);}))return true;
  if(expected.endsWith('ost')&&(supplied===expected+'i'||supplied===expected+'ima'))return true;
  if(expected.length<3||/\d/.test(expected)||/\d/.test(supplied))return false;
  let root=expected,endings:string[];
  if(expected.endsWith('ici')&&expected.length>=6){root=expected.slice(0,-1);endings=['','i','a','e','u','em','ima'];}
  else if(expected.endsWith('i')&&expected.length>=4){root=expected.slice(0,-1);endings=adjectiveEndings;}
  else if(expected.endsWith('a')){
    root=expected.slice(0,-1);
    endings=expected.endsWith('ska')||expected.endsWith('cka')||expected.endsWith('tna')||expected.endsWith('vna')||expected.endsWith('rna')||expected.endsWith('lna')||adjectivesA.has(expected)?adjectiveEndings:['a','e','i','u','om','ama'];
    if(root.endsWith('k')&&supplied===root.slice(0,-1)+'ci')return true;
    if(root.endsWith('g')&&supplied===root.slice(0,-1)+'zi')return true;
  }else if(expected.endsWith('o')||expected.endsWith('e')){
    root=expected.slice(0,-1);endings=['o','e','a','u','om','em'];
    if(supplied===expected+'a'||supplied===expected+'u')return true;
  }else if(!'aeiou'.includes(expected.slice(-1)))endings=['','a','u','om','em','ima'];
  else return false;
  if(endings.some(ending=>supplied===root+ending))return true;
  if(expected.length>=9&&supplied.length>=8){
    const longer=expected.length>=supplied.length?expected:supplied,shorter=expected.length>=supplied.length?supplied:expected;
    if(longer.length===shorter.length+1)for(let i=3;i<longer.length-1;i++)if(longer.slice(0,i)+longer.slice(i+1)===shorter)return true;
    if(expected.length===supplied.length)for(let i=3;i<expected.length-1;i++){
      const chars=expected.split('');[chars[i],chars[i+1]]=[chars[i+1],chars[i]];if(chars.join('')===supplied)return true;
    }
  }
  return false;
}
export function containsAnswerWords(supplied:string[],expected:string[]):boolean {
  if(!expected.length||supplied.length<expected.length)return false;
  for(let start=0;start<=supplied.length-expected.length;start++)
    if(expected.every((word,i)=>wordMatches(word,supplied[start+i])))return true;
  return false;
}
function trim(words:string[],allowed:Set<string>,canonical?:string[]):string[] {
  const result=[...words];let changed:boolean;
  do{
    changed=false;
    for(const prefix of introductions)if(canonical&&!prefix.every((word,i)=>canonical[i]===word)&&result.length>prefix.length&&prefix.every((word,i)=>result[i]===word)){
      result.splice(0,prefix.length);changed=true;break;
    }
    if(result.length>1&&allowed.has(result[0])){result.shift();changed=true;}
    if(result.length>1&&allowed.has(result[result.length-1])){result.pop();changed=true;}
  }while(changed);
  return result;
}
export function textAnswerMatches(question:string[],expected:string[],supplied:string[]):boolean {
  if(!expected.length||!supplied.length)return false;
  const allowed=new Set(labels.filter(([,prefixes])=>question.some(word=>prefixes.some(prefix=>word.startsWith(prefix)))).flatMap(([words])=>words));
  for(const root of qualifiers)if(question.some(word=>word.startsWith(root))&&!expected.some(word=>word.startsWith(root)))
    supplied.filter(word=>word.startsWith(root)).forEach(word=>allowed.add(word));
  let left=trim(expected,allowed),right=trim(supplied,allowed,expected);
  if(left.some(w=>w.startsWith('indukcij'))&&right.some(w=>w.startsWith('indukcij'))){
    left=left.map(w=>w.startsWith('elektromagnetn')?w.slice(7):w);
    right=right.map(w=>w.startsWith('elektromagnetn')?w.slice(7):w);
  }
  return left.length===right.length&&left.every((word,i)=>wordMatches(word,right[i]));
}
export function partialAnswerPoints(expected:string[],supplied:string[]):number {
  const ignored=new Set(['i','u','na','o','od','sa','s','the','of','de']);
  const left=expected.filter(w=>!ignored.has(w)),right=trim(supplied,new Set(),left).filter(w=>!ignored.has(w));
  if(left.length<2||!right.length||right.length>=left.length||[...left,...right].some(w=>/\d/.test(w)))return 0;
  if((right.length===1&&right[right.length-1].length<4)||!wordMatches(left[left.length-1],right[right.length-1]))return 0;
  let index=0;
  for(const word of right){while(index<left.length&&!wordMatches(left[index],word))index++;if(index===left.length)return 0;index++;}
  return Math.min(75,Math.max(25,Math.floor(100*right.length/left.length/25)*25));
}
