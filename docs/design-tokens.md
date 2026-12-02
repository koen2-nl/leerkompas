# Leervo design tokens

Deze tokens zijn de gedeelde basis voor nieuwe UI en voor het stap voor stap aanpassen van bestaande onderdelen. Het ontwerp blijft mat en rustig; de bestaande merkstijl blijft behouden.

## Schalen

- Ruimte: 4-puntsraster van 4 tot 48 px.
- Typografie: 9, 10, 11, 12, 13, 16, 20, 26 en 32 px.
- Afronding: bediening 8 px, kaarten 12 px, panelen 14 px.
- Beweging: 150 ms en 200 ms; bij `prefers-reduced-motion` worden animaties en overgangen vrijwel stilgezet.
- Z-lagen: basis, sticky, zijbalk, navigatie, overlay en toast.

## Accentcontrast

Onderstaande waarden zijn berekend met de WCAG-contrastformule. Ze vergelijken de accenttekst met het hoofdoppervlak per thema en witte knoptekst met de primaire knopkleur. De achtergronden zijn Dag `#f8fafc`, Nacht `#202a36`, Kerst dag `#fffdf8` en Kerst nacht `#252d28`. Alle getoonde combinaties halen 4,5:1 voor gewone tekst.

| Thema | Accent | Accenttekst / oppervlak | Witte knoptekst / knop |
|---|---|---:|---:|
| Dag | Violet | 5,81:1 | 6,08:1 |
| Dag | Blauw | 5,18:1 | 5,42:1 |
| Dag | Groen | 5,18:1 | 5,42:1 |
| Dag | Koraal | 5,37:1 | 5,62:1 |
| Nacht | Violet | 6,96:1 | 5,75:1 |
| Nacht | Blauw | 7,77:1 | 5,42:1 |
| Nacht | Groen | 8,14:1 | 5,42:1 |
| Nacht | Koraal | 7,97:1 | 5,62:1 |
| Kerst dag | Violet | 5,98:1 | 6,08:1 |
| Kerst dag | Blauw | 5,33:1 | 5,42:1 |
| Kerst dag | Groen | 7,38:1 | 7,51:1 |
| Kerst dag | Koraal | 5,53:1 | 5,62:1 |
| Kerst nacht | Violet | 6,78:1 | 5,75:1 |
| Kerst nacht | Blauw | 7,57:1 | 5,42:1 |
| Kerst nacht | Groen | 7,37:1 | 4,91:1 |
| Kerst nacht | Koraal | 7,77:1 | 5,62:1 |

Dit is een berekende controle van de accentcombinaties, geen volledige WCAG 2.2 AA-certificering van alle tekst, afbeeldingen en componenten. Daarvoor moeten alle schermen ook visueel en met automatische toegankelijkheidstests worden gecontroleerd.

## Gebruik

Gebruik waar mogelijk de `--lv-*` tokens in nieuwe componenten. Migreer bestaande losse waarden geleidelijk; verander niet in één keer alle pagina’s. De eerste gedeelde componenten die de tokens gebruiken zijn panelen, kaarten, knoppen, invoervelden, actieve navigatie, focusranden en voortgangsbalken.
