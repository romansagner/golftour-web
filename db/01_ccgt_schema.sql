-- GolfTour.cz – tabulky nového webu (prefix ccgt_), verze 2
-- Začínáme minimem; sloupce přidáváme, až je web bude potřebovat.
-- InnoDB, utf8mb4 (čeština), vazby mezi tabulkami.

SET NAMES utf8mb4;

CREATE TABLE ccgt_HRISTE (
  HRISTE_ID   INT           NOT NULL AUTO_INCREMENT,
  FLAG        ENUM('Y','N') NOT NULL DEFAULT 'Y',   -- Y = zobrazit v přehledu hřišť
  NAZEV       VARCHAR(100)  NOT NULL,
  JAMEK       TINYINT       NOT NULL DEFAULT 18,    -- 9, 18, 27, 36 ...
  ADRESA      VARCHAR(200)  NULL,
  GPS         VARCHAR(50)   NULL,                   -- "šířka, délka", např. "49.775000, 15.027000"
  COUNTRY     CHAR(2)       NOT NULL DEFAULT 'CZ',
  POPIS       TEXT          NULL,
  LOGO_FILE   VARCHAR(100)  NULL,                   -- soubor v public/img/hriste/
  PRIMARY KEY (HRISTE_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_czech_ci;

CREATE TABLE ccgt_TOUR (
  TOUR_ID      INT           NOT NULL AUTO_INCREMENT,
  FLAG         ENUM('Y','N') NOT NULL DEFAULT 'Y',
  NAZEV        VARCHAR(100)  NOT NULL,               -- např. MAXX Golf Tour 2026
  ROK          SMALLINT      NOT NULL,
  POPIS        TEXT          NULL,
  SEQ          INT           NOT NULL DEFAULT 0,     -- pořadí v roce (nižší = výš)
  BG_COLOR     VARCHAR(10)   NULL,                  -- barva pozadí tour (#0E2A1F)
  COLOR        VARCHAR(10)   NULL,                  -- barva textu na BG_COLOR
  `GROUP`      VARCHAR(20)   NULL,                  -- skupina pro filtry (série napříč roky)
  LOGO_FILE    VARCHAR(200)  NULL,                   -- grafický slider tour
  LETAK        VARCHAR(200)  NULL,
  VITEZ        VARCHAR(100)  NULL,
  PARTNER_IDS  VARCHAR(255)  NULL,                   -- ID partnerů oddělená čárkou
  PRIMARY KEY (TOUR_ID),
  KEY ix_tour_rok (ROK, SEQ)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_czech_ci;

CREATE TABLE ccgt_TURNAJ (
  TURNAJ_ID       INT           NOT NULL AUTO_INCREMENT,
  FLAG            ENUM('Y','N') NOT NULL DEFAULT 'Y',
  NAZEV           VARCHAR(200)  NOT NULL,            -- název tour (resort / datum)
  TOUR_ID         INT           NOT NULL,
  HRISTE_ID       INT           NULL,
  DATUM_OD        DATE          NOT NULL,
  DATUM_DO        DATE          NULL,                -- jen u vícedenních akcí
  CAS             TIME          NULL,                -- start turnaje
  LOGO_FILE       VARCHAR(200)  NULL,
  INTRO_POPIS     TEXT          NULL,
  POPIS           TEXT          NULL,
  CGF_LINK        VARCHAR(255)  NULL,
  STARTOVKA_FILE  VARCHAR(200)  NULL,
  GALLERY_ID      INT           NULL,
  VITEZ           VARCHAR(100)  NULL,
  PRICE_FULL      INT           NULL,                -- plná cena v Kč
  PRICE_START     INT           NULL,                -- jen startovné (členové)
  PRICE_KREDIT    INT           NULL,                -- stržení z kreditu partnera
  OBED_TXT        TEXT          NULL,
  PRIMARY KEY (TURNAJ_ID),
  KEY ix_turnaj_tour (TOUR_ID, DATUM_OD),
  KEY ix_turnaj_datum (DATUM_OD),
  KEY ix_turnaj_hriste (HRISTE_ID),
  CONSTRAINT fk_turnaj_tour   FOREIGN KEY (TOUR_ID)   REFERENCES ccgt_TOUR (TOUR_ID),
  CONSTRAINT fk_turnaj_hriste FOREIGN KEY (HRISTE_ID) REFERENCES ccgt_HRISTE (HRISTE_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_czech_ci;
