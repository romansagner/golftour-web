-- 61: zaškrtávátka v redakci – co se u článku na webu ukazuje a jestli je v novinkách (2026-12-30)
-- Bezpečné spustit opakovaně: sloupce se přidají, jen když chybí. Všechny články dostanou Y, na webu se tedy nic nezmění.
SET NAMES utf8mb4;
ALTER TABLE ccgt_CLANEK
  ADD COLUMN IF NOT EXISTS CLANEK_SHOW_DATUM ENUM('Y','N') NOT NULL DEFAULT 'Y' COMMENT 'v detailu článku ukázat datum a čas',
  ADD COLUMN IF NOT EXISTS CLANEK_SHOW_AUTOR ENUM('Y','N') NOT NULL DEFAULT 'Y' COMMENT 'v detailu článku ukázat autora',
  ADD COLUMN IF NOT EXISTS CLANEK_SHOW_FB ENUM('Y','N') NOT NULL DEFAULT 'Y' COMMENT 'v detailu článku ukázat Sdílet na Facebooku',
  ADD COLUMN IF NOT EXISTS CLANEK_SHOW_ODKAZ ENUM('Y','N') NOT NULL DEFAULT 'Y' COMMENT 'v detailu článku ukázat Kopírovat odkaz',
  ADD COLUMN IF NOT EXISTS CLANEK_SHOW_KATEGORIE ENUM('Y','N') NOT NULL DEFAULT 'Y' COMMENT 'v detailu článku ukázat kategorii',
  ADD COLUMN IF NOT EXISTS CLANEK_SHOW_TAGS ENUM('Y','N') NOT NULL DEFAULT 'Y' COMMENT 'v detailu článku ukázat tagy',
  ADD COLUMN IF NOT EXISTS CLANEK_FEATURED ENUM('Y','N') NOT NULL DEFAULT 'Y' COMMENT 'Y = v novinkách na homepage a v přehledu článků, N = jen přes přímý odkaz';
