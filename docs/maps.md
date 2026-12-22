# Offline maps

**Status (2026-12-21):** built, not yet tried on a phone or with a real map file.

- **Places** (`src/app/places.tsx`): meeting places, shelters, water, routes and hazards, with distance, direction and a compass arrow from GPS alone. Personal, or shared with a group by its organizers (item kind `place`).
- **Adding a place** (`src/app/new-place.tsx`): move the downloaded map under a pin, or use where the phone is, or paste a map link.
- **Map** (`src/app/map.tsx`, `src/components/AreaMap.tsx`): MapLibre draws a downloaded map of the area with the places on top. The style is built on the phone (`src/lib/core/mapstyle.ts`, Protomaps basemap layers) and reads only files on the phone: one `.pmtiles` file for the area, and the letters for labels.

## Where map files live

A public bucket `maps` in the project's Supabase storage (in Canada). `maps/index.json` lists the areas; phones download the area's file and fonts once, on Wi-Fi if they can (`src/lib/maps.ts`). Downloads say nothing about the person: every phone fetches the same files.

To make or update an area's map, run `sh scripts/make-map.sh` on a computer with internet access (see the top of the script). It cuts the area out of the Protomaps daily OpenStreetMap build, fetches the fonts, uploads them, and updates `index.json` last, so phones only see a map once all of it is there. The Kootenays to zoom 14 is expected to be a few hundred MB at most; check the size the script prints.

## Licences

Map data © OpenStreetMap contributors (ODbL), shown under the map. Fonts: Noto Sans (SIL Open Font License). Style: Protomaps basemaps (BSD-3-Clause).
