# BoothBait: Air Hockey by JetBrains

BoothBait je Ktor aplikacija za štand: laptop pokreće server i admin panel, a igra se otvara u browseru telefona ili tableta preko QR koda. Igra kešira svoje stranice i pitanja, a rezultate čuva lokalno i šalje kada server ponovo bude dostupan.

## Potrebno

- JDK 21 ili noviji.
- Internet pri prvom pokretanju, da Gradle Wrapper može preuzeti Gradle i biblioteke.
- Node.js samo za pokretanje JavaScript testova.

Gradle Wrapper je uključen, zato nije potrebno zasebno instalirati Gradle.

## Pokretanje

Iz korena projekta pokreni:

```sh
./gradlew run
```

Na Windows-u koristi `gradlew.bat run`. Server podrazumevano koristi port `8080`; za drugi port pokreni ga npr. ovako:

```sh
PORT=8081 ./gradlew run
```

Otvori `http://localhost:8080/admin` na laptopu. Poveži telefon ili tablet na istu Wi-Fi mrežu ili laptopov hotspot, pa skeniraj QR kod na admin stranici. Ako ima više mrežnih adresa, izaberi onu koja pripada istoj mreži kao telefon.

## Admin PIN i lokalni podaci

Ne izlaži server javnom internetu: namenjen je lokalnoj Wi-Fi mreži, a HTTP veza nije šifrovana. Promeni podrazumevani PIN pre korišćenja na događaju. Za potpuno novu instalaciju zadaj PIN pre prvog pokretanja:

```sh
BOOTHBAIT_ADMIN_PIN='postavi-svoj-pin' ./gradlew --no-daemon run
```

Promenljiva se koristi samo kada se prvi put kreira konfiguracija. Ako `data/config.json` već postoji, promeni tamo `adminPin`. Možeš i da kopiraš `data/config.example.json` u `data/config.json` i izmeniš primer pre pokretanja.

Rezultati, konfiguracija i opcioni `data/questions.json` čuvaju se lokalno u `data/`. Ti fajlovi su isključeni iz Gita; izuzetak je bezbedan `data/config.example.json`. Podešavanje druge lokacije podataka podržano je promenljivom `BOOTHBAIT_DATA`.

## Testovi

```sh
./gradlew test
node --test src/test/js/question-selection.test.js
node --test src/test/js/rewards.test.js
node --check src/main/resources/static/game.js
node --check src/main/resources/static/admin.js
node --check src/main/resources/static/rewards.js
node --check src/main/resources/static/sw.js
```

GitHub Actions automatski pokreće JVM testove, JavaScript testove i provere sintakse pri svakom push-u i pull request-u.

## Napomene

- Nagrade se određuju prema tačnim odgovorima u postojećim pitanjima tokom meča: 1–2 daju pin, 3 multitool ili oznaku za prtljag, 4 Kodee, a 5 ili više šolju. Rang-lista se sortira po poenima iz hokeja.
- Admin omogućava podešavanje igre, novu rundu, dnevnu rang-listu i QR kod. Brisanje dnevne liste ne briše istorijsku statistiku.
- Podrazumevani port je `8080`; `PORT` može promeniti port.
- Pre javne objave izaberi i dodaj odgovarajuću `LICENSE` datoteku ako želiš da drugi imaju jasnu dozvolu za korišćenje i menjanje koda.