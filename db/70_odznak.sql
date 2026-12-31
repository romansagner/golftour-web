-- 70: ccgt_ODZNAK – odznaky na stránce hráče a hranice jejich úrovní (GT_MANAGER.xlsx, list ODZNAK, 18 řádků, stav 2026-12-31)
-- Zobrazují se jen řádky s ODZ_FLAG = 'Y', vzestupně podle ODZ_SEQ. Co se počítá, web pozná podle ODZ_ID, proto se nesmí měnit; nový odznak proto potřebuje i úpravu webu.
-- Bezpečné spustit opakovaně: existující řádky se nemění, aby skript nepřepsal hranice upravené v redakci.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS ccgt_ODZNAK (
  ODZ_ID INT(11) NOT NULL AUTO_INCREMENT,
  ODZ_FLAG ENUM('Y','N') NOT NULL DEFAULT 'Y' COMMENT 'Y = odznak se zobrazuje, N = nezobrazuje',
  ODZ_SEQ INT(11) NOT NULL DEFAULT 0 COMMENT 'pořadí na stránce hráče, vzestupně',
  ODZ_NAZEV VARCHAR(100) NOT NULL COMMENT 'název odznaku',
  ODZ_POPIS TEXT NULL COMMENT 'za co se odznak uděluje',
  ODZ_BRONZ INT(11) NULL COMMENT 'BRONZ od; NULL = odznak úroveň nemá; u Skóre je hranice pod kolik ran',
  ODZ_STRIBRO INT(11) NULL COMMENT 'STŘÍBRO od',
  ODZ_GOLD INT(11) NULL COMMENT 'ZLATO od',
  ODZ_DIAMANT INT(11) NULL COMMENT 'DIAMANT od',
  PRIMARY KEY (ODZ_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_czech_ci;

INSERT IGNORE INTO ccgt_ODZNAK (ODZ_ID, ODZ_FLAG, ODZ_SEQ, ODZ_NAZEV, ODZ_POPIS, ODZ_BRONZ, ODZ_STRIBRO, ODZ_GOLD, ODZ_DIAMANT) VALUES
(1, 'Y', 10, 'Účastník', 'odehrané turnaje', 3, 10, 25, 60),
(2, 'Y', 20, 'Věrný hráč', 'odehrané sezóny', 3, 5, 8, 12),
(3, 'Y', 30, 'Cestovatel', 'různá hřiště', 4, 8, 15, 25),
(4, 'Y', 40, 'Všestranný', 'nejvíc různých tour v jedné sezóně', 2, 3, 4, 5),
(5, 'Y', 50, 'Chodec', 'kilometry nachozené na hřišti', 25, 100, 250, 500),
(6, 'Y', 60, 'Par', 'jamky zahrané v paru', 15, 50, 150, 400),
(7, 'Y', 70, 'Birdie', 'jamky zahrané v birdie', 3, 10, 25, 50),
(8, 'Y', 80, 'Eagle', 'jamky zahrané v eaglu', NULL, 1, 2, 3),
(9, 'Y', 90, 'Hole in One', 'jamka zahraná jednou ranou', NULL, NULL, NULL, 1),
(10, 'Y', 100, 'Série parů', 'nejvíc jamek v řadě v paru nebo lépe', 3, 5, 7, 9),
(11, 'Y', 110, 'Stableford 40+', 'kola se 40 a více body netto', 2, 3, 5, 8),
(12, 'Y', 120, 'Skóre', 'nejméně ran brutto na 18 jamek (pod hranicí)', 100, 90, 80, 75),
(13, 'Y', 130, 'Zlepšení HCP', 'součet snížení HCP v jednotlivých turnajích, jen pod HCP 36 (údaje od roku 2020)', 1, 3, 6, 12),
(14, 'Y', 140, 'Vítěz', 'výhry v kategorii', 2, 3, 5, 10),
(15, 'Y', 150, 'Stupně vítězů', 'umístění do 3. místa v kategorii', 3, 5, 10, 20),
(16, 'Y', 160, 'Šampion', 'celoroční vítězství v tour', NULL, 1, 2, 3),
(17, 'Y', 170, 'Longest Drive', 'vyhrané soutěže od roku 2024', 2, 3, 4, 6),
(18, 'Y', 180, 'Nearest to Pin', 'vyhrané soutěže od roku 2024', 2, 3, 4, 6);

-- Zlepšení HCP: nový výpočet (součet snížení v turnajích). Změní jen řádek s původními hranicemi 5/10/20/30, hranice upravené v redakci nechá být.
UPDATE ccgt_ODZNAK SET ODZ_POPIS = 'součet snížení HCP v jednotlivých turnajích, jen pod HCP 36 (údaje od roku 2020)', ODZ_BRONZ = 1, ODZ_STRIBRO = 3, ODZ_GOLD = 6, ODZ_DIAMANT = 12
WHERE ODZ_ID = 13 AND ODZ_BRONZ = 5 AND ODZ_STRIBRO = 10 AND ODZ_GOLD = 20 AND ODZ_DIAMANT = 30;
