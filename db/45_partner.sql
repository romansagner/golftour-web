-- 45: ccgt_PARTNER – partneři tour (GT_MANAGER.xlsx, list PARTNER). Jen struktura, data se nahrávají zvlášť.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS ccgt_PARTNER (
  PART_ID INT(11) NOT NULL AUTO_INCREMENT,
  PART_FLAG ENUM('Y','N') NOT NULL DEFAULT 'Y' COMMENT 'Y = záznam se zobrazuje, N = nezobrazuje',
  PART_NAZEV VARCHAR(100) NOT NULL COMMENT 'název firmy, partnera tour',
  PART_LOGO_FILE VARCHAR(100) NULL COMMENT 'soubor loga ze složky _aaa/partner/_logo',
  PART_WEB VARCHAR(200) NULL COMMENT 'webová adresa partnera, proklik přes logo; prázdné = logo bez prokliku',
  PART_TOUR_IDS VARCHAR(200) NULL COMMENT 'TOUR_ID oddělená čárkou, např. 72, 73, 74',
  PART_TYP INT(11) NOT NULL DEFAULT 4 COMMENT '1 = titulární partner tour, 2 = hlavní, 3 = oficiální, 4 = partner tour, 5 = produktový partner',
  PART_KREDIT INT(11) NULL COMMENT 'řazení uvnitř typu, sestupně; na webu se nezobrazuje',
  PRIMARY KEY (PART_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_czech_ci;
