# Tabelmester – læs mig

Et spil til træning af tabellerne 1-10. Der er en profil med navn og en 4-cifret kode, så tider, stjerner og medaljer følger med på alle enheder.

## Filerne

| Fil | Hvad den gør |
|---|---|
| `index.html` | Selve spillet |
| `api/profil.js` | En lille server-funktion, der gemmer og henter profiler i databasen |
| `README.md` | Denne vejledning |

`Tabelspil.html` er den gamle version uden profiler. Den skal ikke med op på GitHub.

---

## Sådan kommer spillet online (ca. 15 min, kun første gang)

### 1. Læg filerne på GitHub
1. Log ind på github.com, og vælg **New repository**.
2. Navn: `tabelspil`. Repositoryet kan godt være *Private*. Vælg **Create repository**.
3. Klik på linket **uploading an existing file**.
4. Træk `index.html`, `README.md` og **hele mappen `api`** ind i browservinduet fra Stifinder.
5. Tjek, at `api/profil.js` står på listen, og vælg **Commit changes**.

### 2. Importér projektet i Vercel
1. Log ind på vercel.com med din GitHub-konto.
2. Vælg **Add New → Project**, og vælg `tabelspil` på listen. Giv Vercel adgang til repositoryet, hvis du bliver spurgt.
3. Lad **Framework Preset** stå på *Other*, og ret ikke noget andet.
4. Vælg **Deploy**. Efter cirka et minut får du et link, fx `tabelspil.vercel.app`.

### 3. Tilføj databasen (gratis)
1. Åbn projektet i Vercel, og gå til fanen **Storage**.
2. Vælg **Upstash** / *Upstash for Redis* (fra Marketplace).
   Vælg ikke en anden Redis-udbyder, for funktionen bruger Upstash' REST-adgang.
3. Vælg den gratis plan (**Free**) og en region i Europa, fx Frankfurt.
4. Kobl databasen til projektet `tabelspil` (alle miljøer). Vercel opretter selv de nødvendige nøgler (`KV_REST_API_URL` og `KV_REST_API_TOKEN`).

### 4. Deploy igen
Nøglerne virker først efter en ny deploy:
gå til **Deployments**, vælg **⋯** ved den øverste, og vælg **Redeploy**.

### 5. Test
- Åbn linket, og vælg **Ny profil**. Indtast navn og kode.
- Åbn linket på en anden enhed, vælg **Log ind** med samme navn og kode. Nu er dataene de samme.
- Tip til iPad: åbn linket i Safari, og vælg **Del → Føj til hjemmeskærm**.

---

## Opdatering senere
Når der kommer en ny version af `index.html` eller `api/profil.js`, uploader du filen til GitHub (*Add file → Upload files*). Den nye fil erstatter den gamle. Vercel lægger selv den nye version online efter cirka et minut.

## Godt at vide
- **Data, der allerede er på en enhed,** følger med, første gang man opretter en profil eller logger ind på den enhed.
- **Uden net** spiller man videre som normalt. Dataene synkroniseres, når der er net igen. Det kan ses på skyen ☁️ på forsiden (⚠️ betyder, at enheden er offline).
- **Forkert kode 8 gange** spærrer profilen i 15 minutter.
- **Glemt kode:** en voksen kan slette profilen i Upstash: gå til Vercel → Storage → databasen → *Open in Upstash* → *Data Browser*, og slet nøglen `profil:<navn med små bogstaver>`. Derefter kan profilen oprettes igen, men de gamle data er væk.
- **Privatliv:** der gemmes kun navnet (eller et kælenavn) og spilresultaterne. Koden gemmes ikke i klartekst.
- **Gratis grænse:** Upstash' gratis plan har 500.000 kald om måneden og 256 MB plads. En profil fylder omkring 10 KB, så der er rigeligt.

## Fejlfinding
| Besked i spillet | Løsning |
|---|---|
| "Databasen er ikke sat op endnu" | Udfør trin 3 og 4 |
| "Kan ikke forbinde lige nu" | Tjek, at `api/profil.js` ligger på GitHub i mappen `api`. Se også Vercel → Deployment → *Functions* |
| ❗ i stedet for ☁️ | Profilen er slettet eller nulstillet. Log ud under Indstillinger, og log ind igen |
