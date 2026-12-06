# BoothBait: Air Hockey by JetBrains — specifikacija za agenta

Ovaj dokument je zadatak za AI agenta u JetBrains Air-u. Pročitaj ga ceo pre nego što počneš.
Referentna, već gotova i testirana verzija igre je `Air Hockey tablet.html` u korenu projekta.
**Ne izmišljaj igru ispočetka:** ponašanje, izgled i pravila preuzmi iz tog fajla, a ovde je opisano kako da se pretvori u pravi projekat.

---

## 1. Cilj

Igra za JetBrains štand na studentskom hakatonu (500 učesnika, 24 h).
Igrač na **tabletu** igra air hockey protiv **Junie** (JetBrains AI agent, namerno slab).
Pre svakog servisa igrač odgovara na tehničko pitanje ili pitanje o prečici. Promoter sve podešava i prati sa **laptopa**.

Rok: nedelja 10:00. Prioritet: **radi pouzdano > izgleda dobro > ima više funkcija.**

### Kako se ocenjuje (iz zadatka) i šta to znači za nas
| Kriterijum | % | Šta moramo da imamo |
|---|---|---|
| Tehnička realizacija | 25 | Čista arhitektura, radi na slabom Wi-Fi, preživi restart, **radi bez interneta** (bonus) |
| Igrivost | 25 | Jasno za 5 s, zabavno za gledanje, igrač hoće još jednu rundu |
| Upotreba Air-a | 15 | Agenti rade konkretan posao, tim pregleda. Bonus: više agenata paralelno |
| Upravljanje igrom | 15 | Start jednim klikom, lak reset, podešavanje događaja/težine/nagrada, osnovna statistika |
| Štand i JetBrains alati | 10 | Kratke runde, brza smena igrača, prirodno ubačeni JetBrains alati i prečice |
| Prezentacija | 10 | Demo koji radi uživo |

---

## 2. Arhitektura

```
[Tablet: Chrome] --Wi-Fi/hotspot--> [Laptop: Ktor server :8080] --> data/*.json
                                          ^
[Laptop: browser /admin] -----------------+
```

- **Backend:** Kotlin + Ktor (Netty), Gradle Kotlin DSL, JDK 21, kotlinx.serialization.
- **Frontend igre:** HTML + vanilla JS + Canvas (preuzeto iz referentnog fajla). Bez CDN-ova i bez spoljnih fontova, sve mora da radi **offline**.
- **Admin:** jedna statička stranica `/admin` (HTML/JS) koja priča sa API-jem.
- **Skladište:** JSON fajlovi u `data/` (atomski upis: piši u `.tmp` pa `rename`). Bez baze, da bude jednostavno.
- **Offline-first na tabletu:** igra mora da radi i ako server padne. Rezultate čuva u `localStorage` u redu za slanje i šalje ih serveru kad se veza vrati.

### Struktura projekta
```
boothbait/
  build.gradle.kts, settings.gradle.kts
  src/main/kotlin/
    Application.kt          // pokretanje, rute, static
    Models.kt               // @Serializable data klase
    Storage.kt              // čitanje/upis JSON-a, atomski
    Routes.kt               // /api/*
  src/main/resources/static/
    index.html              // igra (iz referentnog fajla)
    game.js                 // logika igre, izdvojena iz HTML-a
    rewards.js              // nagrade prema tačnim odgovorima u meču
    questions.json          // sva pitanja (vidi §5)
    admin.html, admin.js
  src/test/kotlin/ApiTest.kt  // testApplication testovi
  data/                     // nastaje u runtime-u, u .gitignore
  README.md                 // kako se pokreće (1 komanda)
```

---

## 3. API

Sve je JSON. Sve rute rade i kad `data/` ne postoji (kreira se).

| Metod | Ruta | Opis |
|---|---|---|
| GET | `/` | igra (index.html) |
| GET | `/admin` | admin stranica |
| GET | `/api/config` | trenutna podešavanja |
| PUT | `/api/config` | snimi podešavanja (validiraj opsege, vidi §6) |
| POST | `/api/config/reset` | vrati podrazumevano |
| GET | `/api/questions` | pitanja (iz `questions.json`, može se menjati bez rebuild-a ako postoji `data/questions.json`) |
| POST | `/api/match` | rezultat meča (vidi model) → upisuje u rang listu i statistiku dana; vraća mesto na listi |
| GET | `/api/leaderboard?day=YYYY-MM-DD` | top 20 za dan (podrazumevano danas) |
| DELETE | `/api/leaderboard` | obriši današnju listu (samo admin) |
| GET | `/api/stats` | statistika dana |
| GET | `/api/health` | `{"ok":true}` za proveru veze |

### Modeli
```kotlin
@Serializable data class MatchResult(
  val id: String,            // UUID generisan na tabletu (idempotentnost: isti id se ne upisuje dvaput)
  val nick: String,          // max 16 znakova, trim, bez HTML-a
  val mode: String,          // "classic" | "review"
  val goalsPlayer: Int, val goalsJunie: Int,
  val correct: Int, val wrong: Int, val tech: Int, val fast: Int,
  val symbols: Int, val saves: Int, val win: Boolean,
  val points: Int,           // server ponovo računa i koristi SVOJU vrednost (vidi §4.5)
  val ts: Long)
@Serializable data class DayStats(var matches:Int=0, var wins:Int=0, var goalsPlayer:Int=0, var goalsJunie:Int=0,
  var correct:Int=0, var wrong:Int=0, var tech:Int=0, var points:Int=0, var best:Int=0)
@Serializable data class LeaderboardEntry(val rank:Int, val nick:String, val points:Int, val mode:String, val ts:Long, val correct:Int)
```
Admin ruta za brisanje zaštiti jednostavnim PIN-om iz `data/config.json` (`adminPin`, podrazumevano `"1234"`), header `X-Admin-Pin`.

---

## 4. Pravila igre (moraju biti ista kao u referentnom fajlu)

### 4.1 Meč
- Ti (plavo, levo) protiv **Junie** (roze/narandžasta, desno). Tablet je horizontalan, igra se prstom (Pointer Events, multi-touch). Na laptopu i mišem.
- Meč traje **90 s** (podesivo). Pobeđuje ko da više golova. Ako je nerešeno, odlučuju JetBrainer poeni.
- Fizika: fiksni podkoraci (4 po frejmu), sudari krugova, pak ima maksimalnu brzinu.

### 4.2 Pitanje pre servisa (samo za igrača, Junie ne odgovara)
- Pre svakog servisa iskače pitanje sa **2 odgovora**, rok **5 s** (podesivo), redosled odgovora se meša.
- Igrač pre meča bira sve teme, tehničku oblast, Air ili JetBrains prečice. „Sve teme“ koristi fiksnu mešavinu: 55% tehnička, 35% prečice i 10% Air; admin ne bira kategoriju umesto igrača.
- Tačno: igrač servira (+100, i +25 ako je odgovorio za manje od 2 s). Netačno ili isteklo vreme: servira Junie (−20 za netačno).
- Posle odgovora 2 s se prikazuje objašnjenje.
- Pitanja se ne ponavljaju unutar poslednjih 20 (tehnička) i 14 (prečice).
- **Tehnička pitanja su naglašena:** narandžasta oznaka „Tech · Kategorija“ i kod u `monospace` okviru; tema ne daje poseban poen-bonus.

### 4.3 Simboli na terenu
Na svakih 12 s (podesivo) pak postaje simbol JetBrains proizvoda sa efektom (Air, Junie/Rider golman, IntelliJ IDEA, Kotlin, PyCharm, WebStorm, Bug, Steer). Tačna lista i efekti su u `SYM` u referentnom fajlu. **Ne koristi prave JetBrains logoe**, samo imena proizvoda, boje i apstraktne oblike.

### 4.4 Junie (protivnik)
- Mora jasno da se vidi da je to Junie (natpis, boje).
- Namerno slaba, 3 nivoa težine (brzina 340/470/640, kašnjenje reakcije 0.45/0.3/0.18 s, greška u nišanjenju). Podrazumevano: nivo 2. Prosečan igrač treba često da pobedi.
- Ne sme da se zaglavi u ćošku (odbijanje od ćoškova, guranje sporog paka).
- Govori u oblačićima (pozdrav, gol, primljen gol). Provociranje („ragebait“) je opcija, podrazumevano **isključeno** na tabletu. Bezobrazno može, lično ili uvredljivo nikako.

### 4.5 Poeni (JetBrainer poeni)
| Događaj | Poeni |
|---|---|
| Gol | 100 |
| Tačan odgovor | 100 |
| Brz odgovor < 2 s | 25 |
| Uhvaćen simbol | 20 |
| Odbrana | 10 |
| Pobeda | 150 |
| Netačan odgovor | −20 |

Minimum je 0. Server **ponovo računa** poene iz polja meča i ignoriše `points` sa klijenta.

### 4.6 Modovi
- **Klasik:** pravila iznad.
- **Code Review:** posle tvog gola odmah dobijaš pitanje. Tačno: gol se priznaje. Netačno: „Changes requested“, gol se poništava. Junijini golovi uvek važe.

### 4.7 Nagrade i rang lista
- Nagrade se određuju prema ukupnim JetBrainer poenima, ne prema broju tačnih odgovora: pragovi su skalirani sa 100 osnovnih poena po tačnom odgovoru — 100+ pin (1–2 tačna), 300+ nalepnice (3 tačna), 400+ hemijska (4 tačna), 500+ šolja (5 tačnih). Pragove promoter može menjati u adminu.
- Broj tačnih i netačnih odgovora prikazuje se odvojeno od ukupnih poena na završnom ekranu i rang-listi. Svaki sačuvani meč pamti nagradne pragove sa kojima je odigran, pa kasnije podešavanje važi samo za sledeće mečeve.
- Kraj meča: naslov (pobeda/poraz/nerešeno), poeni sa razbijanjem po stavkama, broj tačnih odgovora i nagrada, unos nadimka, mesto na dnevnoj listi.
- Rang lista je **dnevna**, sa servera. Ako server nije dostupan, koristi se lokalna kopija.
- Svaki sačuvani meč ima svoj red, pa se ponovljeni rezultati istog nadimka ne zamenjuju; rang lista prikazuje do 20 najboljih mečeva.

### 4.8 Ekran igrača
Igrač vidi **samo igru**: semafor (Ti : Junie, vreme), teren, pitanja, kraj meča. Kontrole za promotera su male ikonice gore desno (rang lista, stop, ceo ekran, zvuk, ⚙).

---

## 5. Pitanja

U `questions.json` se nalazi `TECH` (123 pitanja), `SC` (37 prečica) i `AIRQ` (5 pitanja):
```json
{
  "tech": [{"cat":"Java","q":"Šta ispisuje `1 + 2 + \"a\"`?","right":"\"3a\"","wrong":"\"12a\"","explain":"..."}],
  "shortcuts": [{"keys":"Shift Shift","action":"Search Everywhere","top15":true}],
  "air": [{"q":"...","right":"...","wrong":"...","explain":"..."}]
}
```
Pitanja o prečicama se generišu (napred: „Prečica za X?“ / nazad: „Šta radi Y?“), a pogrešan odgovor je druga prečica iz liste.
Prečice su za **IntelliJ IDEA podrazumevani keymap (Windows/Linux)**.
Validacija pri učitavanju: svako pitanje ima neprazne `right`/`wrong`, i one nisu iste.

---

## 6. Podešavanja (admin)

| Ključ | Podrazumevano | Opseg |
|---|---|---|
| dur (trajanje, s) | 90 | 30–300 |
| mode | classic | classic / review |
| qTime (s) | 5 | 3–10 |
| aiLevel | 2 | 1–3 |
| every (simbol, s) | 12 | 4–30 |
| speed (pak) | 1.0 | 0.6–1.6 |
| goal (širina gola) | 180 | 120–260 |
| taunt (ragebait) | false | bool |
| rewardPin | 100 | 0–10 000 |
| rewardStickers | 300 | iznad rewardPin |
| rewardPen | 400 | iznad rewardStickers |
| rewardMug | 500 | iznad rewardPen |
| symbols | svi uključeni | po simbolu |

Tablet povlači config sa servera pre meča (`GET /api/config`), tako da promenu sa laptopa vidi već u sledećoj partiji. Aktivni meč zadržava podešavanja i nagradne pragove sa početka.

### Admin stranica `/admin`
- Veliko dugme **„Nova runda / Reset“**.
- Statistika dana (kartice): mečevi, % pobeda nad Junie, golovi igrač:Junie, % tačnih, tehničkih tačno, prosek poena i rekord. Osvežava se na 3 s.
- Rang lista dana (top 20) sa brojem tačnih odgovora i nagradom, uz dugme „Obriši“ (traži PIN).
- Forma za podešavanja iz tabele iznad.
- Status: koliko tableta se javilo u poslednjem minutu (heartbeat `/api/health`).

---

## 7. Otpornost (bitno za ocenu)

1. **Bez interneta:** nijedan spoljni resurs. Font fallback: `"JetBrains Mono", ui-monospace, monospace`.
2. **Server pao:** igra radi dalje, rezultati idu u `localStorage` red `pending`, šalju se ponovo na 5 s dok ne uspe. Isti `id` server upisuje samo jednom.
3. **Restart laptopa ili servera:** sve ostaje u `data/`.
4. **Restart tableta:** config i lokalna lista ostaju u `localStorage` (sve u try/catch).
5. **Neispravan JSON fajl:** server ga preimenuje u `.bak` i kreće od praznog, ne pada.

---

## 8. Pokretanje

- `./gradlew run`, pa na laptopu `http://localhost:8080/admin`, a na tabletu `http://IP-LAPTOPA:8080`.
- Pri startu server u konzoli ispisuje sve svoje lokalne IP adrese i pun link za tablet.
- README sadrži: povezivanje tableta na hotspot laptopa, link, režim celog ekrana, reset za novi dan.

---

## 9. Testovi i provera

- `ApiTest.kt` (Ktor `testApplication`):
  - POST meč pa GET rang liste
  - isti `id` dvaput upisuje samo jedan red
  - server sam računa poene
  - PUT config sa vrednošću van opsega se odbija ili seče na opseg
  - pokvaren JSON fajl ne obara server
- Ručna provera:
  - ceo meč na tabletu
  - promena težine sa admina je vidljiva u sledećem meču
  - isključi server tokom meča, pa ga uključi: rezultat stiže
  - `./gradlew test` prolazi

---

## 10. Plan rada po Air sesijama (paralelno, svaka u svom worktree-u)

| Sesija | Zadatak | Izlaz |
|---|---|---|
| 1. Backend | Ktor projekat, Models, Storage, Routes, testovi (§2, §3, §7, §9) | `./gradlew test` zeleno |
| 2. Igra | Izdvoji JS iz HTML-a u `game.js`, učitaj pitanja iz `/api/questions`, šalji mečeve na `/api/match`, offline red (§4, §5, §7) | igra radi sa servera i bez njega |
| 3. Admin | `admin.html/js` (§6) | reset, statistika, lista, podešavanja |
| 4. Pitanja | Proverena tačnost, primenjene ispravke i dodato 20 tehničkih pitanja | `questions.json` sa 79 TECH pitanja |

Pravila za agente:
- Svaka sesija menja **samo svoje fajlove**.
- Ugovor između sesija je §3 (API i modeli). Ne menjaj ga bez dogovora.
- Pre kraja pokreni testove i napiši kratak opis šta je urađeno.
- Tim pregleda diff i bira commit (`git cherry-pick`).

## 11. Šta NE raditi
- Ne prepisuj fiziku i izgled igre od nule. Port iz referentnog fajla.
- Bez pravih logoa, bez spoljnih CDN-ova, bez login-a za igrača.
- Bez 1-na-1 moda i bez komandi tastaturom kao primarnog unosa (igra se na tabletu).
- Ne dodaji statistiku na ekran igrača, ona ide samo na admin.
