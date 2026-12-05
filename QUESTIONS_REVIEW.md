# Pregled pitanja: TECH, SC i AIRQ

Izvor: početna banka u `Air Hockey tablet.html` (redovi 236–312). Tada je pregledano 59 tehničkih pitanja, 37 prečica i 5 Air pitanja.
Datum pregleda: 2026-12-05.

Status: preporučene ispravke i prvih 20 dodatnih tehničkih pitanja podigli su banku na 79 TECH pitanja. Kasnije je dodato još 35 pitanja u manje zastupljene oblasti, pa dodatnih 9 pitanja u Git, Algoritmi i Web; aktuelni `questions.json` sadrži 123 TECH pitanja, najmanje 10 u svakoj oblasti, 37 prečica i 5 Air pitanja.

Prečice su proverene za **IntelliJ IDEA podrazumevani keymap (Windows/Linux)**, kao u SPEC §5.
Podaci o Air-u i Junie Lite provereni su na zvaničnim stranicama:
- https://www.jetbrains.com/help/idea/mastering-keyboard-shortcuts.html
- https://www.jetbrains.com/air/ i https://www.jetbrains.com/air/ides/
- https://junie.jetbrains.com/

## Kratak rezultat

- **Netačan „tačan“ odgovor: nijedan.** U sva tri niza označeni tačan odgovor jeste tačan.
- **Netačni metapodaci kod prečica: 2** (oznaka „Top 15“, vidi S1).
- **TECH: 15 od 59 za doradu.** Sedam ima nepreciznu ili nepotpunu informaciju (T10, T21, T24, T46, T47, T50, T58). Osam ima samo jezički ili stilski problem (T4, T5, T13, T22, T44, T45, T52, T53).
- **AIRQ: 4 od 5 za doradu.** A3 i A5 su tačni samo uz ograde (lokalne sesije, besplatan model a ne agent). A1 i A2 imaju slabo objašnjenje.
- **Problemi sa generisanim pitanjima o prečicama: 1** (dvosmisleni parovi, vidi S2).

Redni broj (#) je pozicija u nizu, počevši od 1.

---

## 1. Greške i nepreciznosti

### SC (prečice)

| # | Prečica | Problem | Predlog |
|---|---|---|---|
| S1a | `Ctrl Ctrl` (Run Anything) | Označena kao Top 15 (`1`), a nije na zvaničnoj listi najkorisnijih prečica. | Promeniti na `0`. |
| S1b | `Ctrl+Shift+W` (Smanji selekciju) | Označena sa `0`, a na zvaničnoj listi je u istom redu kao `Ctrl+W` („Extend or shrink selection“). | Promeniti na `1`. |
| S1c | oznaka „Top 15“ | Zvanična stranica nema naslov „Top 15“. Tabela „most useful shortcuts to learn“ ima 14 redova, a neki redovi sadrže dve prečice (`F2`/`Shift+F2`, `Ctrl+W`/`Ctrl+Shift+W`, `Ctrl+/`/`Ctrl+Shift+/`). | Oznaku promeniti u „Top prečica“ ili „JetBrains preporuka“. Komentar u kodu (red 235) i ključ `top15` u SPEC §5 tada nisu sasvim tačni. |
| S2 | parovi sa sličnim opisom | Pogrešan odgovor se bira nasumično iz cele liste (red 391), pa u pitanju „Šta radi X?“ mogu da se pojave skoro isti opisi: „Traži svuda“ (`Shift Shift`) i „Traži u svim fajlovima“ (`Ctrl+Shift+F`), „Pronađi akciju“ i „Traži svuda“, „Idi na fajl“ i „Nedavni fajlovi“, „Pokreni program“ i „Run Anything“. Za 5 s je to pre lutrija nego znanje. | Preformulisati opise tako da se jasno razlikuju (npr. „Traži tekst u svim fajlovima“ za `Ctrl+Shift+F`, „Traži klase, fajlove, akcije…“ za `Shift Shift`). Druga mogućnost: ne birati te parove zajedno kao tačan i pogrešan odgovor. |

Sve ostale prečice (35 od 37) odgovaraju podrazumevanom Windows/Linux keymapu. Opis „Generiši konstruktor i gettere“ za `Alt+Insert` je uži od pravog značenja (meni Generate: konstruktor, getteri/setteri, equals/hashCode, toString…), ali nije netačan.

### TECH

| # | Kat. | Pitanje | Problem | Predlog |
|---|---|---|---|---|
| T4 | Java | `Integer a=127, b=127; a == b` | Pitanje nema glagol, za razliku od ostalih. | „`Integer a=127, b=127; a == b` je…“ |
| T5 | Java | `Integer a=128, b=128; a == b` | Isto kao T4. Odgovor `false` važi za podrazumevanu veličinu keša (može da se promeni sa `-XX:AutoBoxCacheMax`). Za kviz je to u redu. | „`Integer a=128, b=128; a == b` je…“ |
| T10 | Java | Java `record` | Objašnjenje kaže „gettere“, ali record ne pravi `getX()` metode, već pristupne metode `x()`. Takođe pravi i `toString`. „Nepromenljiva“ je plitka nepromenljivost (polja su `final`, ali objekti u njima mogu da se menjaju). | „record sam pravi konstruktor, pristupne metode (npr. `x()`), equals, hashCode i toString.“ |
| T13 | Java | Rekurzija bez izlaza | „bez izlaza“ je nejasno. | „Rekurzija bez izlaznog uslova baca…“ |
| T21 | Git | `git pull` = fetch + merge | Novije verzije Git-a, kad grane divergiraju i `pull.rebase` nije podešen, odbijaju pull i traže da se izabere merge ili rebase. Odgovor je konceptualno tačan. | Objašnjenje: „Podrazumevano fetch pa merge. Sa --rebase radi rebase, a novi Git traži da izabereš ako su se grane razišle.“ |
| T22 | Git | `git commit --amend` | „Dobro je samo dok…“ je nespretno. | „Bezbedno je samo dok commit nije pushovan, jer menja istoriju.“ |
| T24 | Algoritmi | `HashMap.get` O(1) | „kofa“ za bucket deluje čudno. O(1) je prosek, a najgori slučaj nije pomenut. | „Heš vodi direktno do pravog bucketa. Najgori slučaj je sporiji, ali je retko.“ |
| T44 | AI agenti | agent i četbot | „dok cilj nije gotov“ nije pravilna konstrukcija. | „Misao, akcija preko alata, opažanje, i tako dok cilj ne bude ispunjen.“ |
| T45 | AI agenti | tool call | „koji harness tek izvrši“ zvuči kao da je već izvršen. | Tačan odgovor: „zahtev koji harness tek treba da izvrši“. |
| T46 | AI agenti | Harness | „Codex“ je i ime modela, pa primer može da zbuni. | „Primeri: Codex CLI, Claude Code, Junie.“ |
| T47 | AI agenti | MCP | Objašnjenje opisuje samo MCP server iz IDE-a, kao da je to jedina upotreba MCP-a. Nije navedeno puno ime. | „Model Context Protocol. Preko njega agent dobija alate i podatke, npr. pretragu i refaktorisanje iz IDE-a.“ |
| T50 | Air | Junie Lite | Junie Lite nije posebna „verzija agenta“, nego **besplatan model** u Junie agentu (u Air-u se bira agent „Junie“, model „Lite“). Besplatan je uz JetBrains nalog, ali **za ograničeno vreme** (ponuda važi do 31. 12. 2026). Druga rečenica objašnjenja je nepotpuna („Jači modeli za teže probleme.“). | Tačan odgovor: „besplatan model u Junie agentu“. Objašnjenje: „Besplatan uz JetBrains nalog, bez kartice. Za teže zadatke biraš jači model.“ Pre događaja treba proveriti da ponuda još važi. |
| T52 | Air | IDE alati | „Pravi refaktoring“ može da se pročita kao „pravi (= stvara) refaktoring“. | „Pouzdan refaktoring i analiza koda, uz manje potrošenih tokena.“ |
| T53 | Java | `Optional.get()` | Pitanje se završava sa „baca…“, a pogrešan odgovor je „vraća null“, pa rečenica nema smisla. | Pitanje: „`Optional.get()` na praznom Optional-u…“, odgovori „baca NoSuchElementException“ / „vraća null“. |
| T58 | SQL | HAVING | Pogrešan odgovor „pre FROM“ je očigledno besmislen, pa pitanje ništa ne proverava. | Pogrešan odgovor: „pre GROUP BY“ (to radi WHERE). Objašnjenje: „WHERE filtrira redove pre grupisanja, HAVING grupe posle.“ |

Sva ostala tehnička pitanja (44 od 59) su tačna, sa ispravnim objašnjenjem i bez jezičkih grešaka. Anglicizmi („commitove“, „pushovan“, „debageru“) su namerno kolokvijalni i odgovaraju publici.

### AIRQ

| # | Pitanje | Problem | Predlog |
|---|---|---|---|
| A1 | Air radi sa agentima koje već koristiš? | Odgovor „Tačno“ je ispravan. Objašnjenje je nepotpuno: ne pominje koji su agenti podržani ni ACP. Forma „pitanje? Tačno/Netačno“ je nespretna (važi za A1–A3). | Pitanje: „Tačno ili netačno: Air radi sa agentima koje već koristiš.“ Objašnjenje: „Claude Agent, Codex, Gemini CLI, Copilot i Junie rade odmah, a ostali preko ACP-a.“ |
| A2 | Air pokreće više agenata paralelno? | Tačno. Objašnjenje govori samo o igri, a ne o Air-u. | „Svaka sesija radi u svom git worktree-u. Zato se i Air pak deli na tri.“ |
| A3 | Obavezna JetBrains AI pretplata? | „Netačno“ važi samo za **lokalne** sesije. Za cloud pokretanja JetBrains AI pretplata je trenutno obavezna. | Pitanje: „Za lokalne sesije u Air-u obavezno ti treba JetBrains AI pretplata?“ Objašnjenje: „Povežeš nalog koji već imaš (npr. Claude). Pretplata treba samo za cloud pokretanja.“ |
| A4 | Inteligencija IDE-a → manje tokena | Tačno. | — |
| A5 | Besplatan agent uz JetBrains nalog? | Isto kao T50: Junie Lite je besplatan **model**, ne agent, i besplatan je privremeno. | Pitanje: „Koji model je besplatan uz JetBrains nalog?“ Odgovori: „Junie Lite“ / „Copilot Pro“ (ili neki drugi model koji se plaća). |

---

## 2. Dvadeset novih tehničkih pitanja

Format je isti kao u `TECH`: `[kategorija, pitanje, tačan, pogrešan, objašnjenje]`. Kod je u backtickovima i prikazuje se u `monospace` okviru. Prečice su za IntelliJ IDEA podrazumevani keymap (Windows/Linux). Nijedno pitanje ne ponavlja postojeće, a tačan i pogrešan odgovor se uvek razlikuju (SPEC §5).

```js
['Java','`10 / 3` u Javi (oba su int) je…','3','3.333','Deljenje dva int-a odseca decimale. Za 3.333 bar jedan broj mora biti double.'],
['Java','`"abc".equals(null)` …','vraća false','baca NullPointerException','equals sa null argumentom vraća false. NPE dobiješ tek ako pozoveš metodu nad null.'],
['Java','Koliko bajtova ima `char` u Javi?','2','1','char je 16-bitna UTF-16 jedinica, ne jedan bajt kao u C-u.'],
['Java','`String` u Javi je…','nepromenljiv (immutable)','promenljiv (mutable)','Svaka „izmena“ pravi novi String. Za mnogo spajanja koristi StringBuilder.'],
['Java','`try-with-resources` sam…','zatvara resurse na kraju bloka','hvata sve izuzetke','Radi za sve što implementira AutoCloseable, čak i kad se baci izuzetak.'],
['Java','`static` metoda pripada…','klasi','svakom objektu posebno','Poziva se preko imena klase, bez pravljenja objekta.'],
['Kotlin','`String?` u Kotlinu znači…','vrednost može biti null','vrednost nikad nije null','Bez znaka pitanja kompajler ne dozvoljava null.'],
['Kotlin','`object Config { … }` pravi…','singleton','interfejs','Postoji tačno jedna instanca, napravljena pri prvom pristupu.'],
['Kotlin','`listOf(1, 2, 3)` vraća listu…','samo za čitanje','koja može da se menja','Za listu koja se menja koristi mutableListOf.'],
['Kotlin','`"Zdravo, $ime"` je…','string template','regularni izraz','Vrednost promenljive se ubacuje u tekst, a izraz ide u ${…}.'],
['Git','`git log --oneline` prikazuje…','svaki commit u jednom redu','samo poslednji commit','Kratki hash i naslov. Zgodno za brz pregled istorije.'],
['Git','`.gitignore` služi za…','fajlove koje Git ne treba da prati','fajlove koje Git briše','Ne utiče na fajlove koji su već praćeni. Njih skidaš sa git rm --cached.'],
['Git','`git reset --hard HEAD` …','odbacuje necommitovane izmene','pravi rezervnu kopiju izmena','Izmene u praćenim fajlovima nestaju. Pre toga je sigurnije git stash.'],
['Algoritmi','BFS (pretraga u širinu) koristi…','red (queue)','stek (stack)','Obilazi nivo po nivo. DFS koristi stek ili rekurziju.'],
['Algoritmi','Bubble sort u najgorem slučaju je…','O(n²)','O(n log n)','Poredi susedne elemente u više prolaza. Za velike nizove je spor.'],
['Web','HTTP status `201` znači…','resurs je kreiran','preusmeravanje','Najčešće odgovor na uspešan POST. Preusmeravanja su 3xx.'],
['Web','JSON dozvoljava komentare?','ne','da','Standardni JSON nema komentare. Zato se za config često koriste YAML ili JSON5.'],
['SQL','`COUNT(kolona)` ne broji…','NULL vrednosti','duplikate','COUNT(*) broji sve redove. Duplikate izbacuje COUNT(DISTINCT kolona).'],
['IntelliJ','`Ctrl+Shift+T` u IntelliJ-u…','skače između klase i njenog testa','zatvara sve tabove','Ako test ne postoji, IDE nudi da ga napravi.'],
['IntelliJ','`F8` u debageru radi…','Step Over','Step Into','F8 prelazi preko poziva, a F7 ulazi u metodu.']
```

Raspodela prvih 20 dodatnih pitanja: Java 6, Kotlin 4, Git 3, Algoritmi 2, Web 2, SQL 1, IntelliJ 2.
Posle tih pitanja `TECH` je imao 79 stavki; sa naknadnih 35 pitanja banka je imala 114 stavki, a sa dodatnih 9 sada ima 123; SPEC §5 je ažuriran.
