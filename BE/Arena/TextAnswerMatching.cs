namespace BE.Arena;

// Every meaningful answer word must match; only grammar and contextual labels vary.
public static class TextAnswerMatching
{
    public static int PartialPoints(string expected,string supplied)
    {
        var ignored=new HashSet<string>{"i","u","na","o","od","sa","s","the","of","de"};
        var left=QuestionBank.Words(expected).Where(w=>!ignored.Contains(w)).ToArray();
        var right=Trim(QuestionBank.Words(supplied),new HashSet<string>(),left).Where(w=>!ignored.Contains(w)).ToArray();
        if(left.Length<2||right.Length==0||right.Length>=left.Length||left.Concat(right).Any(w=>w.Any(char.IsDigit)))return 0;
        if((right.Length==1&&right[^1].Length<4)||!WordMatches(left[^1],right[^1]))return 0;
        int index=0;
        foreach(var word in right){while(index<left.Length&&!WordMatches(left[index],word))index++;if(index==left.Length)return 0;index++;}
        return Math.Min(75,Math.Max(25,(100*right.Length/left.Length/25)*25));
    }
    static readonly (string[] Labels,string[] Context)[] Labels = {
        (new[]{"dinastija","dinastije","dinastiji","dinastiju","dinastijom","porodica","porodice","porodici","porodicu","porodicom","familija","familije","familiji","familiju","vladarska","vladarske","vladarskoj","vladarsku","loza","loze","lozi","lozu","lozom","rod","roda","rodu","rodom"},new[]{"dinastij","porodic","familij","loza","loze","rodu","roda"}),
        (new[]{"grad","grada","gradu","gradom","glavni","glavna","glavnog","glavnom","prestonica","prestonice","prijestonica","prijestonice"},new[]{"grad","prestonic","prijestonic","prestolnic"}),
        (new[]{"rijeka","rijeke","rijeci","rijeku","rijekom","reka","reke","reci","reku","rekom"},new[]{"rijek","rijec","reka","reke","reci","reku"}),
        (new[]{"drzava","drzave","drzavi","drzavu","drzavom","zemlja","zemlje","zemlji","zemlju"},new[]{"drzav","zemlj"}),
        (new[]{"planeta","planete","planeti","planetu","planetom"},new[]{"planet"}),
        (new[]{"pjesma","pjesme","pjesmi","pjesmu","pjesmom","pesma","pesme","pesmi","pesmu","pesmom"},new[]{"pjesm","pesm"}),
        (new[]{"roman","romana","romanu","romanom","knjiga","knjige","knjigu","knjizi","film","filma","filmu","filmom","serija","serije","seriju"},new[]{"roman","knjig","knjiz","film","serij"}),
        (new[]{"godina","godine","godini","godinu","godinom","god"},new[]{"godin"}),
        (new[]{"broj","broja","broju","brojem"},new[]{"broj","koliko"}),
        (new[]{"proces","procesa","procesu","procesom"},new[]{"proces"}),
        (new[]{"sila","sile","sili","silu","silom"},new[]{"sila","sile","sili","silu"})
    };
    static readonly string[][] Introductions = {
        new[]{"mislim","da","je"},new[]{"mislim","da","su"},new[]{"odgovor","je"},
        new[]{"to","je"},new[]{"to","su"},new[]{"u"},new[]{"na"},new[]{"o"},new[]{"iz"},
        new[]{"od"},new[]{"sa"},new[]{"s"},new[]{"za"},new[]{"the"}
    };
    static readonly string[] AdjectiveEndings={"i","a","e","o","u","og","oga","om","ome","oj","im","ima","ih"};
    static readonly HashSet<string> AdjectivesA=new(){"crna","crvena","srebrna","zlatna","juzna","severna","sjeverna","nova","stara","bela","bijela","plava","zelena","glavna","prva","druga","treca","cetvrta","peta","sesta","sedma","osma","deveta","deseta"};
    static readonly string[] Qualifiers={"glavn","najvec","najduz","najvis","najmanj","srpsk","vladarsk","srednjovekovn","srednjovjekovn"};
    internal static bool WordMatches(string expected,string supplied)
    {
        if(expected==supplied)return true;
        string[] irregular={"petar petra petru petrom","aleksandar aleksandra aleksandru aleksandrom","zadar zadra zadru zadrom","centar centra centru centrom","vjetar vjetra vjetru vjetrom","vetar vetra vetru vetrom","pas psa psu psom","otac oca ocu ocem","lovac lovca lovcu lovcem","svetac sveca svecu svecem","misao misli mislima","kost kosti kostima","noc noci nocima","smrt smrti smrcu","ljubav ljubavi ljubavlju","rijec rijeci rijecju","rec reci recju"};
        if(irregular.Any(group=>{var forms=group.Split(' ');return forms.Contains(expected)&&forms.Contains(supplied);}))return true;
        if(expected.EndsWith("ost",StringComparison.Ordinal)&&(supplied==expected+"i"||supplied==expected+"ima"))return true;
        if(expected.Length<3||expected.Any(char.IsDigit)||supplied.Any(char.IsDigit))return false;
        string root=expected;string[] endings;
        if(expected.EndsWith("ici")&&expected.Length>=6){root=expected[..^1];endings=new[]{"","i","a","e","u","em","ima"};}
        else if(expected.EndsWith("i")&&expected.Length>=4){root=expected[..^1];endings=AdjectiveEndings;}
        else if(expected.EndsWith("a")){
            root=expected[..^1];
            endings=expected.EndsWith("ska")||expected.EndsWith("cka")||expected.EndsWith("tna")||expected.EndsWith("vna")||expected.EndsWith("rna")||expected.EndsWith("lna")||AdjectivesA.Contains(expected)?AdjectiveEndings:new[]{"a","e","i","u","om","ama"};
            if(root.EndsWith("k")&&supplied==root[..^1]+"ci")return true;
            if(root.EndsWith("g")&&supplied==root[..^1]+"zi")return true;
        }
        else if(expected.EndsWith("o")||expected.EndsWith("e")){
            root=expected[..^1];endings=new[]{"o","e","a","u","om","em"};
            if(supplied==expected+"a"||supplied==expected+"u")return true;
        }
        else if(!"aeiou".Contains(expected[^1]))endings=new[]{"","a","u","om","em","ima"};
        else return false;
        if(endings.Any(ending=>supplied==root+ending))return true;
        if(expected.Length>=9&&supplied.Length>=8){
            var longer=expected.Length>=supplied.Length?expected:supplied;var shorter=expected.Length>=supplied.Length?supplied:expected;
            if(longer.Length==shorter.Length+1)for(int i=3;i<longer.Length-1;i++)if(longer.Remove(i,1)==shorter)return true;
            if(expected.Length==supplied.Length)for(int i=3;i<expected.Length-1;i++){
                var chars=expected.ToCharArray();(chars[i],chars[i+1])=(chars[i+1],chars[i]);if(new string(chars)==supplied)return true;
            }
        }
        return false;
    }
    internal static bool ContainsWords(string[] supplied,string[] expected)
    {
        if(expected.Length==0||supplied.Length<expected.Length)return false;
        for(int start=0;start<=supplied.Length-expected.Length;start++)
            if(expected.Select((word,i)=>WordMatches(word,supplied[start+i])).All(match=>match))return true;
        return false;
    }
    static List<string> Trim(string[] words,HashSet<string> labels,string[]? canonical=null)
    {
        var result=words.ToList();bool changed;
        do {
            changed=false;
            foreach(var prefix in Introductions)if(canonical!=null&&!canonical.Take(prefix.Length).SequenceEqual(prefix)&&result.Count>prefix.Length&&result.Take(prefix.Length).SequenceEqual(prefix)){
                result.RemoveRange(0,prefix.Length);changed=true;break;
            }
            if(result.Count>1&&labels.Contains(result[0])){result.RemoveAt(0);changed=true;}
            if(result.Count>1&&labels.Contains(result[^1])){result.RemoveAt(result.Count-1);changed=true;}
        }while(changed);
        return result;
    }
    public static bool Matches(string question,string expected,string supplied)
    {
        var canonical=QuestionBank.Words(expected);var candidate=QuestionBank.Words(supplied);
        if(canonical.Length==0||candidate.Length==0)return false;
        var context=QuestionBank.Words(question);
        var labels=Labels.Where(group=>context.Any(word=>group.Context.Any(prefix=>word.StartsWith(prefix,StringComparison.Ordinal))))
            .SelectMany(group=>group.Labels).ToHashSet();
        foreach(var root in Qualifiers)
            if(context.Any(word=>word.StartsWith(root,StringComparison.Ordinal))&&!canonical.Any(word=>word.StartsWith(root,StringComparison.Ordinal)))
                foreach(var word in candidate.Where(word=>word.StartsWith(root,StringComparison.Ordinal)))labels.Add(word);
        var left=Trim(canonical,labels);var right=Trim(candidate,labels,canonical);
        if(left.Any(w=>w.StartsWith("indukcij",StringComparison.Ordinal))&&right.Any(w=>w.StartsWith("indukcij",StringComparison.Ordinal)))
        {
            left=left.Select(w=>w.StartsWith("elektromagnetn",StringComparison.Ordinal)?w[7..]:w).ToList();
            right=right.Select(w=>w.StartsWith("elektromagnetn",StringComparison.Ordinal)?w[7..]:w).ToList();
        }
        return left.Count==right.Count&&left.Zip(right).All(pair=>WordMatches(pair.First,pair.Second));
    }
}
