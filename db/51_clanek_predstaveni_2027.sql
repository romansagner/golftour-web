-- 51: článek č. 16 Představení Golf Tour 2027 – nový text a fotky podle Wordu (29. 12. 2026)
-- Mění jen CLANEK_BODY u jednoho článku; datum, kategorie, tagy ani úvodní obrázky se nemění. Lze spustit opakovaně.
-- Spustit až po sloučení pull requestu s fotkami, potom znovu sestavit web.
SET NAMES utf8mb4;

UPDATE ccgt_CLANEK SET CLANEK_BODY = '<img src="/img/article/2027/2027.01.01_brozura/roman-sagner.jpg" alt="Roman Ságner" width="380" height="450" style="float:left;width:150px;margin:6px 24px 12px 0">
<h2>Vážení golfisté</h2>
<p>Golf Tour 2026 máme úspěšně za sebou. Známe vítěze všech golfových tour a celkovým vítězem <strong>Golf Tour 2026</strong> se stal <strong>Václav Kuna</strong>. Za celý rok jsme odehráli cca 60 turnajů a cca 2500 kol.</p>
<p>Nabídka na rok 2027 je opět bohatá a větší než v roce 2026. Nabídneme vám kromě turnajů v pracovních dnech opět i víkendové turnaje spojené s rumy, jak turnaje v Čechách, tak i v zahraničí, turnaje jednodenní i vícedenní. Nabídka je bohatá, výběr je na vás. <strong>V roce 2027 pořádáme opět 75 golfových turnajů</strong> a nově zařazujeme na závěr sezóny šestiturnajovou sérii <strong>Oktobergolfest 2027</strong>.</p>

<h2>Vybírat si můžete z 8 golfových tour</h2>
<p>Zvolte si konkrétní golfovou tour nebo vyberte jednotlivé turnaje napříč tour a vytvořte si svůj golfový program na rok 2027.</p>
<ul>
  <li><strong>MAXX Golf Tour 2027:</strong> Již 7. ročník oblíbené luxusní série golfových turnajů nabídne <strong>6 turnajů</strong> na top resortech v ČR.</li>
  <li><strong>MASTERS Golf Tour 2027:</strong> 19. ročník sportovně společenské golfové tour s <strong>10 turnaji</strong> na nejlepších resortech v ČR a dvoudenním pobytem v Beskydech uprostřed sezóny.</li>
  <li><strong>EPIC Golf Tour 2027:</strong> V roce 2027 se budeme moci opět potkat i na „úterní“ oranžové golfové tour v okolí Prahy. Tato golfová tour v rámci 9. ročníku nabídne základní část s <strong>21 turnaji</strong> pro hráče, kteří rádi a často hrají, a mají tak z čeho vybírat.</li>
  <li><strong>BARCELÓ Golf Tour 2027:</strong> Víkendová tour vám nabídne sobotní turnaje s příchutí karibských rumů Barceló.</li>
  <li><strong>SUMMER Golf Tour 2027:</strong> Na období prázdnin jsme pro vás opět přichystali tour, kterou si budete moci zahrát ve čtvrtečních termínech.</li>
  <li><strong>Golf Tour na cestách 2027:</strong> Nabídne <strong>několik vícedenních akcí</strong> v regionech ČR a blízkém příhraničí. Zavítáme na západ Čech nebo sever Moravy, do Rakouska na Haugschlag a Adamstal nebo na Slovensko na Penati, Sedín a Hrubou Boršu.</li>
  <li><strong>Oktobergolfest 2027:</strong> Na závěr sezóny v říjnu se budete moci bavit golfem na turnajích ve stylu Oktoberfestu.</li>
</ul>
<p>Jsme rádi, že vám můžeme nabídnout <strong>bohatý golfový program na celý rok</strong> s cca 75 turnaji a vícedenními akcemi v ČR a dále mnoho akcí v zahraničí před startem sezóny v ČR, po jejím konci i během roku. Každý golfista si z nabídky zcela určitě vybere. Dbáme na vysoký standard našich služeb a jsme rádi za vaši spokojenost a věrnost.</p>

<h2>Golf Tour Championship 2027 – dvoudenní finálový turnaj na Penati (20.–21. 9. 2027)</h2>
<p><img src="/img/article/full/2027/GT27_slider__RaceToPenati.jpg" alt="Race to Penati 2027, Penati Heritage &amp; Legend, 20.–21. 9. 2027" width="1440" height="567"></p>
<p><strong>Nejlepší hráči vybraných golfových tour postupují na dvoudenní finále GOLF TOUR CHAMPIONSHIP 2027 na Slovensko na Penati (20.–21. 9. 2027), kde sehrají dvoudenní golfový turnaj na netto rány o celkového vítěze Golf Tour 2027.</strong></p>

<h2>Vítěz Golf Tour 2027 do Beleku</h2>
<p><img src="/img/article/2027/2027.01.01_brozura/GT27_slider__Cullinan.jpg" alt="Vítěz Golf Tour 2027 vyhrává pobyt v Beleku, Cullinan Hotel &amp; Golf, listopad 2027" width="1440" height="567"></p>

<h2>Informační brožura</h2>
<p><a href="/img/article/2027/2027.01.01_brozura/GT27_Brozura.pdf" target="_blank" rel="noopener">Brožura ke stažení (PDF)</a></p>'
WHERE CLANEK_ID = 16 AND CLANEK_NADPIS LIKE 'Představení Golf Tour 2027%';

-- kontrola: má vrátit 1 řádek a DELKA okolo 3659
SELECT CLANEK_ID, CLANEK_NADPIS, CHAR_LENGTH(CLANEK_BODY) AS DELKA FROM ccgt_CLANEK WHERE CLANEK_ID = 16;
