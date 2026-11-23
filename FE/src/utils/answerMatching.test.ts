import {fullAnswer,musicArtist,musicTitle,partialTitle,musicPartialPoints,answerPoints,speedBonus} from './answerMatching';
import cases from './textAnswerMatchingCases.json';
test.each(cases)('grammatical answer: $answer / $answers -> $correct',fixture=>{
  expect(fullAnswer(fixture,fixture.answer,Boolean(fixture.music))).toBe(fixture.correct);
});
test('recognises inflected music artists without upgrading partial credit',()=>{
  expect(musicPartialPoints({answers:['Minut dva'],artist:'Sinan Sakić'},'Sinana Sakica - pogresna pjesma')).toBe(50);
  expect(musicPartialPoints({answers:['Naslov'],artist:'Vesna Zmijanac'},'Vesne')).toBe(25);
  expect(musicPartialPoints({answers:['Naslov'],artist:'Dzej Ramadanovski'},'Dzeja')).toBe(50);
  expect(musicPartialPoints({answers:['Minut dva'],artist:'Sinan Sakić'},'Drugi izvodjac - minuta dva')).toBe(50);
});
const song={answers:['Minut, dva'],artist:'Sinan Sakić'};
test.each(['Drugi izvodjac - Minut, dva','drugi izvodjac minut dva','MINUT / DVA — Drugi izvodjac'])('recognizes exact title despite wrong artist: %s',answer=>{
  expect(musicTitle(song,answer)).toBe(true);
  expect(fullAnswer(song,answer,true)).toBe(false);
  expect(musicArtist(song,answer)).toBe(false);
});
test.each([
  ['Vesna Zmijanac','Vesna',25],['Vesna Zmijanac','Zmijanac',25],['Vesna Zmijanac','Vesna pogresno',25],
  ['Vesna Zmijanac','Vesna Zmijanac',50],['Ceca','ceca',50],['Svetlana Raznatovic','Ceca',50],
  ['Dzej Ramadanovski','Džej',50],['Sinan Sakic','Sakic',25],['Sinan Sakic','Sakicevic',0],['Bijelo Dugme','Bijelo',0],
])('artist credit for %s / %s = %i',(artist,answer,points)=>expect(musicPartialPoints({answers:['Pjesma'],artist},answer)).toBe(points));
test('speed bonus ends at ten seconds and hints disable it for every full answer',()=>{
  const q={answers:['Lisabon']};
  expect(answerPoints(q,'Lisabon',false,0,false)).toBe(150);
  expect(answerPoints(q,'Lisabon',false,9999,false)).toBe(101);
  expect(answerPoints(q,'Lisabon',false,10000,false)).toBe(100);
  expect(answerPoints(q,'Lisabon',false,15000,false)).toBe(100);
  expect(answerPoints(q,'Lisabon',false,1000,true)).toBe(100);
  expect(answerPoints(song,'Minut dva',true,11000,false)).toBe(50);
  expect(answerPoints(song,'Sinan',true,0,false)).toBe(25);
});

test.each([10000,15000,20000,25000])('bonus follows the first half of a %i ms timer',duration=>{
  expect(speedBonus(0,duration)).toBe(50);
  expect(speedBonus(duration/4,duration)).toBe(25);
  expect(speedBonus(duration/2-1,duration)).toBe(1);
  expect(speedBonus(duration/2,duration)).toBe(0);
  expect(speedBonus(duration/2+1,duration)).toBe(0);
  expect(speedBonus(0,duration,true)).toBe(0);
});

test.each([
  ['Dzej Ramadanovski','Slavija','dzej slavija',100],
  ['Dzej Ramadanovski','Slavija','slavija džeja',100],
  ['Dzej Ramadanovski','Slavija','Dzej',50],
  ['Dzej Ramadanovski','Slavija','Slavija',50],
  ['Dzej Ramadanovski','Slavija','Dzej pogresna pjesma',50],
  ['Dzej Ramadanovski','Slavija','Ceca Slavija',50],
  ['Svetlana Raznatovic','Beograd','Ceca Beograd',100],
  ['Svetlana Raznatovic','Beograd','Ceca',50],
  ['Vesna Zmijanac','Nevera','Vesna Zmijanac Nevera',100],
  ['Vesna Zmijanac','Nevera','Vesna Zmijanac',50],
  ['Vesna Zmijanac','Nevera','Vesna',25],
  ['Vesna Zmijanac','Nevera','Zmijanac',25],
  ['Vesna Zmijanac','Nevera','Vesna Nevera',50],
  ['Aca Lukas','Licna karta','Aca Lukas Licna karta',100],
  ['Aca Lukas','Licna karta','Lukas Licna karta',50],
  ['Aca Lukas','Licna karta','Aca Lukas',50],
  ['Aca Lukas','Licna karta','Lukas',25],
  ['Aca Lukas','Licna karta','Aca',25],
  ['Bijelo Dugme','Djurdjevdan','Bijelo Djurdjevdan',50],
  ['Dzej','Slavija','Ceca Beograd',0],
])('music base credit: %s / %s / %s = %i',(artist,title,answer,points)=>{
  const q={artist,answers:[title]};
  expect(answerPoints(q,answer,true,0,true)).toBe(points);
  expect(answerPoints(q,answer,true,12500,false)).toBe(points);
  expect(fullAnswer(q,answer,true)).toBe(points===100);
});

test('only complete music answers can earn the half-timer bonus',()=>{
  const q={artist:'Dzej Ramadanovski',answers:['Slavija']};
  expect(answerPoints(q,'dzej slavija',true,0,false)).toBe(150);
  expect(answerPoints(q,'dzej slavija',true,11000,false)).toBe(106);
  expect(answerPoints(q,'dzej slavija',true,12500,false)).toBe(100);
  expect(answerPoints(q,'slavija',true,0,false)).toBe(50);
  expect(answerPoints(q,'dzej',true,0,false)).toBe(50);
});
test('title matching uses full words and accepts short titles and aliases',()=>{
  expect(musicTitle(song,'Drugi izvodjac - minut dvadeset')).toBe(false);
  expect(musicTitle(song,'Drugi izvodjac - minut')).toBe(false);
  expect(musicTitle({answers:['Ti']},'Drugi izvodjac: ti')).toBe(true);
  expect(musicTitle({answers:['Ti']},'Drugi izvodjac: tisina')).toBe(false);
  expect(musicTitle({answers:['Original title','Drugi naziv']},'Pogresan izvodjac - drugi naziv')).toBe(true);
});
test.each(['Sinan Sakic - Minut, dva','sinan sakic minut dva','SINAN SAKIĆ: MINUT / DVA','Minut dva — Sinan Sakic'])('accepts music words regardless of punctuation: %s',answer=>{
  expect(fullAnswer(song,answer,true)).toBe(true);
});
test.each(['Sinan Sakic - pogresna pjesma','sinan sakic pogresna pjesma','Sinan Sakić','pogresna pjesma / Sinan Sakic'])('recognizes artist despite wrong title: %s',answer=>{
  expect(musicArtist(song,answer)).toBe(true);
  expect(fullAnswer(song,answer,true)).toBe(false);
});
test.each(['Sinan Sakicevic - pogresno','Sinan - pogresno','Drugi izvodjac - pogresno','---'])('does not mistake incomplete or unrelated artist for correct: %s',answer=>{
  expect(musicArtist(song,answer)).toBe(false);
  expect(fullAnswer(song,answer,true)).toBe(false);
});
test('combined artist handling only applies to music and keeps existing partial-title rules',()=>{
  expect(fullAnswer(song,'Sinan Sakic minut dva',false)).toBe(false);
  const longSong={answers:['Kad zamirišu jorgovani']};
  expect(partialTitle(longSong,'zamirisu — jorgovani')).toBe(true);
  expect(partialTitle(longSong,'Kad')).toBe(false);
});

test.each([['Elektromagnetna indukcija','indukcija',50],['Elektromagnetna indukcija','magnetna sila',0],['Elektromagnetna indukcija','magnetna',0],['Juzna Amerika','Amerika',50],['Isaac Newton','Newton',50],['Crvena zvezda','zvezdi',50],['Prvi svjetski rat','Drugi svjetski rat',0],['1989 godina','godina',0]])('general partial credit %s / %s = %i',(expected,answer,points)=>{expect(answerPoints({answers:[expected]},answer,false,0,false)).toBe(points);expect(answerPoints({answers:[expected]},answer,false,15000,true)).toBe(points);});

test.each(['dinastija Nemanjica','loza Nemanjica','rod Nemanjica'])('equivalent family expression earns full base credit: %s',answer=>{const q={text:'Kako se zove porodica srpskih vladara?',answers:['Nemanjici']};expect(answerPoints(q,answer,false,12000,false)).toBe(100);expect(answerPoints(q,answer,false,0,true)).toBe(100);});
