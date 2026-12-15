-- 08: ročník tour (kolikátý ročník daná tour v daném roce hraje)
-- Bezpečné spustit opakovaně: sloupec se přidá jen pokud chybí.

ALTER TABLE ccgt_TOUR
  ADD COLUMN IF NOT EXISTS ROCNIK smallint NULL COMMENT 'kolikátý ročník tour (např. 18)' AFTER ROK;

-- hodnoty z GT_Manager.xlsx, list TOUR (párování podle TOUR_ID)
UPDATE ccgt_TOUR SET ROCNIK = 7  WHERE TOUR_ID = 9;   -- MAXX Golf Tour 2027
UPDATE ccgt_TOUR SET ROCNIK = 19 WHERE TOUR_ID = 10;  -- MASTERS Golf Tour 2027
UPDATE ccgt_TOUR SET ROCNIK = 9  WHERE TOUR_ID = 11;  -- EPIC Golf Tour 2027
UPDATE ccgt_TOUR SET ROCNIK = 6  WHERE TOUR_ID = 12;  -- BARCELÓ Golf Tour 2027
UPDATE ccgt_TOUR SET ROCNIK = 6  WHERE TOUR_ID = 5;   -- MAXX Golf Tour 2026
UPDATE ccgt_TOUR SET ROCNIK = 18 WHERE TOUR_ID = 6;   -- MASTERS Golf Tour 2026
UPDATE ccgt_TOUR SET ROCNIK = 8  WHERE TOUR_ID = 7;   -- EPIC Golf Tour 2026
UPDATE ccgt_TOUR SET ROCNIK = 5  WHERE TOUR_ID = 8;   -- BARCELÓ Golf Tour 2026
UPDATE ccgt_TOUR SET ROCNIK = 5  WHERE TOUR_ID = 1;   -- MAXX Golf Tour 2025
UPDATE ccgt_TOUR SET ROCNIK = 17 WHERE TOUR_ID = 2;   -- MASTERS Golf Tour 2025
UPDATE ccgt_TOUR SET ROCNIK = 7  WHERE TOUR_ID = 3;   -- EPIC Golf Tour 2025
UPDATE ccgt_TOUR SET ROCNIK = 4  WHERE TOUR_ID = 4;   -- BARCELÓ Golf Tour 2025
