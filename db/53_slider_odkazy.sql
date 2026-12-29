-- 53: ccgt_SLIDER – nové odkazy všech 4 slidů (GT_MANAGER.xlsx, list SLIDER, stav 2026-12-29)
-- Odkazy jsou zapsané jako cesta na webu (/clanky/…), takže platí i po přechodu na doménu golftour.cz.
-- Ostatní sloupce se nemění. Bezpečné spustit opakovaně.
SET NAMES utf8mb4;

UPDATE ccgt_SLIDER SET SLIDER_LINK = '/clanky/16-predstaveni-golf-tour-2027/' WHERE SLIDER_ID IN (1, 2);
UPDATE ccgt_SLIDER SET SLIDER_LINK = '/clanky/26-vitezem-golf-tour-2026-je-vaclav-kuna/' WHERE SLIDER_ID IN (3, 4);
