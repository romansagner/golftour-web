# GolfTour.cz

Nový web GolfTour.cz. Statický web v Astru, data se při sestavení načítají z MySQL (tabulky `ccgt_` v databázi `golftour`). Hosting: Cloudflare Workers.

## Databáze

- `db/01_ccgt_schema.sql` – tabulky `ccgt_HRISTE`, `ccgt_TOUR`, `ccgt_TURNAJ`
- `db/02_testovaci_data.sql` – testovací data (10 hřišť, 8 tour, turnaje 2025 a 2026)
- `db/03_analyza_sloupcu.sql` – analýza využití sloupců ve starých tabulkách `gm_` (jen čte)
- `db/archiv/` – první návrh převodu z `gm_` (zatím se nepoužívá)

Sloupce přidáváme postupně, až je web potřebuje.

## Vývoj

```
cp .env.example .env   # doplnit přístup k databázi
npm install
npm run dev            # náhled na http://localhost:4321
npm run build          # výsledný web ve složce dist/
```

`GT_TODAY=2026-06-01 npm run build` sestaví web, jako by byl daný den (pro test „nejbližších turnajů“).

## Stránky

| Adresa | Obsah |
| --- | --- |
| `/` | úvod: nejbližší turnaje, tour aktuálního ročníku |
| `/kalendar/` | všechny turnaje po měsících; záložka Kalendář (`/kalendar/#kalendar`) = maticový kalendář s filtry rok / měsíc / tour; nad filtry rychlá tlačítka hlavních sérií (`serie` v `src/data/homepage.json`) |
| `/tour/`, `/tour/2026/maxx/` | přehled tour a detail tour s kalendářem |
| `/turnaj/<id>-<nazev>/` | detail turnaje: popis, poplatek, catering, mapa, počasí |
| `/hrac/`, `/hrac/<golferId>-<jmeno>/` | přehled hráčů z výsledků (hledání, písmena) a osobní stránka hráče: filtr roku (`#rok=2025`), statistika včetně součtů stableford bodů a nachozených km ze skóre karet, 5 nejlepších výsledků, výkony na jamkách, odehrané turnaje se stránkováním, graf vývoje (HCP, rány, stableford, pary, birdie), skóre karty (`ccgt_SCORECARD`) |
| `/galerie/`, `/galerie/<id>-<nazev>/` | fotogalerie z turnajů (filtry rok a TOUR_GROUP) a detail s odkazem na turnaj a fotografem |
| `/clanky/`, `/clanky/<id>-<nadpis>/` | články s filtrem kategorií a tagy, po 12 na stránce (výběr i stránka jsou v adrese, např. `#tag=maxx&strana=2`) a detail článku |
| `/partner/` | partnerství pro firmy: hrací karta, Flexi Kredit, typy partnerství a registrace (texty `src/data/partner.json`, formulář přes Web3Forms, předmět `[PARTNERSTVÍ] firma`) |
| `/redakce/` | neveřejná redakce: články, slider, tour a turnaje (heslo) |
| `/rekordy/` | rekordy z turnajů: volba rekordu, filtry rok / hřiště / tour, tabulka po 10 řádcích |
| `/sin-slavy/` | síň slávy: vítězové tour, turnajů a vložených soutěží (Longest Drive, Nearest to Pin), filtry rok / tour / hřiště |
| `/odznaky/` | odznaky hráčů: za co se získávají a hranice úrovní (`ccgt_ODZNAK`); odznak na stránce hráče vede na `#{klic}` |
| `/hriste/`, `/hriste/<nazev>/` | přehled hřišť (FLAG = Y) a detail se statistikami (účast, výkony, průměr ran po jamkách, rekordy), mapou a počasím; Kácov má navíc mapu a plánky jamek s 3D přeletem |

Fotky hráčů (stránka hráče, vítězové turnajů, tour a soutěží) se berou z tabulky `ccgt_HRAC`: `HRAC_FOTO` je název souboru v `public/img/hrac/` (např. `5602-sagner-roman.jpg`), hráč se hledá podle `HRAC_GOLFER_ID`. Hráč s `default.jpg` nebo bez řádku v tabulce má u vítězů `default.jpg`, na stránce hráče se fotka vynechá. Vítěz se k hráči přiřazuje podle `TOUR_VITEZ_GOLFER_ID`, `TURNAJ_VITEZ_GOLFER_ID` a `SOUTEZ_VITEZ_GOLFER_ID`, bez vyplněného ID podle jména. Dokud tabulka neexistuje nebo je prázdná, hledá se soubor podle názvu `{GOLFER_ID}-{jmeno}.jpg`. Číslo turnaje v záhlaví (`#148`) je `ccgt_TURNAJ_TOUR.TURNAJ_TOUR_GLOBAL_SEQ` hlavní tour.

Slider na homepage: tabulka `ccgt_SLIDER` (`db/41_slider.sql`). Zobrazují se slidy s `SLIDER_FLAG` = Y vzestupně podle `SLIDER_SEQ`, prázdné nadpisy se vynechají. `SLIDER_FILE` je cesta od složky `public/img/` (např. `slider/2027/GT27_slider__Cullinan.jpg`), rozměr 1920 × 756. Místo obrázku může být video `.mp4` (H.264, 1920 × 756, bez zvuku, do 25 MB kvůli limitu Cloudflare, ideálně do 3 MB): přehraje se jednou při každém zobrazení slidu a zůstane na posledním snímku. Videa jsou v podsložce `video/` (např. `slider/2027/video/`), najdou se i tehdy, když podsložka v `SLIDER_FILE` chybí. Vedle videa patří statický snímek se stejným názvem a příponou `.jpg` (pro návštěvníky s omezeným pohybem, zakázaným přehráváním nebo pomalým připojením). S textem v `SLIDER_BUTTON` vede na `SLIDER_LINK` button, bez něj celý slide. Slide bez souboru se vynechá (varování při sestavení), bez jediného slidu má homepage původní záhlaví.

Turnaje v roletě registrace partnera: sloupec `TURNAJ_PARTNER_NABIDKA` (`db/72_turnaj_partner_nabidka.sql`, v redakci přepínač „Nabízet partnerům“), N = nenabízí se. Ukazují se jen neodehrané turnaje aktuální sezóny.

Partneři: tabulka `ccgt_PARTNER` (`db/45_partner.sql`), jen `PART_FLAG` = Y. Loga jsou v `public/img/partner/logo/` (název = `PART_LOGO_FILE`, 302 × 208 px), partner bez souboru loga má místo něj název. Klik otevře `PART_WEB` na nové kartě. Stránka tour ukazuje partnery, kteří ji mají v `PART_TOUR_IDS`, v sekcích podle `PART_TYP` (1 titulární, 2 hlavní, 3 oficiální, 4 partner tour, 5 produktový). Homepage: tři běžící pásy, typ 2 největší loga, typ 4 střední, typ 5 malá. Uvnitř typu se řadí podle `PART_KREDIT` sestupně, hodnota sama se na web nedostane.

Články: tabulka `ccgt_CLANEK` (`/clanky/`, 4 nejnovější na homepage), jen `CLANEK_FLAG` = Y, od nejnovějšího podle `CLANEK_DATUM`. Obrázky jsou v `public/img/article/intro/` a `public/img/article/full/`, stejně jako v počítači v `_aaa\article\`; v `CLANEK_INTRO_IMG` a `CLANEK_FULL_IMG` je cesta od těchto složek. Chybějící úvodní obrázek nahradí velký (varování při sestavení). Tagy se oddělují `#`, čárkou nebo středníkem. Obrázky v textu s adresou `images/…` se čtou ze starého webu, dokud soubor `images/aaa/articles/{cesta}` není zkopírovaný v `public/img/article/{cesta}`. Počet zhlédnutí je `CLANEK_HITS` z databáze, web ho sám nezvyšuje. Článek s nadpisem „Ochrana osobních údajů“ (`db/55_clanek_ochrana_udaju.sql`) má odkaz v zápatí pod ikonami sociálních sítí a v přehledu článků ani na homepage se neukazuje.

Infografiky: `TURNAJ_INFOGRAFIKA`, `HRISTE_INFOGRAFIKA` a `TOUR_INFOGRAFIKA` jsou názvy souborů (i s cestou). Na webu jsou ve WebP v `public/img/infografika/{turnaj|hriste|tour}/{rok}/` (šířka 1440 px) a náhledy v podsložce `nahled/` (720 px); hledá se podle názvu bez cesty a přípony. Zobrazují se v pravém sloupci detailu, klik otevře lightbox.

Fotogalerie hřiště: `ccgt_HRISTE.HRISTE_GALLERY` je název složky v `public/img/hriste/gallery/` (velké fotky WebP max. 1920 px, náhledy 640 px se stejným názvem v podsložce `nahled/`). První fotka podle čísla v názvu je v záhlaví stránky hřiště.

Fotogalerie turnajů: tabulka `ccgt_GALLERY` (jen `GAL_FLAG` = Y), rok se bere z `GAL_DATUM`, barvy a TOUR_GROUP přes `GAL_TOUR_ID`. `GAL_ADRESAR` je cesta v počítači (`_aaa\gallery\turnaje\…`), fotky jsou v Cloudflare R2 (bucket `golftour-foto`, klíč `turnaje/…`, WebP max. 1280 px, náhledy 480 px v podsložce `nahled/`) a web je čte na `/foto/turnaje/…` přes `src/worker.ts`. Seznam fotek je v `src/data/galerie.json`; nové fotky se nejdřív nahrají do R2, pak se doplní do seznamu. Úvodní fotka karty v přehledu je hlavní fotka hřiště; hřiště bez galerie má fotku vybranou v `uvodni` u složky v `galerie.json`, jinak první fotku galerie. Galerie bez fotek se vynechá (varování při sestavení). Fotograf: `ccgt_LOOKUP` s `LU_TYPE` = foto a `LU_NUM1` = `GAL_FOTO_ID`, `LU_TXT1` = jméno, `LU_TXT2`, `LU_TXT3` a `LU_TEXT1` = info a kontakt. Ukázka na stránce turnaje se řídí `TURNAJ_GALLERY_ID`.

Redakce má nahoře menu sekcí (`/redakce/#home`, `#clanky`, `#slider`, `#tour`, `#turnaje`, `#souteze`, `#rekordy`, `#odznaky`). Úvodní stránka (`home.ts`, `GET /redakce/api/prehled`) ukazuje počty toho, co je na webu vidět, za vybraný rok a celkem; předvolený je rok posledního odehraného turnaje. Společné části prohlížeče jsou v `src/redakce/spolecne.ts` (zprávy, přihlášení, promítnutí změn na web, přepínání sekcí), serveru v `src/redakce/zaklad.ts`. Nová sekce = položka v `SEKCE` a `<main>` v `src/pages/redakce/index.astro`, modul s `pridejSekci` zapojený ve `start.ts` a vlastní část API.

Uložení v žádné sekci web nesestavuje, jen zapíše do databáze a do R2 (`redakce/zmena`) čas poslední viditelné změny. Všechny změny najednou promítne tlačítko „Aktualizovat web“ v horní liště (`POST /redakce/api/web`, Deploy Hook); oranžová tečka znamená, že nějaké čekají, tedy že poslední změna je novější než čas čtení databáze v `/redakce/stav.json`. Sestavení ze všech ostatních důvodů (naplánovaný článek, nasazení kódu) promítne i čekající změny.

Sekce Slider (`src/redakce/slider.ts`, `sliderApi.ts`) spravuje `ccgt_SLIDER`: přidání, úprava, pořadí (přečísluje `SLIDER_SEQ` po desítkách) a vypnutí slidu. Od 2026-12-31 je zdrojem slideru redakce, ne list SLIDER v Excelu; skripty 41 a 53 se už nespouštějí, přepsaly by změny z redakce. Soubory se ukládají do R2 pod `slider/` a v `SLIDER_FILE` mají adresu `/foto/slider/…`; starší cesty od `public/img/` platí dál. Obrázek se zmenší na šířku 1920 px. Video musí být MP4 (H.264, do 25 MB), poslední snímek (`.jpg` se stejným názvem) vytvoří prohlížeč sám a video z R2 posílá po částech `videoZR2` v `src/video.ts`.

Sekce Tour a Turnaje (`src/redakce/tour.ts`, `turnaje.ts`, server `tourApi.ts`) spravují `ccgt_TOUR`, `ccgt_TURNAJ` a `ccgt_TURNAJ_TOUR`. Od jejich nasazení je zdrojem redakce, ne listy TOUR, TURNAJ a TURNAJ_TOUR v Excelu; skripty 10, 11, 12 a 29 se už nespouštějí. Formulář se staví z popisu polí (`formular.ts`), ukládají se jen změněné sloupce a obecné ukládání (`tabulka.ts`) se řídí skutečnými sloupci v databázi. Odrážky (`PROP_…`) a menu jsou v databázi HTML, v redakci řádky; převod je v `texty.ts` a text, který by převodem ztratil formátování, se upravuje jako HTML. Po změně data, stavu nebo zařazení turnaje se přečísluje celá série (`TURNAJ_TOUR_PORADI`, `TURNAJ_TOUR_GLOBAL_SEQ`): počítají se turnaje s `FLAG = Y` podle data, bez vazeb jen do soutěží. Soubory jsou v R2 pod `tour/` a `turnaj/`, v databázi s adresou `/foto/…`; starší názvy souborů z `public/` platí dál. Pořadí v přehledu tour (`TOUR_SEQ`) platí uvnitř roku, šipky prohodí čísla sousedních tour. Mazání řádků redakce nenabízí, jen vypnutí.

Sekce Soutěže a Rekordy (`src/redakce/souteze.ts`, `rekordy.ts`, server `soutezApi.ts`) spravují `ccgt_SOUTEZ` a `ccgt_REKORD`. Od jejich nasazení je zdrojem redakce, ne listy SOUTEZ a REKORD v Excelu; skripty 19 až 23, 27, 28, 39, 46, 48 a část 4 skriptu 63 se už nespouštějí. Vzorec bodů se před uložením zkontroluje (`src/lib/vzorec.ts`, stejný výpočet jako při sestavení webu) včetně toho, že jmenované sloupce v databázi jsou. U rekordu se vybírá druh výpočtu z nabídky a do `REK_FUNKCE` se zapíše text, který zná `druhRekordu` v `src/lib/rekordy.ts`. Nové obrázky soutěží jsou v R2 pod `soutez/` (`/foto/soutez/…`), starší cesty od `public/img/` platí dál. Pořadí šipkami (Tour, Rekordy) je společné v `poradi.ts`.

Sekce Odznaky (`src/redakce/odznaky.ts`, server `soutezApi.ts`) spravuje `ccgt_ODZNAK`: název, popis, hranice úrovní, pořadí a vypnutí. Nový odznak v ní založit nejde, protože výpočet podle `ODZ_ID` je v kódu.

Redakce článků je na `/redakce/` (není v menu, vyhledávače ji vynechávají). Stránka je statická (`src/pages/redakce/`, `src/redakce/editor.ts`, editor Tiptap), přihlášení a ukládání řeší Worker na `/redakce/api/` (`src/redakce/api.ts`). Ukládá do `ccgt_CLANEK` jen změněné sloupce, Fotky se zmenší v prohlížeči (max. 1600 px, WebP) a uloží do R2 pod `clanky/rok/`, na webu jsou na `/foto/clanky/…`. Obtékání fotky textem je atribut `align` (left, right, center) u `<img>`, mezery kolem určuje `global.css`; na mobilu je fotka nad textem. Tři a více fotek hned za sebou bez nastavené šířky a obtékání web ukáže jako fotogalerii: mřížka, popisek z popisu fotky (`alt`), po kliknutí prohlížeč přes celou obrazovku. Starý článek s formátováním, které editor neumí, zůstane beze změny, dokud ho člověk sám nezjednoduší; bez ztráty jde upravit přes tlačítko `<>` (HTML kód).

Mapy a videa se vkládají tlačítkem v liště (kód `<iframe>` nebo odkaz na YouTube) a v editoru zůstávají celé i s atributy. Článek s rámem bez adresy `https://` nebo s jiným rozvržením se dál ukazuje zamčený a upravuje se v HTML.

Tlačítko v článku je odkaz s třídami `btn btn-lime` (stejné jako „Zapojit se“ v menu), jiné třídy editor nezná a článek zamkne.

Řádek „Odkaz na“ v editoru nabízí stránky webu ze sestaveného souboru `/redakce/odkazy.json` (`src/lib/odkazy.ts`), nový obsah se v nabídce objeví po dalším sestavení. Odkazy v článcích na článek, turnaj, galerii a hráče se při sestavení podle čísla v adrese opraví, když se název v adrese změní.

Zaškrtávátka v redakci (sloupce Y/N ze skriptu `db/61_clanek_zobrazeni.sql`, bez nich se ukazuje vše): `CLANEK_SHOW_DATUM`, `_AUTOR`, `_FB`, `_ODKAZ`, `_KATEGORIE` a `_TAGS` určují, co je vidět na stránce článku. `CLANEK_FEATURED` = N článek vynechá z novinek na homepage a z přehledu `/clanky/` (i z jeho filtrů), stránka článku zůstává dostupná přes odkaz.

Filtr v přehledu článků je v adrese: `/clanky/#rok=2026&kategorie=…&tag=epic&tag=vitez`, více tagů vybere články, které mají všechny.

Stavy článku (`CLANEK_FLAG`): Y = na webu, N = koncept, K = koš (potřebuje skript 51_clanek_kos.sql). `CLANEK_DATUM` je DATETIME v českém čase; článek Y s datem v budoucnu čeká, sestavení ho vynechá. Worker se každých 5 minut podívá (`triggers` ve `wrangler.jsonc`, funkce `naplanovane`), jestli některému článku nenastal čas až po posledním sestavení, a spustí nové. Čas 0:00 znamená, že není zadaný, a na webu se neukazuje.

Redakce potřebuje tajné proměnné Workeru (Cloudflare: golftour-web → Settings → Variables and Secrets, typ Secret; proměnné buildu Worker nevidí): `EDITOR_HESLO` (aspoň 12 znaků), `DB_USER`, `DB_PASSWORD`, `DEPLOY_HOOK` (adresa ze Settings → Builds → Deploy Hooks, větev main). `DB_HOST`, `DB_PORT` a `DB_NAME` jsou nepovinné. Bez `EDITOR_HESLO` je redakce vypnutá. Místní zkouška: stejné proměnné do `.dev.vars` a `npx wrangler dev`.

Statistiky hřiště počítá `src/lib/statistikaHriste.ts` ze skóre karet a výsledků. Resort s více okruhy (Konopiště, Kácov) má průměry a rekordy pro každý okruh zvlášť, okruh určuje `SCORECARD_PREDEPSANE_KOLO`.

Rekordy: tabulka `ccgt_REKORD` (`db/48_rekord.sql`), jen `REK_FLAG` = Y podle `REK_SEQ`, první je předvolený. Co se počítá, se pozná z textu `REK_FUNKCE` (přehled podporovaných zápisů je v `src/lib/rekordyData.ts`), řazení je v `REK_ORDER`, další filtry v `REK_FILTR` (ROK; HŘIŠTĚ; TOUR_GROUP). Filtruje a řadí prohlížeč z `/rekordy/data.json`. Rány se počítají jen z dohraných kol na 18 jamek, netto podle výsledků ČGF, jinak rány − hrací HCP (`SCORECARD_HCP_RANY_CELKEM` je prázdný). Texas se nepočítá, škrtnuté jamky nejsou v průměrech a hole in one není v eaglech. Bez tabulky není stránka v menu.

Odznaky na stránce hráče: tabulka `ccgt_ODZNAK` (`db/70_odznak.sql`), jen `ODZ_FLAG` = Y podle `ODZ_SEQ`. Co se počítá, určuje `ODZ_ID`, proto se nesmí měnit. `ODZ_BRONZ` až `ODZ_DIAMANT` jsou hranice úrovní (prázdná = odznak úroveň nemá, u Skóre je to počet ran, pod který se hráč musí dostat). Počítá se celá kariéra (`src/lib/odznaky.ts`), kdo nedosáhne na nejnižší hranici, odznak nemá. Druhy výpočtu a výchozí hranice pro web bez tabulky jsou v `src/lib/odznakyDruhy.ts`, obrázky SVG kreslí při sestavení `src/lib/odznakySvg.ts`.

Statistiky turnajů na stránce tour (tabulka pod mapou) počítá `src/lib/statistikaTour.ts`: jen odehrané turnaje, hráči z výsledků bez nenastoupivších, výkony ze skóre karet (hole in one má vlastní sloupec HIO, do eagle se nepočítá), žolíci platní pro danou tour. Sloupec Žolíci se ukáže, jen když tour nějakého má.

Tlačítko „Zapojit se“ pro hráče (`src/components/Zapojit.astro`) je u každého turnaje, který ještě neproběhl. Nabízí ČGF server (jen s vyplněným `TURNAJ_CGF_LINK`) a mail; texty, e-mail a předmět mailu jsou v `src/data/zapojeni.json`. Po skončení turnaje zmizí samo. Box Cena na detailu turnaje ukazuje jen `TURNAJ_PRICE_KREDIT` („Poplatek za turnaj“). Stejnou částku ukazuje `src/components/CenaTurnaje.astro` na kartách turnajů, v kalendáři a na stránce tour u neodehraných turnajů. Pro hráče je to koncová cena včetně DPH; firmám se v registraci partnera počítá jako cena bez DPH. Seznam „V ceně“ na detailu turnaje a srovnávací tabulka hlavních tour v článku „Ceník Golf Tour {rok}“ (`src/components/SluzbyTour.astro`, web ji vkládá sám před nadpis Flexi Kredit, v redakci vidět není) berou služby podle hlavní tour ze `src/data/sluzby.json`; na novou sezónu se tam upraví rok a služby.

Počítadlo v zápatí (`src/pocitadlo.ts`, skript v `Base.astro`): kolik lidí je právě na webu a kolik návštěvníků přišlo dnes. Otevřená stránka se po minutě hlásí na `POST /pocitadlo/`, online je ten, kdo se ozval v posledních 2,5 minutách. Návštěvník je otisk IP adresy a prohlížeče s náhodnou solí, sůl i otisky se každý den mažou; cookies ani databáze webu se nepoužívají. Data drží Durable Object `Pocitadlo` v Cloudflare, založí se samo při nasazení, natrvalo zůstává jen počet návštěvníků za den. Roboti se nepočítají. Redakce se nepočítá.

Měření návštěvnosti: Cloudflare Web Analytics, bez cookies a bez cookie lišty. Token je v `src/data/mereni.json` (Cloudflare → Web Analytics → Manage site), prázdný = měření vypnuté. Token je pro doménu `golftour.cz` (platí i pro www), na adrese workers.dev se neměří. Až bude doména vedená v Cloudflare, musí být v Manage site zvoleno „Enable with JS Snippet installation“, jinak by Cloudflare vložil kód podruhé. `/redakce/` se neměří. Se zapnutím měření se spouští `db/68_ochrana_udaju_mereni.sql` (věta o měření v článku Ochrana osobních údajů).

Mapy jamek (`src/components/MapaJamek.astro`, hřiště, která mají soubory v `src/data/mapy/`): mapa všech jamek, plánky ve stylu birdie booku, statistika jamky z našich turnajů a 3D přelet. Nové hřiště = nové soubory, do kódu se nic nepřipisuje (`src/lib/mapyJamek.ts` načte všechny): v `{hřiště}.json` je `id` = `HRISTE_ID`, `devitky` říkají, v jakých okruzích se která devítka hraje (názvy okruhů stejné jako ve statistikách hřiště), a údaje o jamkách, v `{hřiště}.svg` je vrstva jamek přehledu. Obrázky a terén v `public/img/hriste/mapa/{hřiště}/`: `prehled.webp` a `prehled-foto.webp` (podklad mapy), `jamka-NN.svg` (plánek), `jamka-NN.webp` a `.bin` (letecký snímek a výšky po 2 m, Int16 = (výška − `zaklad`) × 100, výchozí `zaklad` je 300), `okoli.*` (široké okolí, budovy a voda) a `stromy.bin` (12 bajtů na strom: poloha, výška, poloměr koruny, barva). Vše je vygenerované, needituje se ručně. Přelet (`src/lib/prelet.ts`, knihovna three) se stahuje až po kliknutí. Na jamku vede adresa `#jamka-r7` (`znacka` devítky a číslo; bez `znacka` jen číslo). Zdroj musí zůstat uvedený: ČÚZK (CC BY 4.0) a OpenStreetMap (ODbL); `zdroj` v JSON přepíná uvedení na Slovensko (`sk`: GKÚ, NLC, Terrain Tiles) a Rakousko (`at`: basemap.at, BEV).

Počasí se načítá živě z Open-Meteo podle GPS hřiště (zdroj se mění v `src/lib/pocasi.ts`). Pruh s počasím na homepage ukazuje 5 různých hřišť nejbližších turnajů; mapa je Google Maps podle GPS.

Adresy starého webu (`/index.php/…`, `/images/…`, `/files/…`, `/administrator`) přesměrovává Worker (`src/stareAdresy.ts`): turnaje, tour, hřiště a články se stránkou na novém webu na ni, ostatní na stejnou cestu na `stary.golftour.cz`. Čísla ze starého webu jsou v `src/data/stareAdresy.json`. Mapa webu pro vyhledávače je `/sitemap-index.xml` (bez redakce).
