-- 72: které turnaje se nabízejí partnerům v registraci na /partner/ (přepínač v redakci u turnaje, 2027-01-01)
-- Spustit jednou. Všechny turnaje dostanou Y, zájezdy WORLD a Turnaj vítězů od roku 2027 N.
-- Při opakovaném spuštění se sloupec znovu nepřidá, ale těmto akcím se nastaví zase N.
SET NAMES utf8mb4;
ALTER TABLE ccgt_TURNAJ
  ADD COLUMN IF NOT EXISTS TURNAJ_PARTNER_NABIDKA ENUM('Y','N') NOT NULL DEFAULT 'Y' COMMENT 'nabízet turnaj v registraci partnera';

UPDATE ccgt_TURNAJ z
  LEFT JOIN ccgt_TOUR t ON t.TOUR_ID = z.TURNAJ_TOUR_ID
  SET z.TURNAJ_PARTNER_NABIDKA = 'N'
  WHERE z.TURNAJ_DATUM_OD >= '2027-01-01' AND (UPPER(TRIM(t.TOUR_GROUP)) = 'WORLD' OR z.TURNAJ_NAZEV LIKE '%Turnaj vítězů%');

-- Kontrola: zájezdy WORLD a Turnaj vítězů
SELECT TURNAJ_ID, TURNAJ_DATUM_OD, TURNAJ_NAZEV FROM ccgt_TURNAJ WHERE TURNAJ_PARTNER_NABIDKA = 'N' ORDER BY TURNAJ_DATUM_OD;
