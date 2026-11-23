# Live Quiz Arena

**Okupi ekipu. Testiraj znanje. Zabavi se.**

Multiplayer kviz za računar i telefon: napravi sobu, podeli PIN ili QR kod i takmičite se uživo. Kaladont opšteg znanja, oblasti koje ekipa bira, mapa sveta i domaći hitovi u muzičkom finalu — bez registracije.

![Početni ekran Live Quiz Arena na računaru](docs/screenshots/home-desktop.png)

## Šta aplikacija trenutno nudi

| Funkcija | Trenutno ponašanje |
| --- | --- |
| Igra uživo | Do 32 učesnika u sobi, ulazak nadimkom i PIN-om ili pozivnicom |
| Izbor oblasti | Svaki takmičar potvrđuje najmanje dve oblasti; sve potvrđene oblasti ulaze u partiju |
| Baza znanja | 2.250 tekstualnih pitanja, devet oblasti, pet nivoa težine i izbor koji podstiče raznovrsnost |
| Mapa sveta | 50 lokacija, pomeranje i uvećavanje mape, bodovi prema udaljenosti |
| Muzičko finale | Deset pitanja iz kataloga od 813 domaćih hitova, uz prepoznavanje naslova ili izvođača |
| Voditelj | Može voditi partiju van konkurencije ili uključiti „Igram sa ekipom“ |
| Rezultati uživo | Serverski tajmer, zaključavanje odgovora, bodovanje i konačan poredak |
| Instalacija | Desktop prečica i instalabilna web aplikacija za telefon preko HTTPS-a |
| Direktna offline igra | Do osam telefona, prethodno sačuvani paket i direktno povezivanje preko QR kodova |

Oblasti: **Geografija, Sport, Film i serije, Nauka, Istorija, Tehnologija, Umjetnost, Priroda i Igrice**. **Pronađi na mapi** je dodatna kartica u istom izboru i računa se u minimum od dve oblasti.

## Pogled u aplikaciju

Snimci su napravljeni u stvarnoj aplikaciji. Izbor oblasti i mapa koriste izolovanu probnu partiju sa testnim učesnicima.

| Početni ekran na telefonu | Izbor oblasti |
| :---: | :---: |
| <img src="docs/screenshots/home-phone.png" width="320" alt="Mobilni početni ekran"> | <img src="docs/screenshots/categories-phone.png" width="320" alt="Biranje najmanje dve oblasti, uključujući Igrice i mapu"> |

![Otkrivanje odgovora u rundi Pronađi na mapi](docs/screenshots/map-desktop.png)

## Kako se igra

1. Voditelj pravi partiju i deli PIN, link ili QR kod iz čekaonice.
2. Igrači ulaze sa svojim nadimkom i potvrđuju najmanje dve oblasti. Voditelj uključuje „Igram sa ekipom“ ako želi da se takmiči.
3. Partija počinje sa pet Kaladont pitanja. Svaka izabrana oblast zatim dobija pet pitanja; više glasova određuje redosled oblasti.
4. Ako je mapa izabrana, igra se pre muzičkog finala. Svaki igrač postavlja i potvrđuje svoju oznaku; cilj i tuđi odgovori otkrivaju se po isteku vremena.
5. Deset muzičkih pitanja sa deset različitih izvođača zatvara partiju. Konačan poredak prati pjesma koju je pobjednik najbrže prepoznao, uključujući priznate djelimične pogotke.

Partija ima **25–65 pitanja**, zavisno od izabranih oblasti. Vreme za obična pitanja je 10, 15 ili 20 sekundi; mapa traje 30 sekundi, a muzika uvijek traje 25 sekundi. Tačan puni odgovor donosi 100 poena i do 50 bonusa samo u prvoj polovini tajmera, bez hinta. U muzici izvođač i naziv pjesme zajedno donose 100 osnovnih poena; samo pjesma ili izvođač donose 50; ime ili prezime po 25, a poznati nadimci poput Cece i Džeja 50. Mapa se boduje prema udaljenosti.

Pored tekstualnog pitanja može se kupiti prvi hint za 15 i drugi za dodatnih 40 poena, ako igrač ima dovoljno poena. Prvi otkriva približno trećinu slova, zaokruženu na najbliži cijeli broj, a drugi ukupno dvije trećine, zaokružene naniže. Za kratke odgovore do 4 slova drugi hint otkriva sve osim jednog slova: za 4 slova to je 1 pa 3; za 7 slova 2 pa 4; za 8 slova 3 pa 5. Razmaci i interpunkcija ne ulaze u broj slova. Pozicije su iste za sve igrače, a drugi hint zadržava prethodno otkrivena slova. Hint ne otkriva cijeli odgovor i isključuje bonus samo za to pitanje. Povratak u Arenu u istom browseru vraća igrača u aktivan meč sa sačuvanim poenima; propuštena pitanja ne donose poene.

Muzički isječci preskaču početni dio dužih snimaka i ponavljaju kasniju muzičku frazu; verzije označene kao instrumental/karaoke ne ulaze u izbor. Deezer ne označava vokalne dionice, pa ovaj izbor nije potvrda da svaki isječak sadrži stihove.

Na svakom pitanju dugme **Dalje** zaključava preskakanje za 0 poena i čeka ostale igrače. Kupljeni hintovi se i dalje naplaćuju. Kada svi takmičari pošalju odgovor ili preskoče, pitanje se odmah zatvara: tačan odgovor prikazuje se dvije sekunde, pa počinje sljedeće pitanje. Voditelj van konkurencije ne zadržava prelazak. Pravilo važi i za mapu, muziku i direktnu offline igru.

Odgovori prihvataju uobičajene padežne oblike i kratke opisne dodatke povezane s pitanjem: „Nemanjići” priznaje i „dinastija Nemanjića”, „Lisabon” priznaje „u gradu Lisabonu”, a „Neretva” priznaje „na Neretvi”. Sadržajne riječi, brojevi i imena porede se odvojeno, uz postojeće alternativne odgovore iz baze. Isto pravilo važi u lajv i direktnoj offline igri. Muzički odgovori zadržavaju razliku između punog naslova i djelimičnih pogodaka.

Za djelimičan višerječni odgovor dodjeljuje se 25–75 poena u koracima od 25, prema udjelu prepoznatih sadržajnih riječi. Odgovor mora sadržati završni pojam, a sve poslate sadržajne riječi moraju odgovarati prihvaćenom odgovoru. „Indukcija” za „elektromagnetna indukcija” donosi 50 poena. Djelimični odgovori nemaju bonus za brzinu i ne povećavaju broj potpuno tačnih odgovora. Puni i prihvaćeni ekvivalentni odgovori koriste redovno bodovanje. Pravilo djelimičnog tekstualnog odgovora primjenjuje se i u direktnoj offline igri; muzika koristi svoje postojeće bodovanje naslova i izvođača.

## Pokretanje na Windows računaru

Potrebni su **.NET 8 SDK**, **Node.js 20+ sa npm-om** i **SQL Server**. Desktop pokretač koristi lokalni servis `MSSQL$SQLEXPRESS`. U `BE/appsettings.json` podesi `ConnectionStrings:DefaultConnection` prema svojoj SQL instanci. Muzička tabela `MusicTracks` kreira se i puni automatski.

```powershell
git clone https://github.com/markom2002/live-quiz-arena.git
cd live-quiz-arena
npm.cmd --prefix FE ci
.\install-desktop-app.ps1
```

Zatim otvori desktop aplikaciju **Live Quiz Arena**. Ona proverava SQL Express, pravi noviji build po potrebi, pokreće server i priprema internet pozivnicu. Ručno pokretanje istog prozora:

```powershell
.\open-arena.ps1 -AppWindow
```

Desktop se otvara na `http://localhost:5087/`. **Telefon koristi link ili QR iz čekaonice**, jer `localhost` na telefonu označava sam telefon. Zatvaranje prozora aplikacije ne zaustavlja server. Logovi pokretača su u `.qa/launcher-*.log`.

## Tri načina igranja

Za stalnu internet adresu i igru sa telefona dok je kućni računar ugašen pripremljen je [paket za hosting](docs/HOSTING.md). Taj hosting još nije aktiviran; postojeće trycloudflare pozivnice i dalje zahtevaju uključen lokalni računar.

Za igranje sa telefona pokreni `Pokreni internet.cmd` iz ove kopije aplikacije. Pokretač preskače portove koje koriste druge kopije i proverava identitet servera. Kada dobije HTTPS adresu, otvara je u browseru: istu adresu otvori na telefonu, napravi sobu i podeli pozivnicu iz čekaonice. Instalacija nije potrebna za ulazak i igranje.

Internet veza se nadgleda i nakon više uzastopnih neuspešnih provera tunel se ponovo priprema. Ako se adresa promeni, podeli novu pozivnicu iz čekaonice. Ranije instalirana aplikacija na staroj adresi treba ponovo da se doda sa aktuelnog HTTPS linka. `stop-internet.ps1` zaustavlja i automatsko obnavljanje veze.

| Režim | Šta je potrebno |
| --- | --- |
| Internet Arena | Računar sa serverom i SQL bazom ostaje uključen; igrači otvaraju aktuelnu HTTPS pozivnicu sa bilo koje mreže |
| Lokalna Wi-Fi Arena | Računar i telefoni su na istoj mreži; koristi se LAN pozivnica, a računar vodi partiju |
| Direktno telefon–telefon | Učesnici unapred pripreme aplikaciju; domaćin sačuva pitanja i muziku, pa povezuje goste preko ponudnog i povratnog QR koda na istom hotspotu/Wi-Fi mreži |

Za pokretanje samo lokalne Arene:

```powershell
.\open-arena.ps1 -AppWindow -LocalOnly
```

Za direktnu igru izaberi **Napolju bez interneta / samo telefoni**. Tokom pripreme na internetu koristi **Sačuvaj pitanja i muziku**. Za samu direktnu partiju laptop, SQL i internet nisu potrebni. Domaćin mora ostati u aplikaciji, a mreža mora dozvoljavati povezivanje uređaja. Ranije sačuvan paket treba osvežiti da sadrži nove oblasti i mapu.

## Veza, instalacija i ograničenja

- Internet pozivnica koristi privremeni Cloudflare tunel. Adresa može da se promeni i nije stalni javni hosting; staru pozivnicu zameni novom iz čekaonice.
- Server proverava da javna adresa zaista vodi do iste instance aplikacije. Zdrava veza se ponovo koristi pri pokretanju.
- Instalacija na telefonu i offline web mogućnosti zahtevaju HTTPS. Na iPhone-u koristi Safari → Podijeli → Dodaj na početni ekran. Obična LAN HTTP adresa služi za igranje kroz browser.
- Internet/LAN partija zahteva dostupan server. Direktni offline režim je poseban tok koji se prethodno priprema i ne prenosi automatski voditelja ako se njegov telefon isključi.
- Novi muzički isečci zavise od dostupnosti izvora; lokalno pripremljeni snimci koriste se u odgovarajućem offline režimu.
- Trenutni frontend build prolazi uz postojeća upozorenja o React hook zavisnostima. Browser provere nisu zamena za fizičku probu svake kombinacije telefona i hotspota.

Detaljnije u [uputstvu za aplikaciju i povezivanje](docs/APP.md).

## Razvoj

Frontend koristi **React 19 + TypeScript**, backend **ASP.NET Core / .NET 8**, a muzika se čuva u **SQL Server** katalogu. Direktna igra telefona koristi **WebRTC**, **IndexedDB** i ručnu razmenu QR kodova. Mapa koristi lokalne vektorske obrise; spoljne map tiles usluge nisu potrebne.

```powershell
# Terminal 1, iz BE/
dotnet run --launch-profile http

# Terminal 2, iz FE/
npm ci
npm start
```

Razvojni frontend je na portu 3000 i koristi proxy ka serveru na 5087. Production aplikacija koristi isti origin za interfejs i Arena API.

## Provere

```powershell
dotnet build BE/BE.csproj
dotnet run --project tests/ArenaChecks
dotnet run --project tests/MapChecks
dotnet run --project tests/ConnectionChecks
python scripts/check-question-bank.py
npm.cmd --prefix FE test -- --watchAll=false --runInBand
npm.cmd --prefix FE run build
```

Frontend trenutno ima **258 testova u 19 test paketa**. Serverske provere pokrivaju bodovanje, dozvole, tajmere, izbor oblasti, cele partije, mapu, preskakanje, prelazak čim svi završe i proveru internet pozivnice. Hintovi se provjeravaju za dužine od 1 do 512 i za svaki odgovor u bazi; isto pravilo automatski važi i za duže odgovore. Hint se bira malom ikonicom sa oznakom nivoa i cijenom u opisu; broj slova odgovora nije prikazan.

Muzički hintovi prikazuju izvođača i pjesmu odvojeno: prvi otkriva 40%, a drugi ukupno 75% slova svakog dijela, zaokruženo naviše. U svakom dijelu ostaje najmanje jedno skriveno slovo. Cijene ostaju 15 pa dodatnih 40 poena. Poznati nadimci poput Cece i Džeja zamjenjuju puno ime izvođača; za Acu Lukasa traži se „Aca Lukas” za svih 50 poena izvođača. „Džej Slavija” donosi 100 osnovnih poena, dok „Džej” ili „Slavija” donosi 50. Bonus opada od 50 do 0 tokom prve polovine tajmera, pa za muziku od 25 sekundi prestaje na 12,5 sekundi.

Za izolovanu browser provjeru povratka u meč, dugih hintova, naplate, bodovanja i pobjedničke pjesme:

```powershell
dotnet build tests/MapChecks/MapChecks.csproj -o .qa/map-rules-checks -p:UseAppHost=false
node tests/quiz-requirements-browser.mjs
```

Potrebni su prethodni frontend build, Edge i najmanje deset pripremljenih lokalnih MP3 isječaka. Test koristi zasebnu sobu i server na portu 5196, mobilni prikaz od 390 px i čuva slike u `.qa/requirements-*-phone.png`. Ne potvrđuje sadržaj stihova u cijelom muzičkom katalogu.

Za stvarni ulazak kroz mobilni browser, uz pokrenut desktop server i lokalno instaliran Edge:

```powershell
# Postavi trenutnu LAN ili HTTPS adresu iz svoje aplikacije:
$env:ARENA_TEST_URL = 'http://IP-RACUNARA:5087'
node tests/phone-join-browser.mjs
```

Za probnu partiju i ponovno snimanje prikaza:

```powershell
# Terminal 1:
dotnet run --project tests/MapChecks -- --serve

# Terminal 2:
$env:ARENA_TEST_URL = 'http://127.0.0.1:5198'
node tests/arena-browser.mjs
node tests/category-selection-browser.mjs
node tests/map-round-browser.mjs
```

Browser testovi čuvaju slike u `.qa/`. Odabrani snimci za ovaj README nalaze se u `docs/screenshots/`.

## Struktura projekta

```text
FE/src/                  Početni ekran, Arena, offline igra i frontend testovi
FE/public/               Manifest, ikone i statički resursi
BE/Arena/                Pravila igre, server, muzika i podaci pitanja
BE/Migrations/           Istorija postojeće SQL šeme
scripts/                 Provere baze i priprema resursa
tests/                  Serverske i browser provere
docs/screenshots/        Aktuelni snimci aplikacije
```

Stare stranice naloga, administracije i ranijeg kviza, njihovi API-ji i nepotrebne biblioteke su uklonjeni. SQL modeli i migracije čuvaju istoriju postojeće baze; postojeći podaci se ne brišu i nisu izloženi kroz stare API-je. Lokalno stanje i tokeni u `BE/arena-data/`, buildovi, preuzeti alati i `.qa/` nisu deo Gita.

Izvori i uredničke napomene: [pitanja](docs/QUESTION_SOURCES.md) · [obrisi mape](FE/src/components/map/README.md).
