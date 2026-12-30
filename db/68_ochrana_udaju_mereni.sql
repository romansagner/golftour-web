-- 68: článek „Ochrana osobních údajů“: doplnění měření návštěvnosti (Cloudflare Web Analytics, bez cookies)
-- Spustit, až bude měření na webu zapnuté. Změní jen větu o cookies a datum poslední aktualizace.
-- Bezpečné spustit opakovaně: když původní věta v článku není, nezmění se nic.
SET NAMES utf8mb4;

UPDATE ccgt_CLANEK
SET CLANEK_BODY = REPLACE(REPLACE(CLANEK_BODY,
  'Poslední aktualizace: 30. 12. 2026.',
  CONCAT('Poslední aktualizace: ', DATE_FORMAT(CURDATE(), '%e. %c. %Y'), '.')),
  'Web GolfTour.cz nepoužívá reklamní ani analytické cookies a vaše chování na webu nesledujeme.',
  'Web GolfTour.cz nepoužívá reklamní ani analytické cookies. Návštěvnost měříme službou Cloudflare Web Analytics, která do vašeho prohlížeče nic neukládá. Vidíme jen souhrnné údaje, například počet návštěv, zobrazené stránky, zemi, typ zařízení a web, ze kterého návštěvníci přišli. Právním důvodem je náš oprávněný zájem vědět, jak se web používá.')
WHERE CLANEK_NADPIS = 'Ochrana osobních údajů'
  AND CLANEK_BODY LIKE '%Web GolfTour.cz nepoužívá reklamní ani analytické cookies a vaše chování na webu nesledujeme.%';

-- kontrola: má vrátit 1
SELECT COUNT(*) AS hotovo FROM ccgt_CLANEK
WHERE CLANEK_NADPIS = 'Ochrana osobních údajů' AND CLANEK_BODY LIKE '%Cloudflare Web Analytics%';
