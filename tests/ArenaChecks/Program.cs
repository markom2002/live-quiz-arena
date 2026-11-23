global using Microsoft.Extensions.Configuration;
using BE.Arena;
using System.Text.Json;

static void Check(bool pass, string message) { if (!pass) throw new Exception(message); Console.WriteLine("PASS " + message); }
static JsonElement J(object value) => JsonSerializer.SerializeToElement(value, new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase });
static void Reject(Action action, string message) { try { action(); } catch (Exception e) when (e is InvalidOperationException or UnauthorizedAccessException) { Check(true, message); return; } throw new Exception(message); }

foreach (var chain in QuestionBank.Chains)
{
    Check(chain.Length == 5, "Chain has five questions");
    for (int i = 1; i < 5; i++) Check(QuestionBank.Normalize(chain[i - 1].Answers[0])[^1] == QuestionBank.Normalize(chain[i].Answers[0])[0], "Last letter matches next initial");
}
Check(QuestionBank.Normalize(" ĐorĐe, ČĆŠŽ! ") == "djordjeccsz", "Diacritics, punctuation and case normalization");
var clock = new TestClock();
var directory = Path.Combine(Path.GetTempPath(), "pugs-checks-" + Guid.NewGuid().ToString("N"));
var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { ["Arena:DataPath"] = directory }).Build();
var service = new ArenaService(clock, config);
var host = J(service.Create("Domaćin", 20)); var code = host.GetProperty("code").GetString()!; var token = host.GetProperty("token").GetString()!;
var guest = J(service.Join(code, "Igrač")); var guestToken = guest.GetProperty("token").GetString()!;
Reject(() => service.Join(code, "igrač"), "Duplicate nickname rejected");
Reject(() => service.State(code, "fake"), "Invalid token rejected");
Reject(() => service.Start(code, guestToken), "Guest cannot start");
Reject(() => service.Answer(code, token, 0, "anything"), "No pre-game scoring");
Reject(() => service.Start(code, token), "Missing clips block start");
var categories = QuestionBank.Categories.Keys.Take(4).ToArray();
var observer=J(service.Join(code,"Observer")); var observerToken=observer.GetProperty("token").GetString()!; service.Vote(code,observerToken,categories);
Reject(() => service.Vote(code, guestToken, new[] { "Sport", "Sport", "Sport", "Sport" }), "Duplicate categories rejected");
service.Vote(code, guestToken, categories);
service.With(code, token, (r, p) => { for (int i = 0; i < 10; i++) r.Music.Add(new ArenaQuestion("Pjesma?", new[] { "Naslov " + i }, "Muzičko finale", "clip.mp3", "Izvođač")); return true; });
service.Start(code, token); Reject(() => service.Start(code, token), "Double start rejected");
clock.Add(4);
var first = J(service.State(code, guestToken));
Check(first.GetProperty("answer").ValueKind == JsonValueKind.Null, "Correct answer hidden during question");
Check(!first.ToString().Contains("clip.mp3"), "Future clips hidden");
int expected = 0;
for (int i = 0; i < 35; i++)
{
    string correct = service.With(code, token, (r, p) => r.Questions[i].AudioUrl!=null?r.Questions[i].Artist+" "+r.Questions[i].Answers[0]:r.Questions[i].Answers[0]);
    service.Answer(code, guestToken, i, correct); expected += 150;
    var hidden = J(service.State(code, observerToken));
    Check(hidden.GetProperty("players")[0].GetProperty("score").GetInt32() == expected - (150), "Current score hidden until reveal " + i);
    var locked = J(service.State(code, guestToken));
    Check(locked.GetProperty("players")[0].GetProperty("score").GetInt32()==expected,"Submitted player sees live points "+i);
    Check(locked.GetProperty("players")[0].GetProperty("responseMs").GetInt32()==0,"Response time is server measured "+i);
    Check(locked.GetProperty("rankingLive").GetBoolean(),"Locked ranking is live "+i);
    Check(!hidden.GetProperty("rankingLive").GetBoolean(),"Unanswered player cannot infer correctness "+i);
    Check(hidden.GetProperty("players")[0].GetProperty("questionPoints").ValueKind==JsonValueKind.Null,"Current gains hidden from unanswered player "+i);
    Reject(() => service.Answer(code, guestToken, i, correct), "Duplicate answer rejected " + i);
    clock.Add(i>=25?25:20); var reveal = J(service.State(code, guestToken));
    Check(reveal.GetProperty("phase").GetString() == "reveal", "Reveal phase " + i);
    Check(reveal.GetProperty("points").GetInt32() == (150), "Server computes points " + i);
    Reject(() => service.Answer(code, token, i, correct), "Late answer rejected " + i);
    clock.Add(5);
    service = new ArenaService(clock, config); // Simulate restart every round.
    var restored = J(service.State(code, guestToken));
    Check(restored.GetProperty("me").GetString() == "Igrač", "Token and player survive restart " + i);
}
var final = J(service.State(code, guestToken));
Check(final.GetProperty("phase").GetString() == "finished", "Exactly 35 questions then finish");
Check(final.GetProperty("players")[0].GetProperty("score").GetInt32() == expected, "Final leaderboard and scores survive restarts");
// Tie handling, fastest wrong answer, average time and restart persistence.
var h2=J(service.Create("Voditelj",20));var c2=h2.GetProperty("code").GetString()!;var t2=h2.GetProperty("token").GetString()!;
var a2=J(service.Join(c2,"Ana"));var ta=a2.GetProperty("token").GetString()!;
var b2=J(service.Join(c2,"Boris"));var tb=b2.GetProperty("token").GetString()!;
var c3=J(service.Join(c2,"Cedo"));var tc=c3.GetProperty("token").GetString()!;
foreach(var t in new[]{ta,tb,tc}) service.Vote(c2,t,categories);
service.With(c2,t2,(r,p)=>{for(int j=0;j<10;j++)r.Music.Add(new ArenaQuestion("Music?",new[]{"Test"},"Music","test.mp3","Test Artist"));return true;});
service.Start(c2,t2);clock.Add(4);service.State(c2,ta);
var answer2=service.With(c2,t2,(r,p)=>r.Questions[0].Answers[0]);
clock.Add(1);service.Answer(c2,tc,0,"wrong fixture");
clock.Add(1);service.Answer(c2,ta,0,answer2);service.Answer(c2,tb,0,answer2);
var ranked=J(service.State(c2,t2));var list=ranked.GetProperty("players");
Check(list[0].GetProperty("rank").GetInt32()==1&&list[1].GetProperty("rank").GetInt32()==1,"Tied scores share first rank");
Check(list[2].GetProperty("rank").GetInt32()==3,"Competition ranking handles tied leaders");
Check(list[2].GetProperty("fastest").GetBoolean()&&list[2].GetProperty("questionPoints").GetInt32()==0,"Fastest submission does not imply correct answer");
Check(list[0].GetProperty("responseMs").GetInt32()==2000&&list[0].GetProperty("averageMs").GetDouble()==2000,"Response and average use server clock");
Check(list[2].GetProperty("rankChange").GetInt32()==-2,"Rank movement compares previous question standings");
Check(ranked.GetProperty("answeredCount").GetInt32()==3&&ranked.GetProperty("competitorCount").GetInt32()==3,"Host excluded from response progress");
service=new ArenaService(clock,config);var resumed=J(service.State(c2,ta));
Check(resumed.GetProperty("players")[0].GetProperty("responseMs").GetInt32()==2000,"Timings survive server restart");
// Victory soundtrack belongs to the winner's fastest correct musical answer.
var vh=J(service.Create("Show host",20));var vc=vh.GetProperty("code").GetString()!;var vt=vh.GetProperty("token").GetString()!;
service.Join(vc,"Champion");service.Join(vc,"Runner");
service.With(vc,vt,(r,p)=>{
    r.Questions=Enumerable.Range(0,30).Select(i=>new ArenaQuestion("Question",new[]{"Song "+i},i>=25?"Music":"General",i>=25?"test.mp3":null,"Artist")).ToArray();
    var winner=r.Players[1];var runner=r.Players[2];winner.Score=1000;runner.Score=500;
    winner.Answers[25]=("wrong",0);winner.ResponseTimesMs[25]=100;
    winner.Answers[26]=("Song 26",140);winner.ResponseTimesMs[26]=3000;
    winner.Answers[27]=("Song 27",145);winner.ResponseTimesMs[27]=2000;
    runner.Answers[28]=("Song 28",149);runner.ResponseTimesMs[28]=500;
    Check(ArenaService.GetVictorySong(r)==null,"Celebration music inaccessible before finish");
    r.Phase="finished";r.Index=29;
    var song=ArenaService.GetVictorySong(r)!;
    Check(song.Index==27&&song.Player=="Champion"&&song.ResponseMs==2000,"Winner's fastest correct music answer chosen, not opponent or wrong answer");
    winner.Answers.Remove(27);winner.Answers.Remove(26);
    Check(ArenaService.GetVictorySong(r)==null,"No soundtrack when winner has no correct music answer");
    winner.Answers[25]=("Artist",50);
    Check(ArenaService.GetVictorySong(r)?.Index==25,"Winner's fastest recognised artist also qualifies for victory music");
    winner.Answers[25]=("wrong",0);
    winner.Score=500;
    Check(ArenaService.GetVictorySong(r)?.Player=="Runner","Tied winners use the fastest eligible shared victory track");
    return true;
});
service=new ArenaService(clock,config);
Check(service.With(vc,vt,(r,p)=>ArenaService.GetVictorySong(r)?.Index)==28,"Victory music selection survives restart");
var victoryState=J(service.State(vc,vt)).GetProperty("victory");
Check(victoryState.GetProperty("winnerNames").GetArrayLength()==2,"Shared victory names are explicit");
// A new room is a new match: fresh PIN, empty guest roster, old enrolments invalid.
var rh=J(service.Create("Fresh host",20));var rc=rh.GetProperty("code").GetString()!;var rt=rh.GetProperty("token").GetString()!;
var rg=J(service.Join(rc,"Returning guest"));var rgt=rg.GetProperty("token").GetString()!;
Reject(()=>service.ResetLobby(rc,rgt),"Guest cannot clear waiting room");
service.Participation(rc,rt,true);service.Vote(rc,rt,categories);service.Vote(rc,rgt,categories);service.ResetLobby(rc,rt);
var empty=J(service.State(rc,rt));Check(empty.GetProperty("players").GetArrayLength()==1,"Host reset leaves only the host");
Check(empty.GetProperty("votes").GetArrayLength()==0,"Votes reset for fresh lobby");
Reject(()=>service.State(rc,rgt),"Removed guest token cannot re-enter silently");
var joinedAgain=J(service.Join(rc,"Returning guest"));Check(joinedAgain.GetProperty("token").GetString()!=rgt,"Returning guest explicitly joins with fresh token");
service.Leave(rc,joinedAgain.GetProperty("token").GetString()!);Check(J(service.State(rc,rt)).GetProperty("players").GetArrayLength()==1,"Leaving lobby removes guest immediately");
service.Leave(rc,rt);Reject(()=>service.State(rc,rt),"Host leaving closes the waiting room");
var reserved=JsonSerializer.Deserialize<string[]>(File.ReadAllText(Path.Combine(directory,"used-room-codes.json")))!;
Check(reserved.Contains(rc),"Closed room PIN remains reserved on disk");
service=new ArenaService(clock,config);var fresh=J(service.Create("New match",20));var newCode=fresh.GetProperty("code").GetString()!;
Check(!reserved.Contains(newCode),"New room PIN is fresh even after server restart");
Check(J(service.State(newCode,fresh.GetProperty("token").GetString()!)).GetProperty("players").GetArrayLength()==1,"New match never carries guests from an earlier room");
Reject(()=>service.ResetLobby(c2,t2),"Cannot clear participants during an active game");
// Host role is server enforced and survives restart.
var ph=J(service.Create("Playing host",20));var pc=ph.GetProperty("code").GetString()!;var pt=ph.GetProperty("token").GetString()!;
var pg=J(service.Join(pc,"Opponent"));var pgt=pg.GetProperty("token").GetString()!;
Reject(()=>service.Vote(pc,pt,categories),"Spectator host cannot vote");
Reject(()=>service.Participation(pc,pgt,true),"Guest cannot change host role");
service.Participation(pc,pt,true);service.Vote(pc,pt,categories);service.Participation(pc,pt,false);
Check(J(service.State(pc,pt)).GetProperty("votes").GetArrayLength()==0,"Disabling participation clears host votes");
service.Participation(pc,pt,true);service.Vote(pc,pgt,categories);
service.With(pc,pt,(r,p)=>{for(int i=0;i<10;i++)r.Music.Add(new ArenaQuestion("Music",new[]{"Host song"},"Music","test.mp3"));return true;});
Reject(()=>service.Start(pc,pt),"Playing host must also choose categories");
service.Vote(pc,pt,categories);service.Start(pc,pt);clock.Add(4);
Reject(()=>service.Participation(pc,pt,false),"Host role cannot change during match");
var hostState=J(service.State(pc,pt));Check(hostState.GetProperty("competitorCount").GetInt32()==2,"Playing host included in competition");
service.With(pc,pt,(r,p)=>{r.Players[1].Score=150;r.Players[1].Answers[0]=("answer",150);return true;});
hostState=J(service.State(pc,pt));Check(!hostState.GetProperty("rankingLive").GetBoolean(),"Playing host has no privileged live correctness view");
var hostAnswer=service.With(pc,pt,(r,p)=>r.Questions[0].Answers[0]);service.Answer(pc,pt,0,hostAnswer);
Check(J(service.State(pc,pt)).GetProperty("submitted").GetBoolean(),"Playing host can answer");
service=new ArenaService(clock,config);Check(J(service.State(pc,pt)).GetProperty("hostParticipates").GetBoolean(),"Host role survives restart");
service.With(pc,pt,(r,p)=>{r.Index=29;r.Phase="finished";p.Score=500;p.Answers[25]=("Host song",150);p.ResponseTimesMs[25]=500;return true;});
var hostVictory=J(service.State(pc,pt));Check(hostVictory.GetProperty("victory").GetProperty("winnerNames")[0].GetString()=="Playing host","Playing host can win");
Check(hostVictory.GetProperty("victory").GetProperty("song").GetProperty("player").GetString()=="Playing host","Host victory selects their fastest correct song");
Check(QuestionBank.Categories.Values.Sum(x=>x.Length)>=2000,"Expanded bank of at least 2000 questions loaded");
foreach(var (category,bank) in QuestionBank.Categories) {
    Check(bank.Length>=250,category+" has at least 250 questions");
    Check(bank.All(q=>!string.IsNullOrWhiteSpace(q.Topic)&&q.Answers.Length>0&&q.Answers.All(a=>!string.IsNullOrWhiteSpace(a))&&QuestionBank.Normalize(q.Answers[0]).Length>0),category+" has topics and valid answers for chains");
    Check(bank.Select(q=>QuestionBank.Normalize(q.Text)).Distinct().Count()==bank.Length,category+" has no identical questions");
    for(int level=1;level<=5;level++)Check(bank.Count(q=>q.Difficulty==level)>=50,category+" has broad coverage at difficulty "+level);
}
ArenaQuestion Editorial(string text,int level,string topic,params string[] answers)=>new(text,answers.Length>0?answers:new[]{text},"Test",Difficulty:level,Topic:topic);
var editorialPool=new[]{Editorial("First",1,"Rules"),Editorial("Same subject",2,"Rules"),Editorial("History",2,"History"),Editorial("Nature",3,"Nature"),Editorial("Science",4,"Science"),Editorial("Art",5,"Art")};
var editorialUsage=new Dictionary<string,int>{{QuestionBank.Normalize("History"),100}};
for(int draw=0;draw<30;draw++)Check(QuestionBank.PickProgressive(editorialPool,editorialUsage)[1].Text=="History","New topic preferred over a repeated template even if used more often");
var aliasPool=new[]{Editorial("First",1,"A","Đus","deuce"),Editorial("Repeat",2,"B","DEUCE"),Editorial("New answer",2,"C"),Editorial("Third",3,"D"),Editorial("Fourth",4,"E"),Editorial("Fifth",5,"F")};
Check(QuestionBank.PickProgressive(aliasPool)[1].Text=="New answer","Repeated answer aliases avoided across different topics");
var fallbackPool=Enumerable.Range(1,5).Select(i=>Editorial("Question "+i,i,"Only topic")).ToArray();
Check(QuestionBank.PickProgressive(fallbackPool).Select(q=>q.Difficulty).SequenceEqual(Enumerable.Range(1,5)),"Difficulty progression preserved when topics must repeat");
for(int j=0;j<30;j++){var ch=QuestionBank.NewChain();Check(ch.Length==5&&ch.Zip(ch.Skip(1)).All(pair=>QuestionBank.Normalize(pair.First.Answers[0])[^1]==QuestionBank.Normalize(pair.Second.Answers[0])[0]),"Dynamic chain valid");}
service.With(pc,pt,(r,p)=>{r.Phase="question";r.Index=26;r.Deadline=clock.GetUtcNow().AddSeconds(25);p.Answers.Remove(26);return true;});
service.Answer(pc,pt,26,"Host song");
Check(J(service.State(pc,pt)).GetProperty("seconds").GetInt32()==25,"Music always lasts twenty-five seconds");
service.With(pc,pt,(r,p)=>{r.Index=27;r.Questions[27]=r.Questions[27] with {Artist="Test Artist"};r.Deadline=clock.GetUtcNow().AddSeconds(25);p.Answers.Remove(27);return true;});
service.Answer(pc,pt,27,"Test Artist");
Check(service.With(pc,pt,(r,p)=>p.Answers[27].Points)==50,"Artist-only answer earns fifty points");
foreach(var category in QuestionBank.Categories.Values){for(int draw=0;draw<20;draw++){var selected=QuestionBank.PickProgressive(category);Check(selected.Length==5&&selected.Zip(selected.Skip(1)).All(pair=>pair.First.Difficulty<=pair.Second.Difficulty),"Five progressively harder questions");}}
var songQuestion=new ArenaQuestion("Song",new[]{"Kad zamirisu jorgovani"},"Music", "test.mp3","Singer");
Check(QuestionBank.PartialTitle(songQuestion,"zamirisu jorgovani"),"Meaningful partial song title accepted");
Check(!QuestionBank.PartialTitle(songQuestion,"Kad"),"Generic single word is not a partial song answer");
service.With(pc,pt,(r,p)=>{r.Index=28;r.Phase="question";r.Questions[28]=songQuestion;r.Deadline=clock.GetUtcNow().AddSeconds(25);p.Answers.Remove(28);return true;});
service.Answer(pc,pt,28,"Kad zamirisu jorgovani");Check(service.With(pc,pt,(r,p)=>p.Answers[28].Points)==50,"Title alone earns fifty without speed bonus");
service.With(pc,pt,(r,p)=>{r.Index=29;r.Questions[29]=songQuestion;r.Deadline=clock.GetUtcNow().AddSeconds(25);p.Answers.Remove(29);return true;});
service.Answer(pc,pt,29,"zamirisu jorgovani");Check(service.With(pc,pt,(r,p)=>p.Answers[29].Points)==50,"Partial title earns fifty without speed bonus");
var sinanSong=new ArenaQuestion("Song",new[]{"Minut, dva"},"Music","test.mp3","Sinan Sakić");
foreach(var (answer,expectedMusicPoints) in new (string,int)[]{
    ("Sinan Sakic - Minut, dva",150),("sinan sakic minut dva",150),("SINAN SAKIĆ: MINUT / DVA",150),
    ("Minut dva — Sinan Sakic",150),("minut,dva",50),
    ("Drugi izvodjac - Minut, dva",50),("drugi izvodjac minut dva",50),("Minut / dva — Drugi izvodjac",50),
    ("Drugi izvodjac - minut dvadeset",0),("Drugi izvodjac - minut",0),
    ("Sinan Sakic - pogresna pjesma",50),("sinan sakic pogresna pjesma",50),("Sinan Sakić",50),
    ("pogresna pjesma / Sinan Sakic",50),("Sinan Sakicevic - pogresno",25),("Sinan - pogresno",25),("---",0)
}) {
    service.With(pc,pt,(r,p)=>{r.Index=29;r.Phase="question";r.Questions[29]=sinanSong;r.Deadline=clock.GetUtcNow().AddSeconds(25);p.Answers.Remove(29);return true;});
    service.Answer(pc,pt,29,answer);
    Check(service.With(pc,pt,(r,p)=>p.Answers[29].Points)==expectedMusicPoints,"Music scoring: "+answer);
}
var shortSong=sinanSong with {Answers=new[]{"Ti","Drugi naziv"}};
foreach(var (answer,expectedMusicPoints) in new (string,int)[]{("Drugi izvodjac: ti",50),("Drugi izvodjac: tisina",0),("Pogresan izvodjac - drugi naziv",50)}) {
    service.With(pc,pt,(r,p)=>{r.Index=29;r.Phase="question";r.Questions[29]=shortSong;r.Deadline=clock.GetUtcNow().AddSeconds(25);p.Answers.Remove(29);return true;});
    service.Answer(pc,pt,29,answer);
    Check(service.With(pc,pt,(r,p)=>p.Answers[29].Points)==expectedMusicPoints,"Short and alternate music title: "+answer);
}
// Hint purchases, privacy, recovery, and the speed-bonus boundary use the server clock.
var hh=J(service.Create("Hint host",20));var hc=hh.GetProperty("code").GetString()!;var ht=hh.GetProperty("token").GetString()!;
var ha=J(service.Join(hc,"Hint Ana")).GetProperty("token").GetString()!;
var hb=J(service.Join(hc,"Hint Boris")).GetProperty("token").GetString()!;
service.With(hc,ht,(r,p)=>{
    r.Questions=Enumerable.Range(0,5).Select(i=>new ArenaQuestion("Grad?",new[]{"Lisabon"},"Geografija")).ToArray();
    r.Phase="question";r.Index=0;r.Deadline=clock.GetUtcNow().AddSeconds(20);
    r.Players[1].Score=200;r.Players[2].Score=200;return true;
});
Reject(()=>service.Hint(hc,ht,0,1),"Spectator cannot buy hints");
Reject(()=>service.Hint(hc,ha,1,1),"Cannot buy a future question hint");
Reject(()=>service.Hint(hc,ha,0,2),"Second hint requires first purchase");
service.Hint(hc,ha,0,1);
var hintA=J(service.State(hc,ha)).GetProperty("hint");
Check(hintA.GetProperty("balance").GetInt32()==185&&hintA.GetProperty("mask").GetString()!.Count(char.IsLetterOrDigit)==2,"First hint costs fifteen and reveals two of seven letters");
Check(hintA.GetProperty("totalLetters").GetInt32()==7&&hintA.GetProperty("revealedLetters").GetInt32()==2&&hintA.GetProperty("nextRevealLetters").GetInt32()==4,"Server previews exact revealed-letter counts");
Check(J(service.State(hc,hb)).GetProperty("hint").GetProperty("mask").ValueKind==JsonValueKind.Null,"Unpurchased hint letters stay private");
service.Hint(hc,hb,0,1);
Check(J(service.State(hc,hb)).GetProperty("hint").GetProperty("mask").GetString()==hintA.GetProperty("mask").GetString(),"Every player gets identical hint positions");
Reject(()=>service.Hint(hc,ha,0,1),"Duplicate purchase cannot charge twice");
service.Hint(hc,ha,0,2);
var hintB=J(service.State(hc,ha)).GetProperty("hint");
Check(hintB.GetProperty("balance").GetInt32()==145&&hintB.GetProperty("mask").GetString()!.Count(char.IsLetterOrDigit)==4,"Second hint costs forty more and reveals four of seven letters");
service=new ArenaService(clock,config);
Check(J(service.State(hc,ha)).GetProperty("hint").GetProperty("level").GetInt32()==2,"Purchased hints survive restart and resume");
service.Answer(hc,ha,0,"Lisabon");
Check(service.With(hc,ha,(r,p)=>p.Answers[0].Points==100&&p.Score==245),"Hint removes bonus even for immediate correct answer");
Reject(()=>service.Hint(hc,ha,0,2),"Cannot use a hint after locking answer");
service.Leave(hc,ha);clock.Add(50);
Check(service.With(hc,ha,(r,p)=>p.Score==245&&p.Answers.Count==1&&r.Index==2),"Absent player keeps points and token, misses questions, and resumes ongoing match");
service.With(hc,hb,(r,p)=>{p.Score=0;return true;});
Reject(()=>service.Hint(hc,hb,2,1),"Insufficient points cannot buy hint");
service.Answer(hc,ha,2,"Lisabon");
Check(service.With(hc,ha,(r,p)=>p.Answers[2].Points)==150,"A new question restores bonus eligibility");
clock.Add(10);service.Answer(hc,hb,2,"Lisabon");
Check(service.With(hc,hb,(r,p)=>p.Answers[2].Points)==100,"Exactly ten seconds has no bonus");
clock.Add(ArenaService.EarlyRevealSeconds);service.State(hc,ha);clock.Add(11);service.Answer(hc,ha,3,"Lisabon");
Check(service.With(hc,ha,(r,p)=>p.Answers[3].Points)==100,"Correct late answer still earns one hundred points");
Check(QuestionBank.HintLevels(new("Q",new[]{"Ti"},"C"))==1&&QuestionBank.HintLevels(new("Q",new[]{"5"},"C"))==0,"Short hints cannot reveal an entire answer");
foreach(var (length,firstCount,secondCount) in new[]{(2,1,1),(3,1,2),(4,1,3),(5,2,3),(6,2,4),(7,2,4),(8,3,5),(9,3,6),(10,3,6),(11,4,7),(12,4,8),(13,4,8),(14,5,9),(15,5,10),(16,5,10),(17,6,11),(18,6,12),(20,7,13),(25,8,16),(30,10,20),(40,13,26),(60,20,40),(100,33,66),(160,53,106)}) {
    var q=new ArenaQuestion("Pitanje?",new[]{new string('A',length)},"C");
    var firstHint=QuestionBank.HintMask(q,1);var secondHint=QuestionBank.HintMask(q,2);
    Check(firstHint.Count(char.IsLetterOrDigit)==firstCount&&secondHint.Count(char.IsLetterOrDigit)==secondCount&&secondHint.Contains('＿'),"Proportional hints for "+length+" letters");
    Check(firstHint.Select((c,i)=>c=='＿'||secondHint[i]==c).All(x=>x),"Second hint preserves previously revealed letters for length "+length);
}
bool ValidHint(ArenaQuestion q) {
    var first=QuestionBank.HintMask(q,1);var second=QuestionBank.HintMask(q,2);int letters=q.Answers[0].Count(char.IsLetterOrDigit);
    return first.Length==q.Answers[0].Length&&second.Length==first.Length
        &&first.Count(char.IsLetterOrDigit)<=second.Count(char.IsLetterOrDigit)
        &&(letters==0||second.Count(char.IsLetterOrDigit)<letters)
        &&first.Select((c,i)=>(c=='＿'||second[i]==c)&&(!char.IsLetterOrDigit(second[i])||second[i]==q.Answers[0][i])).All(x=>x)
        &&second==QuestionBank.HintMask(q,2);
}
Check(Enumerable.Range(1,512).All(length=>ValidHint(new("Dugi odgovor?",new[]{new string('A',length)},"C"))),"All lengths from one to 512 retain deterministic nested hints and a hidden letter");
Check(QuestionBank.Categories.Values.SelectMany(q=>q).All(ValidHint),"Every question in the bank supports proportional hints with preserved punctuation");
foreach(var (artist,answer,points) in new[]{("Vesna Zmijanac","Vesna",25),("Vesna Zmijanac","Zmijanac",25),("Vesna Zmijanac","Vesna pogresno",25),("Ceca","Ceca",50),("Svetlana Raznatovic","Ceca",50),("Dzej Ramadanovski","Džej",50),("Sinan Sakic","Sakicevic",0),("Bijelo Dugme","Bijelo",0)})
    Check(QuestionBank.MusicPartialPoints(new("Song",new[]{"Naslov"},"Music","clip",artist),answer)==points,"Artist and nickname credit: "+artist+" / "+answer);
// Answers and explicit skips both finish a turn; spectator hosts never block it.
var fastHost=J(service.Create("Fast host",20));var fc=fastHost.GetProperty("code").GetString()!;var ft=fastHost.GetProperty("token").GetString()!;
var fa=J(service.Join(fc,"Fast Ana")).GetProperty("token").GetString()!;
var fb=J(service.Join(fc,"Fast Boris")).GetProperty("token").GetString()!;
Reject(()=>service.Skip(fc,fa,0),"Cannot skip before the game starts");
service.With(fc,ft,(r,p)=>{
    r.Questions=new[]{new ArenaQuestion("Grad?",new[]{"Lisabon"},"C"),MapRound.Questions[0],new ArenaQuestion("Pjesma?",new[]{"Naslov"},"Music","clip.mp3","Vesna Zmijanac")};
    r.Index=0;r.Phase="question";r.Deadline=clock.GetUtcNow().AddSeconds(20);r.Players[1].Score=200;r.Players[2].Score=200;return true;
});
Reject(()=>service.Skip(fc,ft,0),"Spectator cannot skip and does not block competitors");
Reject(()=>service.Skip(fc,fa,1),"Cannot skip another question");
Reject(()=>service.Skip(fc,"invalid",0),"Skip requires the original player token");
service.Hint(fc,fa,0,1);service.Skip(fc,fa,0);
var skipState=J(service.State(fc,fa));
Check(skipState.GetProperty("phase").GetString()=="question"&&skipState.GetProperty("answeredCount").GetInt32()==1,"One skip waits while another player is still answering");
Check(skipState.GetProperty("submitted").GetBoolean()&&skipState.GetProperty("skipped").GetBoolean()&&skipState.GetProperty("answer").ValueKind==JsonValueKind.Null,"Skip locks the turn without revealing the answer early");
Check(service.With(fc,fa,(r,p)=>p.Score==185&&p.Correct==0&&p.Answers[0].Points==0&&!p.ResponseTimesMs.ContainsKey(0)),"Skip awards no points, retains hint charge and does not count as a timed answer");
Reject(()=>service.Skip(fc,fa,0),"Duplicate skip cannot be submitted twice");
Reject(()=>service.Answer(fc,fa,0,"Lisabon"),"Skipped answer cannot be replaced");
Reject(()=>service.Hint(fc,fa,0,2),"Skipped question cannot buy another hint");
service=new ArenaService(clock,config);
Check(J(service.State(fc,fa)).GetProperty("skipped").GetBoolean(),"Skip survives restart and player recovery");
service.Answer(fc,fb,0,"Lisabon");
var immediate=J(service.State(fc,fa));
Check(immediate.GetProperty("phase").GetString()=="reveal"&&immediate.GetProperty("answer").GetString()=="Lisabon","Last answer immediately reveals the question after another player skips");
Check(DateTimeOffset.Parse(immediate.GetProperty("deadline").GetString()!)-clock.GetUtcNow()==TimeSpan.FromSeconds(ArenaService.EarlyRevealSeconds),"Fast completion has only a two-second answer reveal");
Check(!immediate.GetProperty("players").EnumerateArray().First(p=>p.GetProperty("name").GetString()=="Fast Ana").GetProperty("fastest").GetBoolean(),"Skip never receives the fastest-answer badge");
clock.Add(ArenaService.EarlyRevealSeconds);
Check(J(service.State(fc,fa)).GetProperty("index").GetInt32()==1&&!J(service.State(fc,fa)).GetProperty("skipped").GetBoolean(),"Next question starts without waiting for the original question timer");
service.Skip(fc,fa,1);var fastTarget=MapRound.Questions[0].Map!;
service.AnswerMap(fc,fb,1,fastTarget.Latitude,fastTarget.Longitude);
Check(J(service.State(fc,fa)).GetProperty("phase").GetString()=="reveal"&&J(service.State(fc,fa)).GetProperty("map").GetProperty("target").ValueKind==JsonValueKind.Object,"A map answer plus a skip also reveals immediately");
clock.Add(ArenaService.EarlyRevealSeconds);service.State(fc,fa);
service.Skip(fc,fa,2);Check(J(service.State(fc,fb)).GetProperty("phase").GetString()=="question","First music skip waits for the other player");
service.Skip(fc,fb,2);Check(J(service.State(fc,fb)).GetProperty("phase").GetString()=="reveal","All skips immediately reveal the music answer");
clock.Add(ArenaService.EarlyRevealSeconds);
Check(J(service.State(fc,fa)).GetProperty("phase").GetString()=="finished"&&ArenaService.GetVictorySong(service.With(fc,ft,(r,p)=>r))==null,"Last skipped question finishes the match without selecting an unrecognised song");
var playingFastHost=J(service.Create("Playing fast host",20));var pfc=playingFastHost.GetProperty("code").GetString()!;var pft=playingFastHost.GetProperty("token").GetString()!;
var pfg=J(service.Join(pfc,"Fast guest")).GetProperty("token").GetString()!;
service.With(pfc,pft,(r,p)=>{r.HostParticipates=true;r.Questions=new[]{new ArenaQuestion("Grad?",new[]{"Lisabon"},"C")};r.Index=0;r.Phase="question";r.Deadline=clock.GetUtcNow().AddSeconds(20);return true;});
service.Skip(pfc,pfg,0);Check(J(service.State(pfc,pft)).GetProperty("phase").GetString()=="question","Participating host must also finish their turn");
service.Answer(pfc,pft,0,"Lisabon");Check(J(service.State(pfc,pfg)).GetProperty("phase").GetString()=="reveal","All actual answers immediately reveal the question");
using(var matchingCases=JsonDocument.Parse(File.ReadAllText(Path.Combine(System.AppContext.BaseDirectory,"textAnswerMatchingCases.json")))){
    foreach(var fixture in matchingCases.RootElement.EnumerateArray()){
        bool isMusic=fixture.TryGetProperty("music",out var musicFlag)&&musicFlag.GetBoolean();
        var q=new ArenaQuestion(fixture.GetProperty("text").GetString()!,fixture.GetProperty("answers").EnumerateArray().Select(a=>a.GetString()!).ToArray(),"Test",isMusic?"clip.mp3":null,
            fixture.TryGetProperty("artist",out var artistName)?artistName.GetString():null);
        string candidate=fixture.GetProperty("answer").GetString()!;
        Check(QuestionBank.FullAnswer(q,candidate)==fixture.GetProperty("correct").GetBoolean(),"Grammar and meaning: "+candidate+" / "+q.Answers[0]);
    }
}
Check(QuestionBank.Categories.Values.SelectMany(rows=>rows).All(q=>q.Answers.All(answer=>QuestionBank.FullAnswer(q,answer))),"Every existing answer alias remains accepted");
var dynastyQuestion=QuestionBank.Categories["Istorija"].Single(q=>q.Answers.Any(a=>QuestionBank.Normalize(a)=="nemanjici"));
Check(QuestionBank.FullAnswer(dynastyQuestion,"dinastija nemanjica"),"Reported dynasty example is accepted on the actual question from the bank");
var relaxedHost=J(service.Create("Relaxed host",20));var rlc=relaxedHost.GetProperty("code").GetString()!;var rlt=relaxedHost.GetProperty("token").GetString()!;
var rlg=J(service.Join(rlc,"Relaxed player")).GetProperty("token").GetString()!;service.Join(rlc,"Waiting player");
service.With(rlc,rlt,(r,p)=>{r.Questions=new[]{dynastyQuestion,dynastyQuestion,new ArenaQuestion("Ko je osnovao dinastiju?",new[]{"Stefan Nemanja"},"Istorija")};r.Phase="question";r.Index=0;r.Deadline=clock.GetUtcNow().AddSeconds(20);return true;});
service.Answer(rlc,rlg,0,"dinastija nemanjica");
Check(service.With(rlc,rlg,(r,p)=>p.Score==150&&p.Correct==1),"Recognised grammatical variant earns full points and counts as correct");
service.With(rlc,rlt,(r,p)=>{r.Index=1;r.Deadline=clock.GetUtcNow().AddSeconds(20);return true;});
service.Hint(rlc,rlg,1,1);service.Answer(rlc,rlg,1,"porodica Nemanjića");
Check(service.With(rlc,rlg,(r,p)=>p.Answers[1].Points==100&&p.Score==235&&p.Correct==2),"Relaxed answer matching still respects hint charges and bonus exclusion");
service.With(rlc,rlt,(r,p)=>{r.Index=2;r.Deadline=clock.GetUtcNow().AddSeconds(20);return true;});
service.Answer(rlc,rlg,2,"Stefan Nemanjić");
Check(service.With(rlc,rlg,(r,p)=>p.Score==235&&p.Correct==2&&p.Answers[2].Points==0),"A different ruler is not mistaken for a grammatical variant");
Check(service.With(code, token,(r,p)=>r.Questions.Skip(5).Where(q=>q.AudioUrl==null&&q.Map==null).All(q=>r.Selected.Contains(q.Category))),"All questions after Kaladont use selected categories only");
Check(service.With(code,token,(r,p)=>r.Questions.Skip(5).Take(r.Selected.Length*5).Select((q,i)=>q.Category==r.Selected[i/5]).All(match=>match)),"Selected categories remain in consecutive five-question blocks after Kaladont");
foreach(var (partialExpected,answer,points) in new[]{("Elektromagnetna indukcija","indukcija",50),("Elektromagnetna indukcija","magnetna sila",0),("Juzna Amerika","Amerika",50),("Isaac Newton","Newton",50),("Prvi svjetski rat","Drugi svjetski rat",0),("1989 godina","godina",0)}) Check(TextAnswerMatching.PartialPoints(partialExpected,answer)==points,"General partial credit: "+answer);
service.With(rlc,rlt,(r,p)=>{r.Questions[2]=new ArenaQuestion("Pojava?",new[]{"Elektromagnetna indukcija"},"Nauka");r.Phase="question";r.Deadline=clock.GetUtcNow().AddSeconds(20);r.Players[1].Answers.Remove(2);return true;});
service.Answer(rlc,rlg,2,"indukcija");
Check(service.With(rlc,rlg,(r,p)=>p.Answers[2].Points==50&&p.Score==285&&p.Correct==2),"Partial answer earns fifty without speed bonus or full-correct count");
foreach(var duration in new[]{10,15,20}){service.With(rlc,rlt,(r,p)=>{r.Seconds=duration;r.Questions[2]=new ArenaQuestion("Music?",new[]{"Song"},"Music","clip.mp3");r.Phase="question";r.Deadline=clock.GetUtcNow().AddSeconds(25);return true;});Check(J(service.State(rlc,rlg)).GetProperty("seconds").GetInt32()==25,"Music duration fixed for admin setting "+duration);}
Check(QuestionBank.ArtistIdentity("Dzej")==QuestionBank.ArtistIdentity("Dzej Ramadanovski"),"Stage name cannot repeat same artist");
// Regression coverage for duration-based bonuses and combined music answers.
var bh=J(service.Create("Bonus host",20));var bc=bh.GetProperty("code").GetString()!;var bt=bh.GetProperty("token").GetString()!;
var bg=J(service.Join(bc,"Bonus guest")).GetProperty("token").GetString()!;
foreach(int seconds in new[]{10,15,20,25})foreach(var (elapsedMs,expectedBonus) in new[]{(0.0,50),(seconds*250.0,25),(seconds*500.0-1,1),(seconds*500.0,0),(seconds*500.0+1,0)}){
    service.With(bc,bt,(r,p)=>{
        r.Seconds=seconds==25?10:seconds;r.Questions=new[]{seconds==25?new ArenaQuestion("Music?",new[]{"Slavija"},"Music","clip.mp3","Dzej Ramadanovski"):new ArenaQuestion("Grad?",new[]{"Lisabon"},"General")};
        r.Index=0;r.Phase="question";r.Deadline=clock.GetUtcNow().AddMilliseconds(seconds*1000-elapsedMs);r.Players[1].Answers.Clear();r.Players[1].Hints.Clear();return true;
    });
    service.Answer(bc,bg,0,seconds==25?"Dzej Slavija":"Lisabon");
    Check(service.With(bc,bg,(r,p)=>p.Answers[0].Points)==100+expectedBonus,$"Actual server bonus: timer {seconds}s, elapsed {elapsedMs}ms");
}
foreach(var (artist,title,answer,points) in new[]{
    ("Dzej Ramadanovski","Slavija","dzej slavija",100),("Dzej Ramadanovski","Slavija","slavija dzeja",100),
    ("Dzej Ramadanovski","Slavija","Dzej",50),("Dzej Ramadanovski","Slavija","Slavija",50),
    ("Dzej Ramadanovski","Slavija","Ceca Slavija",50),("Svetlana Raznatovic","Beograd","Ceca Beograd",100),
    ("Svetlana Raznatovic","Beograd","Ceca",50),("Vesna Zmijanac","Nevera","Vesna Zmijanac Nevera",100),
    ("Vesna Zmijanac","Nevera","Vesna Nevera",50),("Vesna Zmijanac","Nevera","Vesna",25),
    ("Aca Lukas","Licna karta","Aca Lukas Licna karta",100),("Aca Lukas","Licna karta","Lukas Licna karta",50),
    ("Aca Lukas","Licna karta","Aca Lukas",50),("Aca Lukas","Licna karta","Lukas",25),
    ("Bijelo Dugme","Djurdjevdan","Bijelo Djurdjevdan",50),("Dzej","Slavija","Ceca Beograd",0)
}){
    service.With(bc,bt,(r,p)=>{r.Questions[0]=new ArenaQuestion("Music?",new[]{title},"Music","clip.mp3",artist);r.Phase="question";r.Deadline=clock.GetUtcNow().AddMilliseconds(12500);r.Players[1].Answers.Clear();return true;});
    service.Answer(bc,bg,0,answer);
    Check(service.With(bc,bg,(r,p)=>p.Answers[0].Points)==points,"Music combined base credit: "+answer);
}
var musicHintQuestion=new ArenaQuestion("Pjesma?",new[]{"Nevera"},"Music","clip.mp3","Vesna Zmijanac");
var musicHint1=QuestionBank.HintMask(musicHintQuestion,1).Split(" — ");
var musicHint2=QuestionBank.HintMask(musicHintQuestion,2).Split(" — ");
Check(musicHint1.Select(part=>part.Count(char.IsLetterOrDigit)).SequenceEqual(new[]{6,3})&&musicHint2.Select(part=>part.Count(char.IsLetterOrDigit)).SequenceEqual(new[]{10,5}),"Music hints reveal 40% then 75% of artist and title separately");
Check(musicHint2.All(part=>part.Contains('＿'))&&QuestionBank.RevealedHintLetters(musicHintQuestion,2)==15,"Music hints preserve hidden letters in both parts");
Check(QuestionBank.HintLevels(new("Q",new[]{"Ti"},"Music","clip","DJ"))==1&&QuestionBank.HintLevels(new("Q",new[]{"A"},"Music","clip","B"))==0,"Short music hints never charge for no extra letters");
service.With(bc,bt,(r,p)=>{r.Questions[0]=musicHintQuestion;r.Phase="question";r.Deadline=clock.GetUtcNow().AddSeconds(25);r.Players[1].Answers.Clear();r.Players[1].Score=200;return true;});
service.Hint(bc,bg,0,1);service.Hint(bc,bg,0,2);
var mh=J(service.State(bc,bg)).GetProperty("hint");
Check(mh.GetProperty("balance").GetInt32()==145&&mh.GetProperty("totalLetters").GetInt32()==19&&mh.GetProperty("revealedLetters").GetInt32()==15,"Music hint API charges 15 then 40 and reports artist plus title letters");
service.Answer(bc,bg,0,"Vesna Zmijanac Nevera");
Check(service.With(bc,bg,(r,p)=>p.Answers[0].Points)==100,"Combined music answer with hints earns no bonus");
Console.WriteLine("All arena checks passed. Temporary test data: " + directory);

class TestClock : TimeProvider
{
    DateTimeOffset now = DateTimeOffset.UtcNow;
    public override DateTimeOffset GetUtcNow() => now;
    public void Add(int seconds) => now = now.AddSeconds(seconds);
}
