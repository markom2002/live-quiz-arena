import {hintMask,hintLevels,hintLetterCount,questionHint} from './questionHints';

test('music hints reveal both artist and song with more letters, preserving hidden letters in each',()=>{
  const first=questionHint('Pjesma?','Nevera',1,185,'Vesna Zmijanac');
  const second=questionHint('Pjesma?','Nevera',2,145,'Vesna Zmijanac');
  expect(first).toMatchObject({totalLetters:19,revealedLetters:9,nextRevealLetters:15,nextCost:40,maxLevel:2});
  expect(second).toMatchObject({revealedLetters:15,nextRevealLetters:0});
  const letters=(s:string)=>Array.from(s).filter(c=>/[\p{L}\p{N}]/u.test(c)).length;
  expect(first.mask!.split(' — ').map(letters)).toEqual([6,3]);
  expect(second.mask!.split(' — ').map(letters)).toEqual([10,5]);
  expect(second.mask!.split(' — ').every(s=>s.includes('＿'))).toBe(true);
  Array.from(first.mask!).forEach((c,i)=>{if(c!=='＿')expect(second.mask![i]).toBe(c);});
  expect(questionHint('Pjesma?','Nevera',1,1000,'Vesna Zmijanac').mask).toBe(first.mask);
  expect(questionHint('Pjesma?','Nevera',0,200,'Vesna Zmijanac').mask).toBeNull();
});

test('short music answers cannot buy a hint that reveals no new letters',()=>{
  expect(questionHint('Q','Ti',0,100,'DJ').maxLevel).toBe(1);
  expect(questionHint('Q','A',0,100,'B').maxLevel).toBe(0);
});
test.each([
  [2,1,1],[3,1,2],[4,1,3],[5,2,3],[6,2,4],[7,2,4],[8,3,5],
  [9,3,6],[10,3,6],[11,4,7],[12,4,8],[13,4,8],[14,5,9],[15,5,10],
  [16,5,10],[17,6,11],[18,6,12],[20,7,13],[25,8,16],[30,10,20],
  [40,13,26],[60,20,40],[100,33,66],[160,53,106],
])('%i letters reveal %i then %i letters with nested positions',(length,firstCount,secondCount)=>{
  const answer='A'.repeat(length),first=hintMask('Pitanje?',answer,1),second=hintMask('Pitanje?',answer,2);
  expect(first.replace(/＿/g,'')).toHaveLength(firstCount);
  expect(second.replace(/＿/g,'')).toHaveLength(secondCount);
  expect(hintLetterCount(length,1)).toBe(firstCount);
  expect(hintLetterCount(length,2)).toBe(secondCount);
  expect(second).toContain('＿');
  Array.from(first).forEach((c,i)=>{if(c!=='＿')expect(second[i]).toBe(c);});
});
test('every length through 512 keeps nested hints, hidden letters and deterministic positions',()=>{
  let previousFirst=0,previousSecond=0;
  for(let length=2;length<=512;length++) {
    const answer='AbČđŽ'.repeat(Math.ceil(length/5)).slice(0,length);
    const first=hintMask('Dugi odgovor?',answer,1),second=hintMask('Dugi odgovor?',answer,2);
    const firstCount=first.replace(/＿/g,'').length,secondCount=second.replace(/＿/g,'').length;
    expect(first).toHaveLength(length);expect(second).toHaveLength(length);
    expect(firstCount).toBeGreaterThanOrEqual(previousFirst);
    expect(secondCount).toBeGreaterThanOrEqual(previousSecond);
    expect(firstCount).toBeLessThanOrEqual(secondCount);expect(secondCount).toBeLessThan(length);
    expect(hintMask('Dugi odgovor?',answer,2)).toBe(second);
    Array.from(first).forEach((c,i)=>{if(c!=='＿')expect(second[i]).toBe(c);});
    previousFirst=firstCount;previousSecond=secondCount;
  }
});
test('hint previews show total revealed letters for long multiword answers',()=>{
  const answer='ABCDEFGHIJ KLMNOPQRST';
  expect(questionHint('Pitanje?',answer,0,200)).toMatchObject({totalLetters:20,revealedLetters:0,nextRevealLetters:7,mask:null});
  expect(questionHint('Pitanje?',answer,1,185)).toMatchObject({totalLetters:20,revealedLetters:7,nextRevealLetters:13,nextCost:40});
  expect(questionHint('Pitanje?',answer,2,145)).toMatchObject({totalLetters:20,revealedLetters:13,nextRevealLetters:0,maxLevel:2});
});
test('seven letters reveal two then four at the same nested positions for everyone',()=>{
  const first=hintMask('Grad?','Lisabon',1),second=hintMask('Grad?','Lisabon',2);
  expect(first.replace(/＿/g,'')).toHaveLength(2);
  expect(second.replace(/＿/g,'')).toHaveLength(4);
  expect(hintMask('Grad?','Lisabon',1)).toBe(first);
  Array.from(first).forEach((c,i)=>{if(c!=='＿')expect(second[i]).toBe(c);});
});
test('preserves spaces and accents and never reveals the whole answer',()=>{
  expect(hintMask('Gdje?','Južna Amerika',2)).toContain(' ');
  expect(hintMask('Gdje?','Južna Amerika',2)).toContain('＿');
  expect(hintLevels('5')).toBe(0);
  expect(hintLevels('Ti')).toBe(1);
  expect(hintLevels('Rim')).toBe(2);
});
test('spaces and punctuation do not count as letters when scaling hints',()=>{
  const answer='ČĆ-ŠŽ, AB CD';
  for(const [level,count] of [[1,3],[2,5]]) {
    const mask=hintMask('Pitanje?',answer,level);
    expect(Array.from(mask).filter(c=>/[\p{L}\p{N}]/u.test(c))).toHaveLength(count);
    expect(mask.replace(/[\p{L}\p{N}＿]/gu,'')).toBe('-,  ');
  }
});
