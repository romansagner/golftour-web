-- 55: článek „Ochrana osobních údajů“ (odkaz v zápatí webu pod ikonami sociálních sítí)
-- Bezpečné spustit opakovaně: když článek s tímto nadpisem už existuje, nic se nevloží ani nezmění.
-- Odkaz v zápatí se podle nadpisu objeví sám po dalším sestavení webu; nadpis proto neměnit.
SET NAMES utf8mb4;

INSERT INTO ccgt_CLANEK (CLANEK_FLAG, CLANEK_DATUM, CLANEK_NADPIS, CLANEK_BODY, CLANEK_META_DESC)
SELECT 'Y', '2026-12-30 12:00:00', 'Ochrana osobních údajů', '<p>Na této stránce najdete, jaké osobní údaje zpracováváme, když se přihlásíte na turnaj, zahrajete si s námi nebo navštívíte web GolfTour.cz, a jaká máte práva.</p>

<h2>Kdo údaje zpracovává</h2>
<p>Správcem osobních údajů je společnost <strong>Epicon s.r.o.</strong>, Fügnerovo náměstí 1808/3, 120 00 Praha 2, IČO 05154758, DIČ CZ05154758, pořadatel golfových tour a turnajů GolfTour.cz.</p>
<p>S čímkoli kolem osobních údajů se obraťte na e-mail <a href="mailto:sagner@golftour.cz">sagner@golftour.cz</a> nebo telefon <a href="tel:+420733630874">733 630 874</a>.</p>

<h2>Jaké údaje zpracováváme a proč</h2>

<h3>Registrace do turnaje</h3>
<ul>
  <li><strong>Údaje:</strong> jméno, příjmení, HCP a registrační číslo ČGF přihlášených hráčů, kontaktní e-mail, případně telefon a poznámka.</li>
  <li><strong>Proč:</strong> abychom vás do turnaje zařadili, sestavili startovní listinu a poslali vám potřebné informace.</li>
  <li><strong>Právní důvod:</strong> uzavření a plnění smlouvy o účasti na turnaji, u spoluhráčů náš oprávněný zájem turnaj zorganizovat.</li>
</ul>
<p>Přihlašujete-li i další hráče, dejte jim o tom prosím vědět a odkažte je na tuto stránku.</p>

<h3>Výsledky, žebříčky a stránky hráčů</h3>
<ul>
  <li><strong>Údaje:</strong> jméno a příjmení, domovský klub, členské číslo, HCP, výsledky a skóre karty z našich turnajů, umístění v soutěžích a u některých hráčů fotografie.</li>
  <li><strong>Proč:</strong> výsledky, statistiky a historie tour od roku 2008 patří ke sportovní soutěži a na webu je zveřejňujeme.</li>
  <li><strong>Odkud je máme:</strong> z turnajů, které pořádáme, a z výsledků zveřejněných na serveru České golfové federace (cgf.cz).</li>
  <li><strong>Právní důvod:</strong> náš oprávněný zájem informovat o průběhu a výsledcích turnajů a vést jejich historii.</li>
</ul>
<p>Nechcete mít na webu svou stránku hráče nebo fotografii? Napište nám a vaši žádost posoudíme.</p>

<h3>Fotografie a videa z turnajů</h3>
<ul>
  <li><strong>Proč:</strong> na turnajích fotíme a natáčíme. Snímky používáme ve fotogaleriích, v článcích, na sociálních sítích a při propagaci našich turnajů.</li>
  <li><strong>Právní důvod:</strong> náš oprávněný zájem informovat o turnajích a propagovat je. Kde je potřeba váš souhlas, vyžádáme si ho.</li>
</ul>
<p>Nechcete být foceni? Řekněte to na místě fotografovi nebo pořadateli. Pokud vám vadí už zveřejněný snímek, pošlete nám odkaz na něj a my ho odstraníme.</p>

<h3>Dotazy a partnerství</h3>
<ul>
  <li><strong>Údaje:</strong> jméno, e-mail, telefon a text zprávy, u firem také název, IČO, adresa, web a pozice kontaktní osoby.</li>
  <li><strong>Proč:</strong> abychom vám odpověděli, připravili nabídku a domluvili spolupráci.</li>
  <li><strong>Právní důvod:</strong> jednání o smlouvě a její plnění, u ostatních dotazů náš oprávněný zájem na ně odpovědět.</li>
</ul>

<h3>Platby a účetnictví</h3>
<ul>
  <li><strong>Údaje:</strong> fakturační údaje a údaje o platbách.</li>
  <li><strong>Právní důvod:</strong> plnění smlouvy a povinnosti, které nám ukládají účetní a daňové zákony.</li>
</ul>

<h2>Jak dlouho údaje uchováváme</h2>
<ul>
  <li><strong>Registrace do turnajů, dotazy a poptávky:</strong> nejdéle 3 roky od turnaje nebo od poslední komunikace.</li>
  <li><strong>Faktury a účetní doklady:</strong> po dobu, kterou stanoví zákon, nejdéle 10 let.</li>
  <li><strong>Výsledky, statistiky a fotografie:</strong> po dobu, kdy vedeme historii Golf Tour, nebo do chvíle, kdy vyhovíme vaší námitce či žádosti o výmaz.</li>
</ul>

<h2>Komu údaje předáváme</h2>
<p>Údaje neprodáváme. Dostanou se jen k těm, kdo je potřebují k pořádání turnaje nebo k provozu webu:</p>
<ul>
  <li>golfovému hřišti, na kterém se turnaj hraje, a České golfové federaci (startovní listina a výsledky),</li>
  <li>lidem, kteří s námi turnaje připravují, včetně fotografů,</li>
  <li>poskytovatelům hostingu, databáze a e-mailu (web běží u společnosti Cloudflare, databáze u společnosti Web4U),</li>
  <li>službě Web3Forms, která nám doručuje zprávy z formulářů na webu,</li>
  <li>účetním a daňovým poradcům a úřadům, pokud to vyžaduje zákon.</li>
</ul>
<p>Někteří poskytovatelé působí i mimo Evropskou unii: Cloudflare a Google v USA, provozovatel služby Web3Forms v Indii. Nechcete-li údaje posílat přes formulář, přihlaste se nebo nám napište e-mailem.</p>

<h2>Cookies a služby třetích stran</h2>
<p>Web GolfTour.cz nepoužívá reklamní ani analytické cookies a vaše chování na webu nesledujeme. Některé části stránek ale váš prohlížeč načítá přímo od jiných služeb, které se tak dozvědí vaši IP adresu a mohou používat vlastní cookies:</p>
<ul>
  <li><strong>Google Maps a Google Fonts:</strong> mapy hřišť a písmo webu,</li>
  <li><strong>YouTube:</strong> videa vložená v článcích,</li>
  <li><strong>OpenStreetMap:</strong> náhradní mapa, když mapy Google nejsou dostupné,</li>
  <li><strong>Open-Meteo:</strong> předpověď počasí na hřištích.</li>
</ul>
<p>Cloudflare při provozu webu zpracovává technické údaje o přístupech, například IP adresu, aby web fungoval a byl chráněný před útoky. Odkazy na Facebook, Instagram, LinkedIn a WhatsApp vedou na stránky těchto služeb, kde platí jejich vlastní pravidla.</p>

<h2>Vaše práva</h2>
<p>Můžete nás kdykoli požádat o:</p>
<ul>
  <li>přístup ke svým údajům a jejich kopii,</li>
  <li>opravu nepřesných údajů,</li>
  <li>výmaz údajů, které už nepotřebujeme nebo nemáme důvod zpracovávat,</li>
  <li>omezení zpracování,</li>
  <li>přenesení údajů, které jste nám poskytli, k jinému správci.</li>
</ul>
<p><strong>Proti zpracování z důvodu oprávněného zájmu můžete kdykoli vznést námitku.</strong> Týká se to hlavně zveřejněných výsledků, stránek hráčů a fotografií. Pokud jste nám dali souhlas, můžete ho kdykoli odvolat.</p>
<p>Stačí napsat na <a href="mailto:sagner@golftour.cz">sagner@golftour.cz</a>. Odpovíme bez zbytečného odkladu, nejpozději do jednoho měsíce. Abychom údaje nevydali někomu cizímu, můžeme vás požádat o ověření totožnosti.</p>
<p>Se stížností se můžete obrátit také na <a href="https://uoou.gov.cz/" target="_blank" rel="noopener">Úřad pro ochranu osobních údajů</a>, Pplk. Sochora 27, 170 00 Praha 7.</p>

<h2>Změny</h2>
<p>Když se způsob zpracování změní, upravíme i tuto stránku. Poslední aktualizace: 30. 12. 2026.</p>',
  'Jaké osobní údaje GolfTour.cz zpracovává při registraci, na turnajích a na webu, jak dlouho je uchovává a jaká máte práva.'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM ccgt_CLANEK WHERE CLANEK_NADPIS = 'Ochrana osobních údajů');
