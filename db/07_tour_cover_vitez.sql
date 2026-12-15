-- 07: cover fotka tour (LOGO_FILE, soubor v /img/tour/) a vítěz tour (VITEZ) podle GT_Manager.xlsx, list TOUR
-- Bezpečné spustit opakovaně. Párování podle TOUR_ID.

UPDATE ccgt_TOUR SET LOGO_FILE = '2027_maxx.jpg', VITEZ = NULL WHERE TOUR_ID = 9;  -- MAXX Golf Tour 2027
UPDATE ccgt_TOUR SET LOGO_FILE = '2027_masters.jpg', VITEZ = NULL WHERE TOUR_ID = 10;  -- MASTERS Golf Tour 2027
UPDATE ccgt_TOUR SET LOGO_FILE = '2027_epic.jpg', VITEZ = NULL WHERE TOUR_ID = 11;  -- EPIC Golf Tour 2027
UPDATE ccgt_TOUR SET LOGO_FILE = '2027_barcelo.jpg', VITEZ = NULL WHERE TOUR_ID = 12;  -- BARCELÓ Golf Tour 2027
UPDATE ccgt_TOUR SET LOGO_FILE = '2026_maxx.jpg', VITEZ = 'Kuna Václav' WHERE TOUR_ID = 5;  -- MAXX Golf Tour 2026
UPDATE ccgt_TOUR SET LOGO_FILE = '2026_masters.jpg', VITEZ = 'Kuna Václav' WHERE TOUR_ID = 6;  -- MASTERS Golf Tour 2026
UPDATE ccgt_TOUR SET LOGO_FILE = '2026_epic.jpg', VITEZ = 'Wojewoda Martin' WHERE TOUR_ID = 7;  -- EPIC Golf Tour 2026
UPDATE ccgt_TOUR SET LOGO_FILE = '2026_barcelo.jpg', VITEZ = 'Born Petr' WHERE TOUR_ID = 8;  -- BARCELÓ Golf Tour 2026
UPDATE ccgt_TOUR SET LOGO_FILE = '2025_maxx.jpg', VITEZ = 'Švehla Karel' WHERE TOUR_ID = 1;  -- MAXX Golf Tour 2025
UPDATE ccgt_TOUR SET LOGO_FILE = '2025_masters.jpg', VITEZ = 'Drchal Karel' WHERE TOUR_ID = 2;  -- MASTERS Golf Tour 2025
UPDATE ccgt_TOUR SET LOGO_FILE = '2025_epic.jpg', VITEZ = 'Šedivý Richard' WHERE TOUR_ID = 3;  -- EPIC Golf Tour 2025
UPDATE ccgt_TOUR SET LOGO_FILE = '2025_barcelo.jpg', VITEZ = 'Kratochvíl Matyáš' WHERE TOUR_ID = 4;  -- BARCELÓ Golf Tour 2025
