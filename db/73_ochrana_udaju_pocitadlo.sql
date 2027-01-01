-- 73: článek „Ochrana osobních údajů“: doplnění počítadla návštěvníků v zápatí webu
-- Spustit, až bude počítadlo na webu. Přidá jeden odstavec do části Cookies a změní datum poslední aktualizace.
-- Na pořadí se skriptem 68 (měření Cloudflare Web Analytics) nezáleží. Bezpečné spustit opakovaně: podruhé se nezmění nic.
SET NAMES utf8mb4;

UPDATE ccgt_CLANEK
SET CLANEK_BODY = REPLACE(REPLACE(CLANEK_BODY,
  'Poslední aktualizace: 30. 12. 2026.',
  CONCAT('Poslední aktualizace: ', DATE_FORMAT(CURDATE(), '%e. %c. %Y'), '.')),
  '<p>Web GolfTour.cz nepoužívá reklamní ani analytické cookies',
  '<p>V zápatí webu ukazujeme, kolik lidí je právě na webu a kolik návštěvníků přišlo dnes. Aby se nikdo nepočítal dvakrát, vytvoříme z IP adresy a typu prohlížeče otisk, ze kterého adresu nejde přečíst a který se s první návštěvou dalšího dne smaže. Samotnou IP adresu kvůli počítadlu neukládáme a do vašeho prohlížeče nic nezapisujeme. Právním důvodem je náš oprávněný zájem ukázat návštěvnost webu.</p>\n<p>Web GolfTour.cz nepoužívá reklamní ani analytické cookies')
WHERE CLANEK_NADPIS = 'Ochrana osobních údajů'
  AND CLANEK_BODY LIKE '%<p>Web GolfTour.cz nepoužívá reklamní ani analytické cookies%'
  AND CLANEK_BODY NOT LIKE '%V zápatí webu ukazujeme, kolik lidí%';

-- kontrola: má vrátit 1
SELECT COUNT(*) AS hotovo FROM ccgt_CLANEK
WHERE CLANEK_NADPIS = 'Ochrana osobních údajů' AND CLANEK_BODY LIKE '%V zápatí webu ukazujeme, kolik lidí%';
