-- 05: testovací data pro rok 2027 (4 tour, 4–6 turnajů každá)
-- Bezpečné spustit opakovaně: nic nemaže, tour i turnaje vloží jen pokud ještě neexistují (podle názvu).
-- Turnaje se k tour připojí podle názvu tour, takže nezáleží na tom, jaká ID databáze přidělí.

INSERT INTO ccgt_TOUR (FLAG,NAZEV,ROK,POPIS,SEQ,BG_COLOR,COLOR,`GROUP`)
  SELECT 'Y','MAXX Golf Tour 2027',2027,'Prémiová série turnajů na top golfových resortech v České republice.',1,'#0E2A1F','#C6F432','MAXX' FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM ccgt_TOUR WHERE NAZEV='MAXX Golf Tour 2027');
INSERT INTO ccgt_TURNAJ (FLAG,NAZEV,TOUR_ID,HRISTE_ID,DATUM_OD,DATUM_DO,CAS,INTRO_POPIS,POPIS,PRICE_FULL,PRICE_START,PRICE_KREDIT,OBED_TXT)
  SELECT 'Y','MAXX Golf Tour 2027 (Konopiště / 22.4.2027)',t.TOUR_ID,2,'2027-04-22',NULL,'08:30:00','Turnaj MAXX Golf Tour 2027 na hřišti Golf Konopiště otevírá sezónu série.','Hraje se na kanónový start. Na hřišti čekají soutěže o nejdelší drive a nejbližší ránu k jamce.',5900,3900,5900,'Snídaně v klubovně, občerstvení na hřišti a tříchodový oběd.'
  FROM ccgt_TOUR t WHERE t.NAZEV='MAXX Golf Tour 2027'
  AND NOT EXISTS (SELECT 1 FROM ccgt_TURNAJ z WHERE z.NAZEV='MAXX Golf Tour 2027 (Konopiště / 22.4.2027)');
INSERT INTO ccgt_TURNAJ (FLAG,NAZEV,TOUR_ID,HRISTE_ID,DATUM_OD,DATUM_DO,CAS,INTRO_POPIS,POPIS,PRICE_FULL,PRICE_START,PRICE_KREDIT,OBED_TXT)
  SELECT 'Y','MAXX Golf Tour 2027 (Liberec / 24.5.2027)',t.TOUR_ID,8,'2027-05-24',NULL,'10:00:00','Další zastávka série MAXX Golf Tour 2027 míří na hřiště Golf Ypsilon Liberec.','Turnaj je otevřený všem hráčům s platným HCP. Po hře následuje oběd, vyhlášení výsledků a předání cen vítězům kategorií.',5900,3900,5900,'Snídaně v klubovně, občerstvení na hřišti a tříchodový oběd.'
  FROM ccgt_TOUR t WHERE t.NAZEV='MAXX Golf Tour 2027'
  AND NOT EXISTS (SELECT 1 FROM ccgt_TURNAJ z WHERE z.NAZEV='MAXX Golf Tour 2027 (Liberec / 24.5.2027)');
INSERT INTO ccgt_TURNAJ (FLAG,NAZEV,TOUR_ID,HRISTE_ID,DATUM_OD,DATUM_DO,CAS,INTRO_POPIS,POPIS,PRICE_FULL,PRICE_START,PRICE_KREDIT,OBED_TXT)
  SELECT 'Y','MAXX Golf Tour 2027 (Greensgate / 12.7.2027)',t.TOUR_ID,10,'2027-07-12',NULL,'08:30:00','Další zastávka série MAXX Golf Tour 2027 míří na hřiště Greensgate Golf Club.','Hraje se na kanónový start. Na hřišti čekají soutěže o nejdelší drive a nejbližší ránu k jamce.',5900,3900,5900,'Snídaně v klubovně, občerstvení na hřišti a tříchodový oběd.'
  FROM ccgt_TOUR t WHERE t.NAZEV='MAXX Golf Tour 2027'
  AND NOT EXISTS (SELECT 1 FROM ccgt_TURNAJ z WHERE z.NAZEV='MAXX Golf Tour 2027 (Greensgate / 12.7.2027)');
INSERT INTO ccgt_TURNAJ (FLAG,NAZEV,TOUR_ID,HRISTE_ID,DATUM_OD,DATUM_DO,CAS,INTRO_POPIS,POPIS,PRICE_FULL,PRICE_START,PRICE_KREDIT,OBED_TXT)
  SELECT 'Y','MAXX Golf Tour 2027 (Kácov / 16.8.2027)',t.TOUR_ID,1,'2027-08-16',NULL,'10:00:00','Další zastávka série MAXX Golf Tour 2027 míří na hřiště Panorama Kácov.','Formát individuální stableford s rozdělením do kategorií podle HCP. Body se započítávají do celoročního žebříčku tour.',5900,3900,5900,'Lehké občerstvení před startem a obědové menu podle výběru šéfkuchaře.'
  FROM ccgt_TOUR t WHERE t.NAZEV='MAXX Golf Tour 2027'
  AND NOT EXISTS (SELECT 1 FROM ccgt_TURNAJ z WHERE z.NAZEV='MAXX Golf Tour 2027 (Kácov / 16.8.2027)');
INSERT INTO ccgt_TURNAJ (FLAG,NAZEV,TOUR_ID,HRISTE_ID,DATUM_OD,DATUM_DO,CAS,INTRO_POPIS,POPIS,PRICE_FULL,PRICE_START,PRICE_KREDIT,OBED_TXT)
  SELECT 'Y','MAXX Golf Tour 2027 (Poděbrady / 27.9.2027)',t.TOUR_ID,6,'2027-09-27',NULL,'09:00:00','Další zastávka série MAXX Golf Tour 2027 míří na hřiště Golf Poděbrady.','Hraje se na kanónový start. Na hřišti čekají soutěže o nejdelší drive a nejbližší ránu k jamce.',5900,3900,5900,'Lehké občerstvení před startem a obědové menu podle výběru šéfkuchaře.'
  FROM ccgt_TOUR t WHERE t.NAZEV='MAXX Golf Tour 2027'
  AND NOT EXISTS (SELECT 1 FROM ccgt_TURNAJ z WHERE z.NAZEV='MAXX Golf Tour 2027 (Poděbrady / 27.9.2027)');
INSERT INTO ccgt_TURNAJ (FLAG,NAZEV,TOUR_ID,HRISTE_ID,DATUM_OD,DATUM_DO,CAS,INTRO_POPIS,POPIS,PRICE_FULL,PRICE_START,PRICE_KREDIT,OBED_TXT)
  SELECT 'Y','MAXX Golf Tour 2027 (Albatross / 15.10.2027)',t.TOUR_ID,3,'2027-10-15',NULL,'09:00:00','Další zastávka série MAXX Golf Tour 2027 míří na hřiště Golf Albatross.','Turnaj pro hráče všech úrovní. Startovné zahrnuje green fee, občerstvení na hřišti, oběd a ceny pro vítěze.',5900,3900,5900,'Lehké občerstvení před startem a obědové menu podle výběru šéfkuchaře.'
  FROM ccgt_TOUR t WHERE t.NAZEV='MAXX Golf Tour 2027'
  AND NOT EXISTS (SELECT 1 FROM ccgt_TURNAJ z WHERE z.NAZEV='MAXX Golf Tour 2027 (Albatross / 15.10.2027)');

INSERT INTO ccgt_TOUR (FLAG,NAZEV,ROK,POPIS,SEQ,BG_COLOR,COLOR,`GROUP`)
  SELECT 'Y','MASTERS Golf Tour 2027',2027,'Série turnajů pro hráče, kteří chtějí víc: hřiště, atmosféra i finále.',2,'#1F4E8C','#FFFFFF','MASTERS' FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM ccgt_TOUR WHERE NAZEV='MASTERS Golf Tour 2027');
INSERT INTO ccgt_TURNAJ (FLAG,NAZEV,TOUR_ID,HRISTE_ID,DATUM_OD,DATUM_DO,CAS,INTRO_POPIS,POPIS,PRICE_FULL,PRICE_START,PRICE_KREDIT,OBED_TXT)
  SELECT 'Y','MASTERS Golf Tour 2027 (Liberec / 11.4.2027)',t.TOUR_ID,8,'2027-04-11',NULL,'10:00:00','Turnaj MASTERS Golf Tour 2027 na hřišti Golf Ypsilon Liberec otevírá sezónu série.','Turnaj je otevřený všem hráčům s platným HCP. Po hře následuje oběd, vyhlášení výsledků a předání cen vítězům kategorií.',4900,2900,4900,'Snídaně v klubovně, občerstvení na hřišti a tříchodový oběd.'
  FROM ccgt_TOUR t WHERE t.NAZEV='MASTERS Golf Tour 2027'
  AND NOT EXISTS (SELECT 1 FROM ccgt_TURNAJ z WHERE z.NAZEV='MASTERS Golf Tour 2027 (Liberec / 11.4.2027)');
INSERT INTO ccgt_TURNAJ (FLAG,NAZEV,TOUR_ID,HRISTE_ID,DATUM_OD,DATUM_DO,CAS,INTRO_POPIS,POPIS,PRICE_FULL,PRICE_START,PRICE_KREDIT,OBED_TXT)
  SELECT 'Y','MASTERS Golf Tour 2027 (Poděbrady / 16.5.2027)',t.TOUR_ID,6,'2027-05-16',NULL,'09:00:00','Další zastávka série MASTERS Golf Tour 2027 míří na hřiště Golf Poděbrady.','Turnaj je otevřený všem hráčům s platným HCP. Po hře následuje oběd, vyhlášení výsledků a předání cen vítězům kategorií.',4900,2900,4900,'Lehké občerstvení před startem a obědové menu podle výběru šéfkuchaře.'
  FROM ccgt_TOUR t WHERE t.NAZEV='MASTERS Golf Tour 2027'
  AND NOT EXISTS (SELECT 1 FROM ccgt_TURNAJ z WHERE z.NAZEV='MASTERS Golf Tour 2027 (Poděbrady / 16.5.2027)');
INSERT INTO ccgt_TURNAJ (FLAG,NAZEV,TOUR_ID,HRISTE_ID,DATUM_OD,DATUM_DO,CAS,INTRO_POPIS,POPIS,PRICE_FULL,PRICE_START,PRICE_KREDIT,OBED_TXT)
  SELECT 'Y','MASTERS Golf Tour 2027 (Kunětická Hora / 11.6.2027)',t.TOUR_ID,9,'2027-06-11',NULL,'10:00:00','Další zastávka série MASTERS Golf Tour 2027 míří na hřiště Golf Kunětická Hora.','Turnaj je otevřený všem hráčům s platným HCP. Po hře následuje oběd, vyhlášení výsledků a předání cen vítězům kategorií.',4900,2900,4900,'Welcome drink, svačina na otočce a grilované menu po hře.'
  FROM ccgt_TOUR t WHERE t.NAZEV='MASTERS Golf Tour 2027'
  AND NOT EXISTS (SELECT 1 FROM ccgt_TURNAJ z WHERE z.NAZEV='MASTERS Golf Tour 2027 (Kunětická Hora / 11.6.2027)');
INSERT INTO ccgt_TURNAJ (FLAG,NAZEV,TOUR_ID,HRISTE_ID,DATUM_OD,DATUM_DO,CAS,INTRO_POPIS,POPIS,PRICE_FULL,PRICE_START,PRICE_KREDIT,OBED_TXT)
  SELECT 'Y','MASTERS Golf Tour 2027 (Pyšely / 23.9.2027)',t.TOUR_ID,5,'2027-09-23',NULL,'10:00:00','Další zastávka série MASTERS Golf Tour 2027 míří na hřiště Loreta Pyšely.','Turnaj pro hráče všech úrovní. Startovné zahrnuje green fee, občerstvení na hřišti, oběd a ceny pro vítěze.',4900,2900,4900,'Welcome drink, svačina na otočce a grilované menu po hře.'
  FROM ccgt_TOUR t WHERE t.NAZEV='MASTERS Golf Tour 2027'
  AND NOT EXISTS (SELECT 1 FROM ccgt_TURNAJ z WHERE z.NAZEV='MASTERS Golf Tour 2027 (Pyšely / 23.9.2027)');
INSERT INTO ccgt_TURNAJ (FLAG,NAZEV,TOUR_ID,HRISTE_ID,DATUM_OD,DATUM_DO,CAS,INTRO_POPIS,POPIS,PRICE_FULL,PRICE_START,PRICE_KREDIT,OBED_TXT)
  SELECT 'Y','MASTERS Golf Tour 2027 (Kácov / 18.10.2027)',t.TOUR_ID,1,'2027-10-18','2027-10-19','08:30:00','Dvoudenní finále MASTERS Golf Tour 2027 na hřišti Panorama Kácov.','Formát individuální stableford s rozdělením do kategorií podle HCP. Body se započítávají do celoročního žebříčku tour.',9800,5800,9800,'Welcome drink, svačina na otočce a grilované menu po hře.'
  FROM ccgt_TOUR t WHERE t.NAZEV='MASTERS Golf Tour 2027'
  AND NOT EXISTS (SELECT 1 FROM ccgt_TURNAJ z WHERE z.NAZEV='MASTERS Golf Tour 2027 (Kácov / 18.10.2027)');

INSERT INTO ccgt_TOUR (FLAG,NAZEV,ROK,POPIS,SEQ,BG_COLOR,COLOR,`GROUP`)
  SELECT 'Y','EPIC Golf Tour 2027',2027,'Jednodenní turnaje na hřištích v okolí Prahy po celou sezónu.',3,'#6B2E83','#FFFFFF','EPIC' FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM ccgt_TOUR WHERE NAZEV='EPIC Golf Tour 2027');
INSERT INTO ccgt_TURNAJ (FLAG,NAZEV,TOUR_ID,HRISTE_ID,DATUM_OD,DATUM_DO,CAS,INTRO_POPIS,POPIS,PRICE_FULL,PRICE_START,PRICE_KREDIT,OBED_TXT)
  SELECT 'Y','EPIC Golf Tour 2027 (Konopiště / 13.4.2027)',t.TOUR_ID,2,'2027-04-13',NULL,'09:00:00','Turnaj EPIC Golf Tour 2027 na hřišti Golf Konopiště otevírá sezónu série.','Turnaj je otevřený všem hráčům s platným HCP. Po hře následuje oběd, vyhlášení výsledků a předání cen vítězům kategorií.',3900,2500,3900,'Lehké občerstvení před startem a obědové menu podle výběru šéfkuchaře.'
  FROM ccgt_TOUR t WHERE t.NAZEV='EPIC Golf Tour 2027'
  AND NOT EXISTS (SELECT 1 FROM ccgt_TURNAJ z WHERE z.NAZEV='EPIC Golf Tour 2027 (Konopiště / 13.4.2027)');
INSERT INTO ccgt_TURNAJ (FLAG,NAZEV,TOUR_ID,HRISTE_ID,DATUM_OD,DATUM_DO,CAS,INTRO_POPIS,POPIS,PRICE_FULL,PRICE_START,PRICE_KREDIT,OBED_TXT)
  SELECT 'Y','EPIC Golf Tour 2027 (Pyšely / 3.5.2027)',t.TOUR_ID,5,'2027-05-03',NULL,'08:30:00','Další zastávka série EPIC Golf Tour 2027 míří na hřiště Loreta Pyšely.','Hraje se na kanónový start. Na hřišti čekají soutěže o nejdelší drive a nejbližší ránu k jamce.',3900,2500,3900,'Snídaně v klubovně, občerstvení na hřišti a tříchodový oběd.'
  FROM ccgt_TOUR t WHERE t.NAZEV='EPIC Golf Tour 2027'
  AND NOT EXISTS (SELECT 1 FROM ccgt_TURNAJ z WHERE z.NAZEV='EPIC Golf Tour 2027 (Pyšely / 3.5.2027)');
INSERT INTO ccgt_TURNAJ (FLAG,NAZEV,TOUR_ID,HRISTE_ID,DATUM_OD,DATUM_DO,CAS,INTRO_POPIS,POPIS,PRICE_FULL,PRICE_START,PRICE_KREDIT,OBED_TXT)
  SELECT 'Y','EPIC Golf Tour 2027 (Greensgate / 19.8.2027)',t.TOUR_ID,10,'2027-08-19',NULL,'09:00:00','Další zastávka série EPIC Golf Tour 2027 míří na hřiště Greensgate Golf Club.','Turnaj pro hráče všech úrovní. Startovné zahrnuje green fee, občerstvení na hřišti, oběd a ceny pro vítěze.',3900,2500,3900,'Káva a croissant před startem, po hře raut v klubovně.'
  FROM ccgt_TOUR t WHERE t.NAZEV='EPIC Golf Tour 2027'
  AND NOT EXISTS (SELECT 1 FROM ccgt_TURNAJ z WHERE z.NAZEV='EPIC Golf Tour 2027 (Greensgate / 19.8.2027)');
INSERT INTO ccgt_TURNAJ (FLAG,NAZEV,TOUR_ID,HRISTE_ID,DATUM_OD,DATUM_DO,CAS,INTRO_POPIS,POPIS,PRICE_FULL,PRICE_START,PRICE_KREDIT,OBED_TXT)
  SELECT 'Y','EPIC Golf Tour 2027 (Kunětická Hora / 18.10.2027)',t.TOUR_ID,9,'2027-10-18',NULL,'08:30:00','Další zastávka série EPIC Golf Tour 2027 míří na hřiště Golf Kunětická Hora.','Turnaj pro hráče všech úrovní. Startovné zahrnuje green fee, občerstvení na hřišti, oběd a ceny pro vítěze.',3900,2500,3900,'Káva a croissant před startem, po hře raut v klubovně.'
  FROM ccgt_TOUR t WHERE t.NAZEV='EPIC Golf Tour 2027'
  AND NOT EXISTS (SELECT 1 FROM ccgt_TURNAJ z WHERE z.NAZEV='EPIC Golf Tour 2027 (Kunětická Hora / 18.10.2027)');

INSERT INTO ccgt_TOUR (FLAG,NAZEV,ROK,POPIS,SEQ,BG_COLOR,COLOR,`GROUP`)
  SELECT 'Y','BARCELÓ Golf Tour 2027',2027,'Bohatá sezóna turnajů pro všechny, kdo chtějí hrát pravidelně.',4,'#D9692B','#FFFFFF','BARCELO' FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM ccgt_TOUR WHERE NAZEV='BARCELÓ Golf Tour 2027');
INSERT INTO ccgt_TURNAJ (FLAG,NAZEV,TOUR_ID,HRISTE_ID,DATUM_OD,DATUM_DO,CAS,INTRO_POPIS,POPIS,PRICE_FULL,PRICE_START,PRICE_KREDIT,OBED_TXT)
  SELECT 'Y','BARCELÓ Golf Tour 2027 (Albatross / 14.4.2027)',t.TOUR_ID,3,'2027-04-14',NULL,'10:00:00','Turnaj BARCELÓ Golf Tour 2027 na hřišti Golf Albatross otevírá sezónu série.','Formát individuální stableford s rozdělením do kategorií podle HCP. Body se započítávají do celoročního žebříčku tour.',3500,2200,3500,'Welcome drink, svačina na otočce a grilované menu po hře.'
  FROM ccgt_TOUR t WHERE t.NAZEV='BARCELÓ Golf Tour 2027'
  AND NOT EXISTS (SELECT 1 FROM ccgt_TURNAJ z WHERE z.NAZEV='BARCELÓ Golf Tour 2027 (Albatross / 14.4.2027)');
INSERT INTO ccgt_TURNAJ (FLAG,NAZEV,TOUR_ID,HRISTE_ID,DATUM_OD,DATUM_DO,CAS,INTRO_POPIS,POPIS,PRICE_FULL,PRICE_START,PRICE_KREDIT,OBED_TXT)
  SELECT 'Y','BARCELÓ Golf Tour 2027 (Liberec / 5.5.2027)',t.TOUR_ID,8,'2027-05-05',NULL,'09:00:00','Další zastávka série BARCELÓ Golf Tour 2027 míří na hřiště Golf Ypsilon Liberec.','Turnaj pro hráče všech úrovní. Startovné zahrnuje green fee, občerstvení na hřišti, oběd a ceny pro vítěze.',3500,2200,3500,'Káva a croissant před startem, po hře raut v klubovně.'
  FROM ccgt_TOUR t WHERE t.NAZEV='BARCELÓ Golf Tour 2027'
  AND NOT EXISTS (SELECT 1 FROM ccgt_TURNAJ z WHERE z.NAZEV='BARCELÓ Golf Tour 2027 (Liberec / 5.5.2027)');
INSERT INTO ccgt_TURNAJ (FLAG,NAZEV,TOUR_ID,HRISTE_ID,DATUM_OD,DATUM_DO,CAS,INTRO_POPIS,POPIS,PRICE_FULL,PRICE_START,PRICE_KREDIT,OBED_TXT)
  SELECT 'Y','BARCELÓ Golf Tour 2027 (Pyšely / 7.6.2027)',t.TOUR_ID,5,'2027-06-07',NULL,'10:00:00','Další zastávka série BARCELÓ Golf Tour 2027 míří na hřiště Loreta Pyšely.','Hraje se na kanónový start. Na hřišti čekají soutěže o nejdelší drive a nejbližší ránu k jamce.',3500,2200,3500,'Káva a croissant před startem, po hře raut v klubovně.'
  FROM ccgt_TOUR t WHERE t.NAZEV='BARCELÓ Golf Tour 2027'
  AND NOT EXISTS (SELECT 1 FROM ccgt_TURNAJ z WHERE z.NAZEV='BARCELÓ Golf Tour 2027 (Pyšely / 7.6.2027)');
INSERT INTO ccgt_TURNAJ (FLAG,NAZEV,TOUR_ID,HRISTE_ID,DATUM_OD,DATUM_DO,CAS,INTRO_POPIS,POPIS,PRICE_FULL,PRICE_START,PRICE_KREDIT,OBED_TXT)
  SELECT 'Y','BARCELÓ Golf Tour 2027 (Konopiště / 26.7.2027)',t.TOUR_ID,2,'2027-07-26',NULL,'08:30:00','Další zastávka série BARCELÓ Golf Tour 2027 míří na hřiště Golf Konopiště.','Hraje se na kanónový start. Na hřišti čekají soutěže o nejdelší drive a nejbližší ránu k jamce.',3500,2200,3500,'Káva a croissant před startem, po hře raut v klubovně.'
  FROM ccgt_TOUR t WHERE t.NAZEV='BARCELÓ Golf Tour 2027'
  AND NOT EXISTS (SELECT 1 FROM ccgt_TURNAJ z WHERE z.NAZEV='BARCELÓ Golf Tour 2027 (Konopiště / 26.7.2027)');
INSERT INTO ccgt_TURNAJ (FLAG,NAZEV,TOUR_ID,HRISTE_ID,DATUM_OD,DATUM_DO,CAS,INTRO_POPIS,POPIS,PRICE_FULL,PRICE_START,PRICE_KREDIT,OBED_TXT)
  SELECT 'Y','BARCELÓ Golf Tour 2027 (Kunětická Hora / 11.10.2027)',t.TOUR_ID,9,'2027-10-11',NULL,'09:00:00','Další zastávka série BARCELÓ Golf Tour 2027 míří na hřiště Golf Kunětická Hora.','Formát individuální stableford s rozdělením do kategorií podle HCP. Body se započítávají do celoročního žebříčku tour.',3500,2200,3500,'Káva a croissant před startem, po hře raut v klubovně.'
  FROM ccgt_TOUR t WHERE t.NAZEV='BARCELÓ Golf Tour 2027'
  AND NOT EXISTS (SELECT 1 FROM ccgt_TURNAJ z WHERE z.NAZEV='BARCELÓ Golf Tour 2027 (Kunětická Hora / 11.10.2027)');

