# Resilient Networks

A calm, simple phone app that helps households and neighbourhoods get ready for emergencies, guides them through one when it happens, and helps them recover together. It is built to stay fully useful with **no internet at all**.

Built to be used anywhere. The first pilot is in the Kootenays, BC: Heddlestone, a co-housing community of about 60 people, then the Regional District of Central Kootenay or the City of Nelson. Kootenay-specific guidance (hazards, numbers, local support) is the first regional content pack in `src/content`.

- Product plan: see the project's "Kootenay Ready: product plan and pilot" doc (working name before Resilient Networks)
- Clickable prototype: see the project's "Kootenay Ready prototype"

## What's in the app

| Tab | What it does |
| --- | --- |
| **Prepare** | A guided path of 7 short steps (household, warnings, kit, plan, routes, FireSmart, your people). Answers personalise later steps. A trail-to-summit picture shows progress. |
| **My people** | Your resilience network (household, family, neighbours, local resources, people without smartphones), automatic check-in, **groups at any scale** (family to city or region) with per-group privacy (status, location, needs), **practice mode** where a group runs a scenario together (wildfire evacuation, earthquake, 3-day outage) with a live check-in roll and debrief, battery saver and voice settings, and the **Bring your neighbourhood together** organizer project (co-organizers, mapping, first get-together, check-in tree, skills and tools, pooled food and supplies, drills). |
| **EMERGENCY** | One button. One calm question at a time, never more than 4 answers, ending in a short checklist, your plan, and I'm safe / I need help. Optional voice guidance reads every screen aloud. |
| **Recover** | Recovery steps, a timestamped damage record with photos and a copyable claim summary, support resources, and reconnecting with your people. |
| **Ask** | A layered assistant: cloud AI when online, on-device AI later, and search of the saved guides always. |

## Design rules

1. Useful first. Light and quick rather than gamified.
2. Calm, confident and kind. Never more than 4 choices on a screen in an emergency.
3. Offline first. Everything needed in an emergency is on the phone.
4. Official information stays official: never invent or restate an evacuation order.
5. Private by default.

## Architecture

- **Expo (SDK 58) + Expo Router**, TypeScript. Routes live in `src/app/`.
- **On-device database** (`expo-sqlite`, `src/db`) is the source of truth.
- **Content as data** (`src/content`): prep steps, organizer steps, the emergency decision tree, recovery and support. The prep steps are general guidance; **region packs** (`src/content/regions.ts`) layer local wording, how-to notes, links and extra tasks on top (world, then province, then district). Any task can carry a how-to note and a link, shown from its info button. Emergency content must be reviewed by local emergency professionals before release.
- **Outbox** (`src/lib/outbox.ts`): every outgoing message is stored first, then sent by the first transport that works. Today: internet (when `EXPO_PUBLIC_SYNC_URL` is set). Planned: SMS hand-off and **phone-to-phone mesh** over Bluetooth LE / Wi-Fi Direct (needs a development build with a native module), later LoRa radios.
- **Assistant** (`src/lib/assistant.ts`): providers tried in order: cloud (our backend at `EXPO_PUBLIC_ASSISTANT_URL`, never a model key on the phone), **on-device model** (planned: Apple Foundation Models / Gemini Nano / open model), then offline guide search. The emergency flow never depends on the assistant.

## Regions

- Packs for general guidance, British Columbia and Central Kootenay ship inside the app, so a first launch works offline.
- On first launch the app asks where you are (pick from a list, or use location, which is only used on the phone) and downloads the newest pack when online. Packs are stored in the on-phone database.
- Newer versions and other regions come from the public, read-only `region_packs` table (no account needed). `npm run region-seed` writes `supabase/seed-regions.sql` from the bundled packs.
- "Follow my location" switches guidance when you travel. Answers are kept across regions. People can also download a region ahead of a trip.
- To add a region: add a pack in `src/content/regions.ts`, run `npm run check-content` and `npm run region-seed`, then run the seed SQL on the backend.

## Group sync (optional)

The app works fully without a server. Group sync uses Supabase; the schema is in `supabase/migrations`.

**Cloud (pilot):** the `resilient-networks` project in "rik's projects" (Canada). `cp .env.example .env` and the cloud values are already filled in. Anonymous sign-ins must be on (Authentication > Sign In / Providers).

**Local (development):** needs Docker Desktop.

```bash
npx supabase start        # first run downloads images; applies supabase/migrations
npx supabase status       # shows the local API URL and publishable key
```

Put the local URL in `.env` using your Mac's Wi-Fi IP (e.g. `http://192.168.1.20:54321`, find it with `ipconfig getifaddr en0`) so your phone can reach it, then restart `npx expo start`. Studio runs at http://localhost:54323. Change the schema with `npx supabase migration new <name>`, test locally, then `npx supabase link --project-ref pikrboawcutdgprcktaq && npx supabase db push` to update the cloud project.

In the app: **Share this group online** gives an invite code; others enter it under **Join a group**. Check-ins in the outbox go to the server whenever any connection exists. Row level security means people only see groups they belong to, and only what each member chose to share; members can change only their own sharing choices.

## Run it

```bash
npm install
npx expo start          # scan the QR code with Expo Go, or press i / a
npm run typecheck
npx expo lint
npm run check-content   # checks the emergency tree: links, max 4 answers, every path ends in actions
```

Native features coming later (mesh messaging, on-device AI) need a development build: `npx expo run:ios|android` or `npx eas-cli@latest build --profile development`.

## Next steps

The full roadmap is in [docs/implementation-plan.md](docs/implementation-plan.md).

- [x] Group sync backend (Supabase): groups, invite codes, per-member sharing, check-ins
- [x] Task how-to notes and links; region packs with first-launch choice and location switching
- [ ] Region content beyond the prep steps (emergency numbers, support resources, alerts), finer region boundaries, an admin page for editing packs
- [ ] Cloud assistant endpoint
- [ ] Group sync for the pilot community: invitations, shared member list, check-in tree, meeting scheduling, shared pantry inventory, practice runs where everyone's phone joins
- [ ] Check all guidance against PreparedBC, FireSmart BC and EmergencyInfoBC with local professionals
- [ ] Live status from other people's check-ins (today statuses are stored but only set locally)
- [ ] Offline maps of routes and muster points for the pilot area
- [ ] Official alert ingestion (cached, shown with its time)
- [ ] Mesh messaging prototype on real phones in low-signal valleys
- [ ] On-device AI provider
- [ ] Review of all emergency content with local professionals

## Licence

Copyright (C) 2026 Resilient Networks contributors.

This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License, version 3, as published by the Free Software Foundation. It comes with no warranty. See [LICENSE](LICENSE).

Built with Expo, React Native and other open source libraries, which keep their own licences.
