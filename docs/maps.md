# Offline maps

**Status (2026-12-22):** the Kootenays map is uploaded and downloads to an iPhone. Drawing it is still to be confirmed on a phone.

- **Places** (`src/app/places.tsx`): meeting places, shelters, water, routes and hazards, with distance, direction and a compass arrow from GPS alone. Personal, or shared with a group by its organizers (item kind `place`).
- **Everyday places** (`src/lib/core/places.ts`): home, work, school or daycare, and the home of someone you look after. They stay on this phone unless shared with a family group; the app refuses to send them to any other kind of group. Official alerts are checked against them (`src/lib/core/alerts.ts`): "An Evacuation Order covers your home" shows on Home, in Official alerts and on the wildfire question, also when the person is away. Within 500 m of an Order's outline counts, because the outlines arrive simplified. The check runs only while the app is open.
- **Where someone is** (`src/lib/core/where.ts`): at home within 150 m, close within 2 km, otherwise away. These are starting values, to be tried on real phones. With no saved home, or an old or rough position, the app asks instead. The wildfire steps for each are in `src/content/where.ts`.
- **Where to go** (`src/lib/core/goto.ts`): one choice for Emergency, the drive screen and the "I'm safe" text. Near home first, then farther away, then the closest saved shelter; when leaving the area (wildfire, tsunami) nothing near home is offered. A place is passed over when an Evacuation Order on the phone covers it, when it is marked as a danger, or when it is marked as not suited to what is happening. If nothing is left, it says to follow the route officials give. Words in the household plan are matched to a saved place by name, so a place that is only words can be checked against the home, not on its own. Meeting places and shelters say what they are good for (`src/components/PlaceFit.tsx`).
- **Adding a place** (`src/app/new-place.tsx`): move the downloaded map under a pin, or use where the phone is, or paste a map link.
- **Moving a place** (`src/app/move-place.tsx`): "Edit location" on a place's page opens the same step (`src/components/WhereIsIt.tsx`), close in on where the place is now. It says how far the place moves before saving. In a group only organizers can do this, and nobody is alerted.
- **Map** (`src/app/map.tsx`, `src/components/AreaMap.tsx`): MapLibre draws a downloaded map of the area with the places on top. The style is built on the phone (`src/lib/core/mapstyle.ts`, Protomaps basemap layers) and reads only files on the phone: one `.pmtiles` file for the area, and the letters for labels.

## Where map files live

A public bucket `maps` in the project's Supabase storage (in Canada). `maps/index.json` lists the areas; phones download the area's file and fonts once, on Wi-Fi if they can (`src/lib/maps.ts`). Downloads say nothing about the person: every phone fetches the same files. The phone saves which maps it has, not where they are: iOS gives the app a new folder path with each install or update, so `getMapPacks` works the path out every time.

Letters come in files of 256. If one is missing, MapLibre draws no names at all in that tile, so the app fills the gaps with blank files and only the unknown letters are left out. Add ranges to `scripts/make-map.sh` to have them drawn.

To make or update an area's map, run `sh scripts/make-map.sh` on a computer with internet access (see the top of the script). It cuts the area out of the Protomaps daily OpenStreetMap build, fetches the fonts, uploads them, and updates `index.json` last, so phones only see a map once all of it is there. The Kootenays to zoom 14 is expected to be a few hundred MB at most; check the size the script prints.

## Licences

Map data © OpenStreetMap contributors (ODbL), shown under the map. Fonts: Noto Sans (SIL Open Font License). Style: Protomaps basemaps (BSD-3-Clause).
