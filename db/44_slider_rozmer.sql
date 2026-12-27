-- 44: ccgt_SLIDER – nový rozměr grafiky 1920 x 756 (dříve 1440 x 567) v komentáři sloupce SLIDER_FILE
-- Data se nemění, řádky odpovídají listu SLIDER v GT_MANAGER.xlsx (stav 2026-12-27). Bezpečné spustit opakovaně.
SET NAMES utf8mb4;

ALTER TABLE ccgt_SLIDER MODIFY SLIDER_FILE VARCHAR(200) NOT NULL COMMENT 'obrázek 1920 x 756, cesta ve složce _aaa';
