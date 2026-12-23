# BESA Lucky Draw — GitHub Pages + Supabase

Versioni i pavarur nga ChatGPT Sites i lojës së shpërblimeve për festën e fundvitit. Faqja ruan pamjen dhe funksionet e versionit 7. GitHub Pages publikon ndërfaqen; Supabase mban të dhënat në PostgreSQL, llogarinë e administratorit dhe skedarët në Storage.

## 1. Supabase
1. Hyr te https://supabase.com/dashboard dhe krijo një projekt të ri me emrin `besa-lucky-draw`, në planin Free. Ruaje fjalëkalimin e databazës në një vend të sigurt.
2. Hape projektin > **SQL Editor > New query**. Kopjo tërë përmbajtjen e skedarit `supabase/setup.sql`, vendose në editor dhe shtyp **Run**. Ky krijon tabelat, funksionin e lojës, kontrollin e qasjes dhe dy bucket-et e Storage. Ekzekutimi i përsëritur nuk e reseton lojën.
3. Te **Authentication > Users > Add user > Create new user** krijo llogarinë tënde me email dhe fjalëkalim të fortë, duke e konfirmuar emailin në Dashboard.
4. Kthehu te SQL Editor, hap query të ri dhe ekzekuto komandën e mëposhtme pasi të zëvendësosh emailin me atë të user-it të sapokrijuar:
   ```sql
   insert into public.besa_admins(user_id)
   select id from auth.users where email='EMAILI_YT'
   on conflict do nothing;
   ```
   Nuk ka nevojë të vendosësh fjalëkalimin në SQL. Vetëm llogaritë në këtë listë kanë të drejtën të modifikojnë lojën.
5. Nëse projekti është i dedikuar vetëm për lojën, çaktivizo regjistrimet e reja me email te Authentication settings. Pjesëmarrësit hyjnë në lojë pa email/fjalëkalim dhe nuk preken nga ky ndryshim.
6. Merr **Project URL** dhe **Publishable key** (ose legacy anon public key) te Connect / Project Settings > API Keys. Mos përdor `service_role`, secret key ose fjalëkalimin e databazës në GitHub apo frontend.

## 2. GitHub
1. Te https://github.com/new krijo një repository të ri **Public**, me emrin `besa-lucky-draw` (për GitHub Pages falas). Mos krijo skedarë të panevojshëm.
2. Shpaketo ZIP-in. Ngarko përmbajtjen e folderit në root të repository-t, jo vetë ZIP-in: `src/`, `public/`, `supabase/`, `tests/`, `.github/workflows/deploy.yml`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`, `.env.example`, `README.md`. Sigurohu që folderi i fshehur `.github` është përfshirë.
3. Hyr në repo > **Settings > Secrets and variables > Actions > Variables > New repository variable**. Krijo dy variabla:
   - `VITE_SUPABASE_URL`: Project URL nga Supabase.
   - `VITE_SUPABASE_ANON_KEY`: Publishable key ose anon public key.
   Këto janë vlera publike të lejuara për browser-in. Mos vendos çelësa privatë.
4. Hyr **Settings > Pages > Build and deployment > Source > GitHub Actions**.
5. Te Actions hap workflow **Publish BESA Lucky Draw** dhe shtyp **Run workflow** për branch `main`. Workflow bën testin, build dhe deploy automatik.
6. Kur të dalë rezultati i gjelbër, te **Settings > Pages** hap linkun e publikuar.
   - Video Wall: linku kryesor.
   - Administrator: shto `?admin=1` në fund.
   - Regjistrimi: shto `?join=1` në fund.
   QR-ja gjenerohet nga adresa reale e faqes. Përdor të njëjtin link zyrtar të GitHub Pages për të gjithë.

Alternativë me Git në PC: pas shpaketimit, në folderin e projektit ekzekuto:
```bash
git init
git add .
git commit -m "BESA Lucky Draw - Supabase"
git branch -M main
git remote add origin https://github.com/USERNAME/besa-lucky-draw.git
git push -u origin main
```

## 3. Përdorimi
- Në admin hyn me email dhe fjalëkalimin e llogarisë Supabase. Hap Video Wall në të njëjtin browser.
- Ngarko MP3 deri 20 MB dhe fotot e gjashtë dhuratave deri 5 MB secilën; vendos titujt.
- Pjesëmarrësit skanojnë QR dhe marrin numër unik. I njëjti browser e ruan numrin edhe pas rifreskimit.
- Nis SPIN-in, luaj këngën nga paneli admin. Në Video Wall konfirmo përgjigjen, bëj SPIN për dhuratën dhe hap raundin tjetër.
- RESET në admin rikthen dhuratat në 6/6 pa hequr tekstet/fotot ose muzikat. Mund të mbash ose të rivendosësh pjesëmarrësit.
- Fotot e dhuratave janë publike; MP3-të janë private dhe luhen përmes URL-ve të përkohshme vetëm për administratorin.
- Një person mund të regjistrohet sërish me browser tjetër ose duke fshirë të dhënat e faqes. Mbylli regjistrimet para shortit nëse dëshiron kontroll më të fortë.

## 4. Testimi lokal
Kopjo `.env.example` në `.env` dhe vendos vetëm URL dhe publishable/anon key. Me Node.js 22+:
```bash
npm ci
npm test
npm run dev
npm run build
```
Testi i databazës përdor PostgreSQL lokal në WebAssembly, me skema imituese Auth/Storage. Teston numra unikë, mos-përsëritjen e numrave dhe dhuratave, përgjigjet, RESET dhe refuzimin e përdoruesve pa autorizim. Para festës provo detyrimisht edhe në projektin real Supabase, me dy telefona dhe me një skedar MP3/foto provë. Kontrollo kuotat e planit Free; projektet joaktive mund të pauzohen.

**Migrimi:** ky projekt nis me databazë të re. Muzikat, dhuratat e konfiguruara dhe pjesëmarrësit e faqes së vjetër nuk transferohen automatikisht. Faqja ekzistuese nuk ndryshohet nga ky paketim.
