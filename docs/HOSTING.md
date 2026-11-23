# Stalna internet Arena bez uključenog kućnog računara

Status: pripremljen je Docker paket; aplikacija još NIJE objavljena na stalnom hostingu. Postojeći trycloudflare link i dalje zavisi od lokalnog računara. Sam Dockerfile to ne menja.

## Šta se postavlja

Jedan javni servis pokreće React interfejs i .NET API na istoj HTTPS adresi. SQL Server čuva muzički katalog, a trajan disk aplikacije čuva sobe, iskorišćene PIN-ove, izbor pitanja i audio keš. SQL baza i aplikacija moraju biti na internet serverima, a ne na kućnom računaru. Pokretač za Windows i Cloudflare quick tunnel se na hostingu ne koriste.

Dockerfile iz korena repozitorijuma pravi frontend i objavljuje backend. Sluša na portu **8080**. U sliku se ne kopiraju lokalne sobe, tokeni igrača, preuzeti alati, .env fajlovi ni lokalni appsettings fajlovi.

## Podešavanja servisa

U hosting panelu podesi:

| Podešavanje | Vrednost |
| --- | --- |
| Build | Dockerfile iz korena projekta |
| Javni port | 8080 |
| HTTPS | Uključeno, stalni domen servisa |
| Health check | `/api/arena/health` |
| Broj instanci | 1; sobe su u memoriji jedne instance uz čuvanje na disku |
| Trajan disk aplikacije | `/data`, dozvoljen upis procesu aplikacije |
| `ConnectionStrings__DefaultConnection` | SQL Server konekcija ka hostovanoj bazi, sa posebnim korisnikom za ovu bazu |
| `Arena__PublicUrl` | Stalna javna HTTPS adresa bez putanje, npr. `https://kviz.example.com` |

`Arena__PublicMode=true`, produkcioni režim i putanja `/data` već su podešeni u slici. Nemoj postavljati `Arena__Ephemeral=true`. Isključi automatsko uspavljivanje servisa tokom partije. Nemoj horizontalno skalirati ovu verziju na više replika.

Primer formata konekcije (stvarnu vrednost čuvaj samo u tajnama hosting servisa):

```text
Server=tcp:SQL-SERVER,1433;Database=QuizAppDB;User ID=arena_app;Password=HOSTING_SECRET;Encrypt=True;TrustServerCertificate=False;
```

Baza `QuizAppDB` i njen SQL korisnik moraju prethodno postojati. Aplikacija pri pokretanju kreira i puni samo tabelu `MusicTracks`, pa korisniku trebaju prava za kreiranje te tabele i čitanje/upis u sopstvenoj bazi. Windows `Trusted_Connection=True` sa lokalnog računara ne radi za ovu konfiguraciju. Za samostalni SQL Server kontejner koristi poseban trajan disk za `/var/opt/mssql`, privatnu mrežu i odgovarajuće podešenu TLS konekciju. Ne izlaži SQL port javnosti radi igranja.

SQL Server kontejner zahteva Linux x86-64 i najmanje 2 GB RAM-a za bazu; aplikaciji i sistemu treba dodatna memorija. Za produkciju izaberi odgovarajuću licenciranu ediciju, npr. Express u okviru njenih ograničenja, umesto Developer edicije.

## Izgradnja i provera

Na mašini sa Docker-om, iz korena projekta:

```sh
docker build -t live-quiz-arena .
```

Posle postavljanja podesi `ARENA_TEST_URL` na novu HTTPS adresu i pokreni:

```sh
node tests/internet-play-http.mjs
```

Test pravi probnu partiju i proverava početnu stranicu, instalacione resurse, pravljenje sobe, ulazak drugog igrača, glasanje, pokretanje i odgovor. Zatim na dva fizička telefona sa različitih mreža proveri istu igru. Ponovi proveru nakon restartovanja servisa i potvrdi da su trajan disk i baza sačuvani. Za proveru nezavisnosti, ugasi kućni računar i pristupi novoj adresi preko mobilnog interneta.

Nakon uspešne provere novu stalnu adresu instaliraj na telefonima. Ranije ikonice sa trycloudflare adresama neće se same preusmeriti. Za desktop ikonicu tada koristi istu stalnu adresu, umesto lokalnog servera. Prelazak na novi hosting ne prenosi automatski već započetu lokalnu partiju.

## Dostupna integracija

Railway ima integraciju za kreiranje i održavanje servisa, izgradnju iz Dockerfile-a, javnu adresu i trajne diskove. Pre objavljivanja potrebno je povezati korisnikov nalog, pripremiti SQL Server bazu i pregledati procenu troška za aplikaciju, bazu i diskove. Plan i potrošnja nisu isto; osnovna pretplata nije gornja granica računa. Nalog i objavljivanje nisu kreirani ovim paketom.

Izvori: [Railway servisi](https://docs.railway.com/services), [trajni diskovi](https://docs.railway.com/volumes), [cene](https://docs.railway.com/pricing), [SQL Server kontejneri](https://learn.microsoft.com/en-us/sql/linux/sql-server-linux-docker-container-deployment?view=sql-server-ver17), [SQL Server Linux zahtevi](https://learn.microsoft.com/en-us/sql/linux/install-upgrade/setup?view=sql-server-ver16).
