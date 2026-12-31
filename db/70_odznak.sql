-- 70: ccgt_ODZNAK – odznaky na stránce hráče a hranice jejich úrovní (list ODZNAK, 18 řádků, stav 2026-12-31)
-- Zobrazují se jen řádky s ODZ_FLAG = 'Y', vzestupně podle ODZ_SEQ. ODZ_KOD říká webu, co se počítá, nový odznak proto potřebuje i úpravu webu.
-- Bezpečné spustit opakovaně: existující řádky se nemění, aby skript nepřepsal hranice upravené v redakci.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS ccgt_ODZNAK (
  ODZ_ID INT(11) NOT NULL AUTO_INCREMENT,
  ODZ_FLAG ENUM('Y','N') NOT NULL DEFAULT 'Y' COMMENT 'Y = odznak se zobrazuje, N = nezobrazuje',
  ODZ_KOD VARCHAR(20) NOT NULL COMMENT 'co se počítá (src/lib/odznakyDruhy.ts), neměnit',
  ODZ_NAZEV VARCHAR(100) NOT NULL COMMENT 'název odznaku',
  ODZ_POPIS VARCHAR(200) NULL COMMENT 'za co se odznak uděluje',
  ODZ_BRONZ INT(11) NULL COMMENT 'BRONZ od; NULL = odznak úroveň nemá; u kódu skore je hranice pod kolik ran',
  ODZ_STRIBRO INT(11) NULL COMMENT 'STŘÍBRO od',
  ODZ_ZLATO INT(11) NULL COMMENT 'ZLATO od',
  ODZ_DIAMANT INT(11) NULL COMMENT 'DIAMANT od',
  ODZ_SEQ INT(11) NOT NULL DEFAULT 0 COMMENT 'pořadí na stránce hráče, vzestupně',
  PRIMARY KEY (ODZ_ID),
  UNIQUE KEY ODZ_KOD (ODZ_KOD)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_czech_ci;

INSERT IGNORE INTO ccgt_ODZNAK (ODZ_ID, ODZ_FLAG, ODZ_KOD, ODZ_NAZEV, ODZ_POPIS, ODZ_BRONZ, ODZ_STRIBRO, ODZ_ZLATO, ODZ_DIAMANT, ODZ_SEQ) VALUES
(1, 'Y', 'ucastnik', 'Účastník', 'odehrané turnaje', 3, 10, 25, 60, 10),
(2, 'Y', 'verny', 'Věrný hráč', 'odehrané sezóny', 3, 5, 8, 12, 20),
(3, 'Y', 'cestovatel', 'Cestovatel', 'různá hřiště', 4, 8, 15, 25, 30),
(4, 'Y', 'vsestranny', 'Všestranný', 'nejvíc různých tour v jedné sezóně', 2, 3, 4, 5, 40),
(5, 'Y', 'chodec', 'Chodec', 'kilometry nachozené na hřišti', 25, 100, 250, 500, 50),
(6, 'Y', 'par', 'Par', 'jamky zahrané v paru', 15, 50, 150, 400, 60),
(7, 'Y', 'birdie', 'Birdie', 'jamky zahrané v birdie', 3, 10, 25, 50, 70),
(8, 'Y', 'eagle', 'Eagle', 'jamky zahrané v eaglu', NULL, 1, 2, 3, 80),
(9, 'Y', 'hio', 'Hole in One', 'jamka zahraná jednou ranou', NULL, NULL, NULL, 1, 90),
(10, 'Y', 'serie', 'Série parů', 'nejvíc jamek v řadě v paru nebo lépe', 3, 5, 7, 9, 100),
(11, 'Y', 'body40', 'Stableford 40+', 'kola se 40 a více body netto', 2, 3, 5, 8, 110),
(12, 'Y', 'skore', 'Skóre', 'nejméně ran brutto na 18 jamek (pod hranicí)', 100, 90, 80, 75, 120),
(13, 'Y', 'hcp', 'Zlepšení HCP', 'o kolik hráč snížil handicap', 5, 10, 20, 30, 130),
(14, 'Y', 'vitez', 'Vítěz', 'výhry v kategorii', 2, 3, 5, 10, 140),
(15, 'Y', 'stupne', 'Stupně vítězů', 'umístění do 3. místa v kategorii', 3, 5, 10, 20, 150),
(16, 'Y', 'sampion', 'Šampion', 'celoroční vítězství v tour', NULL, 1, 2, 3, 160),
(17, 'Y', 'longest', 'Longest Drive', 'vyhrané soutěže od roku 2024', 2, 3, 4, 6, 170),
(18, 'Y', 'nearest', 'Nearest to Pin', 'vyhrané soutěže od roku 2024', 2, 3, 4, 6, 180);
