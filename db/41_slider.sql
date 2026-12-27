-- 41: ccgt_SLIDER – slidy hlavního slideru na homepage (GT_MANAGER.xlsx, list SLIDER, 4 řádky, stav 2026-12-27)
-- Zobrazují se jen řádky s SLIDER_FLAG = 'Y', vzestupně podle SLIDER_SEQ.
-- Bezpečné spustit opakovaně: tabulka se vytvoří, jen pokud chybí, a řádky se podle SLIDER_ID vloží nebo přepíšou hodnotami z Excelu.
-- Prázdné buňky jsou NULL. U SLIDER_ID 2 je odstraněná mezera na konci názvu souboru.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS ccgt_SLIDER (
  SLIDER_ID INT(11) NOT NULL AUTO_INCREMENT,
  SLIDER_FLAG ENUM('Y','N') NOT NULL DEFAULT 'Y' COMMENT 'Y = slide se zobrazuje, N = nezobrazuje',
  SLIDER_SEQ INT(11) NOT NULL DEFAULT 0 COMMENT 'pořadí slidů, vzestupně',
  SLIDER_NADPIS_1 VARCHAR(200) NULL COMMENT 'hlavní nadpis, velký font; prázdné = nezobrazí se',
  SLIDER_NADPIS_2 VARCHAR(200) NULL COMMENT 'vedlejší popis, menší font pod nadpisem; prázdné = nezobrazí se',
  SLIDER_FILE VARCHAR(200) NOT NULL COMMENT 'obrázek 1440 x 567, cesta ve složce _aaa',
  SLIDER_LINK VARCHAR(200) NULL COMMENT 'cíl buttonu; bez textu v SLIDER_BUTTON je prokliknutelný celý slide',
  SLIDER_BUTTON VARCHAR(20) NULL COMMENT 'text buttonu vedoucího na SLIDER_LINK; prázdné = bez buttonu',
  PRIMARY KEY (SLIDER_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_czech_ci;

INSERT INTO ccgt_SLIDER (SLIDER_ID, SLIDER_FLAG, SLIDER_SEQ, SLIDER_NADPIS_1, SLIDER_NADPIS_2, SLIDER_FILE, SLIDER_LINK, SLIDER_BUTTON) VALUES
(1, 'Y', 10, NULL, NULL, 'slider/2027/GT27_slider__Cullinan.jpg', 'https://www.golftour.cz', NULL),
(2, 'Y', 20, NULL, NULL, 'slider/2027/GT27_slider__RaceToPenati.jpg', 'https://www.golftour.cz', NULL),
(3, 'Y', 30, NULL, NULL, 'slider/2026/GT26_slider_fin_kuna.jpg', 'https://www.golftour.cz', NULL),
(4, 'Y', 40, NULL, NULL, 'slider/2026/GT26_slider_fin_top5.jpg', 'https://www.golftour.cz', NULL)
ON DUPLICATE KEY UPDATE
  SLIDER_FLAG = VALUES(SLIDER_FLAG),
  SLIDER_SEQ = VALUES(SLIDER_SEQ),
  SLIDER_NADPIS_1 = VALUES(SLIDER_NADPIS_1),
  SLIDER_NADPIS_2 = VALUES(SLIDER_NADPIS_2),
  SLIDER_FILE = VALUES(SLIDER_FILE),
  SLIDER_LINK = VALUES(SLIDER_LINK),
  SLIDER_BUTTON = VALUES(SLIDER_BUTTON);
