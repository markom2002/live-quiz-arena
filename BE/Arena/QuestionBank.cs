using System.Globalization;
using System.Text;
namespace BE.Arena;

public record ArenaQuestion(string Text, string[] Answers, string Category, string? AudioUrl = null, string? Artist = null, int Difficulty = 1, string? Topic = null, MapLocation? Map = null);
public static class QuestionBank
{
    public const string MapCategory = "Pronađi na mapi";
    public static string[] AvailableCategories => Categories.Keys.Append(MapCategory).ToArray();
    public static bool ValidVotes(string[]? votes) => votes is { Length: >= 2 }
        && votes.Length <= AvailableCategories.Length && votes.Distinct().Count()==votes.Length
        && votes.All(c=>AvailableCategories.Contains(c));
    public static string Normalize(string text) => string.Concat(text.Trim().ToLowerInvariant().Replace("đ", "dj").Normalize(NormalizationForm.FormD).Where(c => CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark && char.IsLetterOrDigit(c)));
    internal static string[] Words(string text) => System.Text.RegularExpressions.Regex.Matches(text.ToLowerInvariant().Replace("đ","dj").Normalize(NormalizationForm.FormD), @"[\p{L}\p{Nd}\p{Mn}]+")
        .Select(match=>Normalize(match.Value)).Where(word=>word.Length>0).ToArray();
    public static bool FullAnswer(ArenaQuestion q,string answer) {
        if(q.AudioUrl!=null)return MusicFullAnswer(q,answer);
        var value=Normalize(answer);
        if(value.Length==0)return !string.IsNullOrWhiteSpace(answer)&&q.Answers.Any(expected=>expected.Trim().Equals(answer.Trim(),StringComparison.OrdinalIgnoreCase));
        if(q.Answers.Any(title=>Normalize(title)==value))return true;
        if(q.Answers.Any(expected=>TextAnswerMatching.Matches(q.Text,expected,answer)))return true;
        if(q.AudioUrl==null||string.IsNullOrWhiteSpace(q.Artist))return false;
        var artist=Normalize(q.Artist);
        return q.Answers.Any(title=>value==artist+Normalize(title)||value==Normalize(title)+artist
            ||TextAnswerMatching.Matches(q.Text,q.Artist+" "+title,answer)||TextAnswerMatching.Matches(q.Text,title+" "+q.Artist,answer));
    }
    public static bool MusicArtist(ArenaQuestion q,string answer) {
        return CreditArtistNames(q).Any(artist=>TextAnswerMatching.ContainsWords(Words(answer),Words(artist)));
    }
    static string[] CreditArtistNames(ArenaQuestion q) {
        if(string.IsNullOrWhiteSpace(q.Artist))return Array.Empty<string>();
        // Lukas alone is a surname here: the requested full artist is Aca Lukas.
        if(ArtistIdentity(q.Artist)==Normalize("Aca Lukas"))return new[]{"Aca Lukas"};
        return ArtistAliases.FirstOrDefault(group=>group.Any(name=>Normalize(name)==Normalize(q.Artist)))??new[]{q.Artist};
    }
    public static bool MusicFullAnswer(ArenaQuestion q,string answer) {
        var tokens=Words(answer);
        bool Matches(string expected,string supplied)=>Normalize(expected)==Normalize(supplied)||TextAnswerMatching.Matches(q.Text,expected,supplied);
        foreach(var artist in CreditArtistNames(q))foreach(var title in q.Answers){
            var value=Normalize(answer);
            if(value==Normalize(artist)+Normalize(title)||value==Normalize(title)+Normalize(artist))return true;
            // Disjoint parts prevent the same word from counting as both artist and title.
            for(int split=1;split<tokens.Length;split++){
                var first=string.Join(" ",tokens.Take(split));var second=string.Join(" ",tokens.Skip(split));
                if(Matches(artist,first)&&Matches(title,second)||Matches(title,first)&&Matches(artist,second))return true;
            }
        }
        return false;
    }
    // Recognisable stage names earn the full artist credit; personal names split it.
    static readonly string[][] ArtistAliases = {
        new[]{"Svetlana Ceca Raznatovic","Svetlana Raznatovic","Ceca Raznatovic","Ceca"},
        new[]{"Dzej Ramadanovski","Dzej"}, new[]{"Lepa Brena","Brena","Fahreta Jahic"},
        new[]{"Zdravko Colic","Cola"}, new[]{"Dino Merlin","Merlin"},
        new[]{"Buba Corelli","Buba"}, new[]{"Jala Brat","Jala"}, new[]{"Ajs Nigrutin","Nigrutin"},
        new[]{"Seka Aleksic","Seka"}, new[]{"Aca Lukas","Lukas"},
        new[]{"Dara Bubamara","Bubamara"}, new[]{"Stoja","Stojanka Novakovic"},
        new[]{"Nedeljko Bajic Baja","Nedeljko Bajic","Baja"},
        new[]{"Predrag Zivkovic Tozovac","Predrag Zivkovic","Tozovac"}, new[]{"Jasmin Stavros","Stavros"}
    };
    public static string ArtistIdentity(string artist) => Normalize(ArtistAliases.FirstOrDefault(group=>group.Any(name=>Normalize(name)==Normalize(artist)))?.First()??artist);
    public static int MusicPartialPoints(ArenaQuestion q,string answer) {
        if(MusicTitle(q,answer)||PartialTitle(q,answer)||MusicArtist(q,answer))return 50;
        var value=Words(answer);var artist=Words(q.Artist??"");
        if(value.Length==0||artist.Length==0)return 0;
        var aliases=ArtistAliases.FirstOrDefault(group=>group.Any(a=>Normalize(a)==Normalize(q.Artist??"")));
        // Bands are phrases, not personal first names/surnames.
        var personal=aliases==null?artist:Words(aliases.OrderByDescending(a=>Words(a).Length).First());
        if(personal.Length<2 || personal.Length>3 || new[]{"bijelodugme","crvenajabuka","plaviorkestar","ribljacorba","prljavokazaliste","divljejagode","parnivaljak","vangogh","badcopy","beogradskisindikat","dubiozakolektiv","prtibeegee","whosee","bajagaiinstruktori"}.Contains(Normalize(q.Artist??"")))return 0;
        return Math.Min(50,personal.Distinct().Count(word=>value.Any(candidate=>TextAnswerMatching.WordMatches(word,candidate)))*25);
    }
    public static bool MusicHint(ArenaQuestion q)=>q.AudioUrl!=null&&!string.IsNullOrWhiteSpace(q.Artist);
    public static string HintAnswer(ArenaQuestion q)=>MusicHint(q)?q.Artist+" — "+q.Answers[0]:q.Answers[0];
    public static int HintLevels(ArenaQuestion q) => MusicHint(q)
        ?RevealedHintLetters(q,2)>RevealedHintLetters(q,1)?2:RevealedHintLetters(q,1)>0?1:0
        :Math.Min(2,Math.Max(0,q.Answers[0].Count(char.IsLetterOrDigit)-1));
    public static int HintLetterCount(int letters,int level,bool music=false) {
        if(level<1||level>2||letters<2)return 0;
        // Round the first third; short answers get all but one letter on the second hint.
        int target=music?(int)Math.Ceiling(letters*(level==1?.4:.75)):level==1?(int)Math.Round(letters/3.0,MidpointRounding.AwayFromZero)
            :letters<=4?letters-1:(int)((long)letters*2/3);
        return Math.Min(letters-1,Math.Max(level,target));
    }
    public static string HintMask(ArenaQuestion q,int level) {
        if(MusicHint(q))return Mask(q.Artist!,true)+" — "+Mask(q.Answers[0],true);
        return Mask(q.Answers[0],false);
        string Mask(string answer,bool music){
        var positions=Enumerable.Range(0,answer.Length).Where(i=>char.IsLetterOrDigit(answer[i])).ToArray();
        int count=HintLetterCount(positions.Length,level,music);
        // FNV-1a over UTF-16 code units, shared with the direct-phone implementation.
        uint Hash(string text,uint hash=2166136261){foreach(char c in text)hash=unchecked((hash^c)*16777619);return hash;}
        uint seed=Hash(q.Text+"|"+answer+"|");
        var visible=positions.OrderBy(i=>Hash(i.ToString(CultureInfo.InvariantCulture),seed)).ThenBy(i=>i).Take(count).ToHashSet();
        return string.Concat(answer.Select((c,i)=>char.IsLetterOrDigit(c)&&!visible.Contains(i)?'＿':c));
        }
    }
    public static int RevealedHintLetters(ArenaQuestion q,int level)=>MusicHint(q)
        ?HintLetterCount(q.Artist!.Count(char.IsLetterOrDigit),level,true)+HintLetterCount(q.Answers[0].Count(char.IsLetterOrDigit),level,true)
        :HintLetterCount(q.Answers[0].Count(char.IsLetterOrDigit),level);
    public static int SpeedBonus(double elapsedSeconds,double durationSeconds,bool hinted=false) {
        var window=durationSeconds/2;
        return hinted||window<=0||elapsedSeconds>=window?0:(int)Math.Ceiling(Math.Clamp((window-elapsedSeconds)/window*50,0,50));
    }
    public static bool MusicTitle(ArenaQuestion q,string answer) {
        var tokens=Words(answer);
        return q.Answers.Any(title=>TextAnswerMatching.ContainsWords(tokens,Words(title)));
    }
    public static bool PartialTitle(ArenaQuestion q,string answer) {
        var tokens=Words(answer);
        if(tokens.Length<2||Normalize(answer).Length<6)return false;
        return q.Answers.Any(title=>{var words=Words(title);return tokens.Length<=words.Length&&tokens.Length>=Math.Ceiling(words.Length/2.0)
            &&Enumerable.Range(0,words.Length-tokens.Length+1).Any(start=>tokens.Select((word,i)=>TextAnswerMatching.WordMatches(words[start+i],word)).All(match=>match));});
    }
    static ArenaQuestion[] Pack(string category, params string[] rows) => rows.Select((row,index) => { var parts = row.Split('~'); return new ArenaQuestion(parts[0], parts[1].Split('|'), category, Difficulty:Math.Min(5,index+1)); }).ToArray();
    public static readonly Dictionary<string, ArenaQuestion[]> Categories = new()
    {
        ["Geografija"] = Pack("Geografija", "Koji je glavni grad Portugala?~Lisabon", "Koja je najveća država po površini?~Rusija", "Koja rijeka protiče kroz Mostar?~Neretva", "Na kom kontinentu je Argentina?~Južna Amerika", "Koji okean je najveći?~Tihi okean|Pacifik"),
        ["Sport"] = Pack("Sport", "Koliko igrača jednog tima počinje fudbalsku utakmicu?~11|jedanaest", "Na kojoj podlozi se igra Wimbledon?~Trava|travi", "U kom sportu se koristi pak?~Hokej|hokej na ledu", "Koliko krugova ima olimpijski simbol?~5|pet", "Koja zemlja je osvojila SP u fudbalu 2022?~Argentina"),
        ["Film i serije"] = Pack("Film i serije", "Kako se preziva čarobnjak Harry iz knjiga J. K. Rowling?~Potter|Poter", "Ko je režirao Titanic iz 1997?~James Cameron|Džejms Kameron|Cameron|Kameron", "Kako se zove grad u kojem živi Batman?~Gotham|Gotam", "Koja filmska nagrada ima zlatnu statuetu viteza?~Oscar|Oskar", "Kako se zove hobit koji nosi Prsten do Mordora?~Frodo|Frodo Baggins|Frodo Bagins"),
        ["Nauka"] = Pack("Nauka", "Koja planeta je poznata kao crvena planeta?~Mars", "Koji element ima simbol O?~Kiseonik|Kisik", "Koliko kostiju tipično ima odrasli čovjek?~206", "Koja sila nas drži na površini Zemlje?~Gravitacija|gravitaciona sila", "Koja je hemijska formula vode?~H2O"),
        ["Istorija"] = Pack("Istorija", "Koje godine je pao Berlinski zid?~1989", "Koji grad je bio središte Rimskog carstva?~Rim", "Koji moreplovac je 1492. stigao do Amerike?~Kristofor Kolumbo|Kolumbo|Christopher Columbus", "Koje godine je završen Drugi svjetski rat?~1945", "Kako se zove drevno pismo sa znacima u obliku klina?~Klinasto|klinasto pismo"),
        ["Tehnologija"] = Pack("Tehnologija", "Koji brojni sistem koristi samo 0 i 1?~Binarni|binarni sistem", "Kako se zove fizički dio računara?~Hardver|hardware", "Koji jezik daje strukturu web stranici?~HTML", "Koja kompanija pravi PlayStation?~Sony|Soni", "Koja skraćenica označava centralni procesor?~CPU"),
        ["Umjetnost"] = Pack("Umjetnost", "Ko je naslikao Mona Lizu?~Leonardo da Vinci|Leonardo da Vinči|Da Vinci", "Koji instrument ima crne i bijele dirke?~Klavir|piano", "Ko je napisao Hamleta?~William Shakespeare|Vilijam Šekspir|Šekspir|Shakespeare", "Kako se zove japanska umjetnost savijanja papira?~Origami", "Ko je naslikao Zvjezdanu noć?~Vincent van Gogh|Vinsent van Gog|Van Gogh|Van Gog"),
        ["Priroda"] = Pack("Priroda", "Koja je najveća životinja na Zemlji?~Plavi kit", "Koji proces biljkama omogućava stvaranje hrane uz svjetlost?~Fotosinteza", "Koliko nogu imaju insekti?~6|šest", "Koji je najtvrđi prirodni mineral?~Dijamant", "Kako se zove nauka o pticama?~Ornitologija"),
        ["Igrice"] = Array.Empty<ArenaQuestion>()
    };
    static QuestionBank() {
        var seedTopics = new Dictionary<string,string[]> {
            ["Geografija"] = new[] { "Države", "Države", "Vode", "Kontinenti", "Okeani" },
            ["Sport"] = new[] { "Fudbal", "Tenis", "Zimski sportovi", "Olimpijske igre", "Fudbal" },
            ["Film i serije"] = new[] { "Filmski junaci", "Režija", "Filmski svetovi", "Filmske nagrade", "Filmski junaci" },
            ["Nauka"] = new[] { "Astronomija", "Hemija", "Anatomija", "Mehanika", "Hemija" },
            ["Istorija"] = new[] { "Hladni rat", "Rim", "Moreplovstvo", "Ratovi", "Kulturna istorija" },
            ["Tehnologija"] = new[] { "Programiranje", "Uređaji", "Programiranje", "Istorija tehnologije", "Uređaji" },
            ["Umjetnost"] = new[] { "Slikarstvo", "Muzika", "Pozorište", "Primenjena umetnost", "Slikarstvo" },
            ["Priroda"] = new[] { "Mora", "Biljke", "Insekti", "Geologija", "Ptice" }
        };
        foreach(var (category,topics) in seedTopics)
            Categories[category]=Categories[category].Select((q,i)=>q with { Topic=topics[i] }).ToArray();
        var path = Path.Combine(System.AppContext.BaseDirectory,"Arena","Data","questions.json");
        if(!File.Exists(path)) path=Path.Combine(Directory.GetCurrentDirectory(),"Arena","Data","questions.json");
        if(!File.Exists(path))path=Path.Combine(Directory.GetCurrentDirectory(),"BE","Arena","Data","questions.json");
        var extra=System.Text.Json.JsonSerializer.Deserialize<ArenaQuestion[]>(File.ReadAllText(path),new System.Text.Json.JsonSerializerOptions{PropertyNameCaseInsensitive=true})!;
        foreach(var group in extra.GroupBy(q=>q.Category)) Categories[group.Key]=Categories[group.Key].Concat(group).DistinctBy(q=>Normalize(q.Text)).ToArray();
    }
    public static ArenaQuestion[] PickProgressive(IEnumerable<ArenaQuestion> source,IReadOnlyDictionary<string,int>? usage=null) {
        var pool=source.ToList();var selected=new List<ArenaQuestion>();
        var topics=new HashSet<string>();var answers=new HashSet<string>();
        for(int level=1;level<=5;level++) {
            var q=pool.OrderBy(q=>Math.Abs(q.Difficulty-level))
                .ThenBy(q=>topics.Contains(Normalize(q.Topic??q.Text)))
                .ThenBy(q=>q.Answers.Select(Normalize).Any(answers.Contains))
                .ThenBy(q=>usage?.GetValueOrDefault(Normalize(q.Text))??0)
                .ThenBy(_=>Random.Shared.Next()).First();
            selected.Add(q);pool.Remove(q);
            topics.Add(Normalize(q.Topic??q.Text));
            foreach(var answer in q.Answers.Select(Normalize).Where(a=>a.Length>0))answers.Add(answer);
        }
        return selected.OrderBy(q=>q.Difficulty).ToArray();
    }
    public static ArenaQuestion[] NewChain(IReadOnlyDictionary<string,int>? usage=null,IEnumerable<ArenaQuestion>? source=null) {
        var pool=(source??Categories.Values.SelectMany(q=>q)).Where(q=>Normalize(q.Answers[0]).Length>0).OrderBy(q=>usage?.GetValueOrDefault(Normalize(q.Text))??0).ThenBy(_=>Random.Shared.Next()).ToArray();
        int attempts=0;
        bool Build(List<ArenaQuestion> chain) {
            if(++attempts>20000)return false;
            if(chain.Count==5)return true;
            foreach(var q in pool.Where(q=>!chain.Contains(q)&&(chain.Count==0||Normalize(chain[^1].Answers[0])[^1]==Normalize(q.Answers[0])[0]))) {
                chain.Add(q);if(Build(chain))return true;chain.RemoveAt(chain.Count-1);
            }return false;
        }
        var chain=new List<ArenaQuestion>();return Build(chain)?chain.ToArray():source!=null?PickProgressive(source,usage):Chains[Random.Shared.Next(Chains.Length)];
    }
    public static readonly ArenaQuestion[][] Chains = {
        Pack("Kaladont", "Koja planeta je poznata po svojim prstenovima?~Saturn", "Koja rijeka protiče kroz Mostar?~Neretva", "Kako se zove kontinent na kojem je Egipat?~Afrika", "Kako se zove najveća prašuma na svijetu?~Amazonija", "Koji grčki bog je bog rata?~Ares"),
        Pack("Kaladont", "Koji je glavni grad Italije?~Rim", "Kako se zove crvena planeta?~Mars", "Koji je glavni grad Bosne i Hercegovine?~Sarajevo", "Kako se zove jezero na čijoj obali je grad Ohrid?~Ohridsko", "Kako se zove nauka o pticama?~Ornitologija"),
        Pack("Kaladont", "Koji je glavni grad Norveške?~Oslo", "Kako se zove japanska umjetnost savijanja papira?~Origami", "Koja država ima glavni grad Bagdad?~Irak", "Koji instrument ima crne i bijele dirke?~Klavir", "Koji je glavni grad Italije?~Rim")
    };
}
