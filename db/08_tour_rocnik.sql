-- 08: ročník tour (kolikátý ročník daná tour v daném roce hraje)
-- Bezpečné spustit opakovaně: sloupec se přidá jen pokud chybí.

ALTER TABLE ccgt_TOUR
  ADD COLUMN IF NOT EXISTS ROCNIK smallint NULL COMMENT 'kolikátý ročník tour (např. 18)' AFTER ROK;
