-- 48: ccgt_REKORD – seznam sledovaných rekordů pro stránku Rekordy (GT_MANAGER.xlsx, list REKORD, 10 řádků, stav 2026-12-28)
-- Zobrazují se jen řádky s REK_FLAG = 'Y', vzestupně podle REK_SEQ; první je na stránce předvolený.
-- Bezpečné spustit opakovaně: tabulka se vytvoří, jen pokud chybí, a řádky se podle REK_ID vloží nebo přepíšou hodnotami z Excelu.
-- REK_ORDER má proti Excelu délku 50 místo 20: text „DESC dle datumu turnaje“ má 24 znaků a do VARCHAR(20) se nevejde.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS ccgt_REKORD (
  REK_ID INT(11) NOT NULL AUTO_INCREMENT,
  REK_FLAG ENUM('Y','N') NOT NULL DEFAULT 'Y' COMMENT 'Y = rekord se zobrazuje, N = nezobrazuje',
  REK_NAZEV VARCHAR(100) NOT NULL COMMENT 'název rekordu, volba v hlavním filtru',
  REK_SEQ INT(11) NOT NULL DEFAULT 0 COMMENT 'pořadí v hlavním filtru, vzestupně',
  REK_POPIS VARCHAR(200) NULL COMMENT 'popis rekordu pod filtry',
  REK_FUNKCE TEXT NULL COMMENT 'z jakého sloupce a jak se hodnota počítá, co je v popisu řádku',
  REK_ORDER VARCHAR(50) NULL COMMENT 'řazení hodnot: ASC, DESC, nebo „DESC dle datumu turnaje“',
  REK_FILTR VARCHAR(100) NULL COMMENT 'další filtry tabulky oddělené středníkem: ROK; HŘIŠTĚ; TOUR_GROUP',
  PRIMARY KEY (REK_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_czech_ci;

INSERT INTO ccgt_REKORD (REK_ID, REK_FLAG, REK_NAZEV, REK_SEQ, REK_POPIS, REK_FUNKCE, REK_ORDER, REK_FILTR) VALUES
(1, 'Y', 'Maximum Netto Stablefordových bodů (hráč v turnaji)', 10, 'Maximum Netto Stablefordových bodů, které uhrál hráč v turnaji', 'Tabulka obsahuje řádky:\npopis = název turnaje\nhodnota = SCORECARD_STBL_CELKEM', 'DESC', 'ROK; HŘIŠTĚ; TOUR_GROUP'),
(2, 'Y', 'Maximum Brutto Stablefordových bodů (hráč v turnaji)', 20, 'Maximum Brutto Stablefordových bodů, které uhrál hráč v turnaji', 'Tabulka obsahuje řádky:\npopis = název turnaje\nhodnota = SCORECARD_BSTBL_CELKEM', 'DESC', 'ROK; HŘIŠTĚ; TOUR_GROUP'),
(3, 'Y', 'Minimum Netto ran (hráč v turnaji)', 30, 'Minimum Netto ran, které uhrál hráč v turnaji', 'Tabulka obsahuje řádky:\npopis = název turnaje\nhodnota = SCORECARD_HCP_RANY_CELKEM', 'ASC', 'ROK; HŘIŠTĚ; TOUR_GROUP'),
(4, 'Y', 'Minimum Brutto ran (hráč v turnaji)', 40, 'Minimum Brutto ran, které uhrál hráč v turnaji', 'Tabulka obsahuje řádky:\npopis = název turnaje\nhodnota = SCORECARD_SKORE_CELKEM', 'ASC', 'ROK; HŘIŠTĚ; TOUR_GROUP'),
(5, 'Y', 'Maximum parů a méně (hráč v turnaji)', 50, 'Maximum parů a méně, které uhrál hráč v turnaji', 'počet a suma SCORECARD_RELRAN_1 … 18 <= 0\nTabulka obsahuje řádky:\npopis = název turnaje\nhodnota = suma (počet)', 'DESC', 'ROK; HŘIŠTĚ; TOUR_GROUP'),
(6, 'Y', 'Nejjednodušší jamky na hřišti', 60, 'Nejjednodušší jamky na hřišti', '(průměr za hřiště SCORECARD_RELRAN_1) … 18\nTabulka obsahuje řádky:\npopis = hřiště a číslem jamky\nhodnota = průměrný výkon', 'ASC', 'ROK; HŘIŠTĚ; TOUR_GROUP'),
(7, 'Y', 'Nejtěžší jamky na hřišti', 70, 'Nejtěžší jamky na hřišti', '(průměr za hřiště SCORECARD_RELRAN_1) … 18\nTabulka obsahuje řádky:\npopis = hřiště a číslem jamky\nhodnota = průměrný výkon', 'DESC', 'ROK; HŘIŠTĚ; TOUR_GROUP'),
(8, 'Y', 'Hráči s nejvyšším počtem Eaglů', 80, 'Hráči s nejvyšším počtem Eaglů', 'Tabulka obsahuje řádky:\npopis = jméno hráče / název turnaje\nhodnota = SUM(SCORECARD_EAGLE > 0)', 'DESC', 'ROK; HŘIŠTĚ; TOUR_GROUP'),
(9, 'Y', 'Hráči s nejvyšším počtem Birdie', 90, 'Hráči s nejvyšším počtem Birdie', 'Tabulka obsahuje řádky:\npopis = jméno hráče / název turnaje\nhodnota = SUM(SCORECARD_BIRDIE > 0)', 'DESC', 'ROK; HŘIŠTĚ; TOUR_GROUP'),
(10, 'Y', 'Seznam hráčů s Hole in One', 100, 'Seznam hráčů s Hole in One', 'SCORECARD_HIO > 0\nTabulka obsahuje řádky:\npopis = jméno hráče / název turnaje\nhodnota = číslo jamky (metry: SCORECARD_DELKA_#)', 'DESC dle datumu turnaje', 'ROK; HŘIŠTĚ; TOUR_GROUP')
ON DUPLICATE KEY UPDATE
  REK_FLAG = VALUES(REK_FLAG),
  REK_NAZEV = VALUES(REK_NAZEV),
  REK_SEQ = VALUES(REK_SEQ),
  REK_POPIS = VALUES(REK_POPIS),
  REK_FUNKCE = VALUES(REK_FUNKCE),
  REK_ORDER = VALUES(REK_ORDER),
  REK_FILTR = VALUES(REK_FILTR);
