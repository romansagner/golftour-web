-- 04: barvy a skupina tour, logo hřiště, nové názvy turnajů
-- Bezpečné spustit opakovaně: sloupce se přidají jen pokud chybí,
-- testovací hodnoty se zapíší jen tam, kde je sloupec prázdný.

ALTER TABLE ccgt_TOUR
  ADD COLUMN IF NOT EXISTS BG_COLOR varchar(10) NULL COMMENT 'barva pozadí tour, např. #0E2A1F' AFTER SEQ,
  ADD COLUMN IF NOT EXISTS COLOR    varchar(10) NULL COMMENT 'barva textu na pozadí BG_COLOR'  AFTER BG_COLOR,
  ADD COLUMN IF NOT EXISTS `GROUP`  varchar(20) NULL COMMENT 'skupina tour pro filtry (série napříč ročníky)' AFTER COLOR;

ALTER TABLE ccgt_HRISTE
  ADD COLUMN IF NOT EXISTS LOGO_FILE varchar(100) NULL COMMENT 'soubor v /img/hriste/' AFTER POPIS;

-- testovací barvy a skupiny (jen kde nic není)
UPDATE ccgt_TOUR SET BG_COLOR = CASE
    WHEN NAZEV LIKE 'MAXX%' THEN '#0E2A1F' WHEN NAZEV LIKE 'MASTERS%' THEN '#1F4E8C'
    WHEN NAZEV LIKE 'EPIC%' THEN '#6B2E83' WHEN NAZEV LIKE 'BARCEL%' THEN '#D9692B' ELSE '#1E5A3F' END
  WHERE BG_COLOR IS NULL OR BG_COLOR = '';
UPDATE ccgt_TOUR SET COLOR = CASE WHEN NAZEV LIKE 'MAXX%' THEN '#C6F432' ELSE '#FFFFFF' END
  WHERE COLOR IS NULL OR COLOR = '';
UPDATE ccgt_TOUR SET `GROUP` = CASE
    WHEN NAZEV LIKE 'MAXX%' THEN 'MAXX' WHEN NAZEV LIKE 'MASTERS%' THEN 'MASTERS'
    WHEN NAZEV LIKE 'EPIC%' THEN 'EPIC' WHEN NAZEV LIKE 'BARCEL%' THEN 'BARCELO' ELSE 'OSTATNI' END
  WHERE `GROUP` IS NULL OR `GROUP` = '';

-- loga testovacích hřišť (soubory jsou v repozitáři public/img/hriste/)
UPDATE ccgt_HRISTE SET LOGO_FILE = CASE HRISTE_ID
    WHEN 1 THEN 'kacov.jpg' WHEN 2 THEN 'konopiste.jpg' WHEN 3 THEN 'albatross.jpg'
    WHEN 4 THEN 'karlstejn.jpg' WHEN 5 THEN 'pysely.jpg' WHEN 6 THEN 'podebrady.jpg'
    WHEN 7 THEN 'black_bridge.jpg' WHEN 8 THEN 'y.jpg' WHEN 9 THEN 'kuneticka_hora.jpg'
    WHEN 10 THEN 'greensgate.jpg' END
  WHERE (LOGO_FILE IS NULL OR LOGO_FILE = '') AND HRISTE_ID BETWEEN 1 AND 10;

-- názvy turnajů ve tvaru: MAXX Golf Tour 2026 (Konopiště / 15.4.2026)
UPDATE ccgt_TURNAJ z
  JOIN ccgt_TOUR t ON t.TOUR_ID = z.TOUR_ID
  JOIN ccgt_HRISTE h ON h.HRISTE_ID = z.HRISTE_ID
SET z.NAZEV = CONCAT(t.NAZEV, ' (', CASE h.HRISTE_ID
    WHEN 1 THEN 'Kácov' WHEN 2 THEN 'Konopiště' WHEN 3 THEN 'Albatross' WHEN 4 THEN 'Karlštejn'
    WHEN 5 THEN 'Pyšely' WHEN 6 THEN 'Poděbrady' WHEN 7 THEN 'Black Bridge' WHEN 8 THEN 'Liberec'
    WHEN 9 THEN 'Kunětická Hora' WHEN 10 THEN 'Greensgate' ELSE h.NAZEV END,
  ' / ', DATE_FORMAT(z.DATUM_OD, '%e.%c.%Y'), ')')
WHERE z.TURNAJ_ID <= 37;
