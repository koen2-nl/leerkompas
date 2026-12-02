# Leervo

**Leren op jouw manier.**

Website: [https://leervo.nl](https://leervo.nl)

Leervo is een Nederlandstalige leeromgeving met persoonlijke vakken, flashcards, leeslessen, planning en ontspannende pauzepuzzels.

## Lokaal starten

```bash
npm install
npm run dev
```

Maak een productiebuild met:

```bash
npm run build
```

## Wat zit erin?

- Overzicht met je volgende stap en je leerdoel.
- Persoonlijke lesbibliotheek en openbare leeslessen.
- Leeslessen met uitleg en voorbeelden. De website toont geen vaste oefenvragen of Quiz Rush-vragen.
- Persoonlijke flashcards die je zelf toevoegt of importeert via CSV.
- Woordenlijsten maken vanuit tekst, Word-bestanden of foto's.
- Planning en voortgang.
- Een aparte pauzepagina met Sudoku, Memory en het Woord van de dag.
- Dag-, nacht- en Kerstweergave en vier accentkleuren.
- Desktopnavigatie en mobiele onderbalk.

Persoonlijke flashcards blijven vraag-en-antwoordkaarten die je zelf beheert. De pauzepuzzels zijn ontspanningsspellen en geen lesquizzen.

## Accounts en synchronisatie

Leervo gebruikt Supabase voor aanmelden, profielgegevens en het synchroniseren van persoonlijke leerdata. Configureer daarvoor deze omgevingsvariabelen:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY` (de publieke anon-/publishable key)

Kopieer `.env.example` naar `.env.local` voor lokaal gebruik. Stel de publieke site-URL en redirect-URL's in bij Supabase Authentication. Gebruik nooit de `service_role`-sleutel in de frontend, repository of Vercel-clientvariabelen.

Zie [docs/PROJECT.md](docs/PROJECT.md) voor de projectarchitectuur en installatie.

## Lokale opslag

Thema-instellingen, voorkeuren, persoonlijke woordenlijsten en bepaalde spelvoortgang worden in de browser bewaard. Persoonlijke vakken, flashcards, planning en leerdata worden bij een ingelogd account via de bestaande Supabase-synchronisatie bewaard.

## Reviewmodus

De reviewmodus uit PR #59 is bedoeld voor een afzonderlijke previewbranch. De productie-entrypoint in `src/main.jsx` start de normale `AuthGate`; voeg de reviewstub niet toe aan de productiebuild.

## Technologie

React 18, Vite 6, Supabase JS, Lucide React, Mammoth en Tesseract.js.