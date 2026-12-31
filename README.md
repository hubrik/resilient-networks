# Resilient Networks

A calm, simple phone app that helps households and neighbourhoods get ready for emergencies, guides them through one when it happens, and helps them recover together. It is built to stay fully useful with **no internet at all**.

Built to be used anywhere. The first pilot is in the Kootenays, BC: Heddlestone, a co-housing community of about 60 people, then the Regional District of Central Kootenay or the City of Nelson. Kootenay-specific guidance (hazards, numbers, local support) is the first regional content pack in `src/content`.

- Product plan: see the project's "Kootenay Ready: product plan and pilot" doc (working name before Resilient Networks)
- Clickable prototype: see the project's "Kootenay Ready prototype"

## What's in the app

| Tab | What it does |
| --- | --- |
| **Home** | The most important thing to do next, large, with up to three more below it. It works from the inside out: 7 short steps for one person (set up the app, warnings, your people, documents and cash, grab-and-go bag, supplies at home, two ways out), then at least one group each for family, circles (neighbourhood, relatives, friends, community) and town (`src/lib/core/levels.ts`), looking for one that exists before starting another. A 3D picture of rings around a person shows progress (`src/components/Rings.tsx`, made by `scripts/rings.py`). Tapping You, Family, Circles or Town lifts that ring and lists its numbered steps on the same screen (`src/components/RingSteps.tsx`). Then come setting up those groups, gaps in plans, practices and kit dates (`src/lib/core/next.ts`). "Not now" puts something off for two weeks. When there is nothing to do, it says so. Answers personalise later steps. Also **official alerts** for the region and **timed check-ins**. The gear opens **Settings**: a "What I'm sharing" page, notifications, app lock, battery saver, voice guidance, region, and an optional account with recovery kit, moving phones, export and delete. |
| **People** | Your resilience network, added one at a time from your contacts, with call and text; **connect two phones** in person; **groups at any scale** (family to city or region) by QR code, link, text, short code or poster; **roll call**, helpers, and members without a smartphone with a buddy; a shared household plan; **skills, needs and offers, a pantry, meetings and buddies**, **news** from organizers with "Got it", "I can help", replies and suggestions, **quick questions**, **meetings** with a ready plan, a choice of dates and a guide to running them that works offline, for each group; **practice mode** where a group or a home tries a scenario with its own plan and whoever is there (wildfire evacuation, a fire with no warning, lost child, earthquake, 3-day outage) with a live check-in roll and debrief, and **guided setup** with its own steps for a family, relatives, friends, a neighbourhood, a community, an organization, a city or a region, which organizers work through together, offline if need be, with a shared **to-do list**, a **yearly check**, a private **organizers' room**, **links** to a larger group (its news comes down, only totals go up) and a plan to print (co-organizers, mapping, local risks, first get-together, check-in tree, skills and tools, pooled food and supplies, practice). |
| **Plans** | In the menu. One plan for each scenario (wildfire, house fire, flood, earthquake, winter storm, extreme heat, lost child, cyber attack or long outage), for each group: family, neighbourhood, relatives and friends, community, organization, city or region. They come filled in (`src/content/plans.ts`) and name no one: homes and relatives share out jobs, the other groups fill roles when it happens (`src/content/plans-groups.ts`, `src/content/plans-hazards.ts`, `src/content/plans-weather.ts`). **Make it ours** changes one in three short pages: what is different here, which jobs and roles in which order (add, reword, leave out, or paste in a role card you already have), and what happens with only a few people. In a family anyone can change it, in every other group organizers can. The emergency guide's own steps cannot be changed. In an emergency, your home's jobs follow the guide's steps for what is happening now, and one tap moves to what comes next. Each plan shows when it was last practised, and a practice ends with the roles and jobs nobody had. **Check my plans** lists what is missing or not agreed yet (`src/lib/core/gaps.ts`); it runs on the phone and sends nothing. |
| **EMERGENCY** | One button. One calm question at a time, never more than 4 answers, ending in a short checklist, your plan, and I'm safe / I need help. Optional voice guidance reads every screen aloud. A **drive-out screen** for evacuations, and location sharing with groups where it was turned on. A **home screen widget** (and iPhone lock screen button) opens it with one tap; it needs an installed build, not Expo Go. |
| **Places** | Meeting places, shelters, water and hazards, from every group and your own, with distance, direction and a map that work with no signal. |
| **Toolkit** | **Ask**, a layered assistant: cloud AI when online, on-device AI later, and search of the saved guides always. **My records**: emergency cards (for the fridge, the wallet and the phone's own medical screen), a rescue sheet to send to people you choose, an "If I die" page, documents, home inventory and kit dates ([details](docs/vital-info.md)). They stay on the phone, apart from the rescue sheet. **Pets**: a photo and details of each one, to send to anyone, print, or show to a group. **After an emergency**: recovery steps, a timestamped damage record with photos and a copyable claim summary, support resources, and reconnecting with your people. Also timed check-ins with trip details, practice and a kids' corner. |

Pages open on top of these with a Back arrow, and the bottom bar stays in place. Only Emergency, practice, the drive-out screen and passing on check-ins cover it (`src/lib/nav.ts`).

## Design rules

1. Useful first. Light and quick rather than gamified.
2. Calm, confident and kind. Never more than 4 choices on a screen in an emergency.
3. Offline first. Everything needed in an emergency is on the phone.
4. Official information stays official: never invent or restate an evacuation order.
5. Private by default.

## Architecture

- **Expo (SDK 58) + Expo Router**, TypeScript. Routes live in `src/app/`.
- **On-device database** (`expo-sqlite`, `src/db`) is the source of truth.
- **Content as data** (`src/content`): prep steps, group setup steps (`setup*.ts`, with the kinds of group in `kinds.ts`), the emergency decision tree, recovery and support. The prep steps are general guidance; **region packs** (`src/content/regions.ts`) layer local wording, how-to notes, links and extra tasks on top (world, then province, then district). Any task can carry a how-to note and a link, shown from its info button. Emergency content must be reviewed by local emergency professionals before release.
- **Sync engine** (`src/lib/core`): end-to-end encrypted, with no React Native code in it, so the tests run the same code the app ships. See [docs/security.md](docs/security.md).
- **Outbox** (`src/lib/outbox.ts`): every check-in is stored first, then sent when any connection exists. Without data, the app opens a text to your key contacts, ready to send. Planned: **phone-to-phone mesh** over Bluetooth LE / Wi-Fi Direct, later LoRa radios.
- **Assistant** (`src/lib/assistant.ts`): providers tried in order: cloud (our backend at `EXPO_PUBLIC_ASSISTANT_URL`, never a model key on the phone), **on-device model** (planned: Apple Foundation Models / Gemini Nano / open model), then offline guide search. The emergency flow never depends on the assistant.

## Regions

- Packs for general guidance, British Columbia and Central Kootenay ship inside the app, so a first launch works offline.
- On first launch the app asks where you are (pick from a list, or use location, which is only used on the phone) and downloads the newest pack when online. Packs are stored in the on-phone database.
- Newer versions and other regions come from the public, read-only `region_packs` table (no account needed). `npm run region-seed` writes `supabase/seed-regions.sql` from the bundled packs.
- "Follow my location" switches guidance when you travel. Answers are kept across regions. People can also download a region ahead of a trip.
- To add a region: add a pack in `src/content/regions.ts`, run `npm run check-content` and `npm run region-seed`, then run the seed SQL on the backend.

## Group sync (optional)

The app works fully without a server. Group sync uses Supabase: the schema is in `supabase/migrations` and the notification sender in `supabase/functions/notify`. Everything people share is encrypted on their phones first.

**Local (development):** needs Docker Desktop.

```bash
npx -y supabase@latest start    # applies supabase/migrations. Use version 3 or later: older ones ignore config.jsonc
npx -y supabase@latest status   # shows the local API URL and publishable key
npm run test:server             # simulated phones against the local server
```

Put the local URL in `.env` using your Mac's Wi-Fi IP (find it with `ipconfig getifaddr en0`) so your phone can reach it, then restart `npx expo start`.

**Cloud (pilot):** the `resilient-networks` project in "rik's projects" (Canada). `cp .env.example .env` has its values. To bring it up to date, in this order:

1. **Read the migration first.** `20261221033048_encrypted_groups_and_invites.sql` deletes the unencrypted check-ins, display names and invite codes. Older copies of the app stop syncing.
2. `npx -y supabase@latest link --project-ref pikrboawcutdgprcktaq`, then `npx -y supabase@latest db push`.
3. `npx -y supabase@latest functions deploy notify`.
4. In the dashboard: turn on anonymous sign-ins; raise the anonymous sign-in rate limit to 300 an hour (a whole meeting shares one Wi-Fi address); paste `supabase/templates/code.html` into the "Magic link" and "Change email address" templates; and set up your own email (SMTP) sender.

## Online assistant (optional)

Without it, Ask searches the guides on the phone. With it, people who turn it on get answers written by Claude from those same guides. Each question costs money, so there are daily limits.

1. Put an Anthropic API key in the server's secrets: `npx -y supabase@latest secrets set ANTHROPIC_API_KEY=...`. Optional: `ASSISTANT_PER_PERSON` (default 30 a day) and `ASSISTANT_PER_DAY` (default 1000 a day for everyone).
2. `npx -y supabase@latest functions deploy ask`.
3. Build the app with `EXPO_PUBLIC_ASSISTANT_URL=https://<project>.supabase.co/functions/v1`.
4. Before anyone relies on it, ask it 50 or so real questions and have a local emergency professional read the answers.

After changing the guides, run `npm run assistant-guides` and deploy again. A test fails if you forget.

## Test builds

Encryption, notifications and the app lock need an installed build. Expo Go still runs the app, but its storage is not encrypted.

```bash
npx eas-cli@latest init                                     # once: creates the project id that notifications need
npx eas-cli@latest build --profile development              # with the developer tools
npx eas-cli@latest build --profile preview                  # for testers
npx eas-cli@latest build --profile production --auto-submit # TestFlight and Play internal testing
```

The server address and publishable key are in `eas.json`. They are not secrets: they ship inside the app. These need Apple and Google developer accounts. To let invitation links open from any text message, host a page with app links on your own domain and set `EXPO_PUBLIC_INVITE_URL`; until then invitations also include a short code to type.

## Tell people about a new version

Phones look at the public `app_releases` table when the app opens, at most every six hours. If it has a higher build number than theirs, a notice with an **Update** button shows on the main screens, and in Settings. "Not now" hides the notice for two weeks, or until the next version.

Change the row only once everyone can install the build (for TestFlight, after Apple approves it for outside testers):

```sql
insert into app_releases (platform, build, url, note)
values ('ios', 9, 'itms-beta://beta.itunes.apple.com/v1/app/6851782129', 'What is new, in a few words')
on conflict (platform) do update set build = excluded.build, url = excluded.url, note = excluded.note, updated_at = now();
```

`url` must be a TestFlight, App Store or Google Play address (`src/lib/core/update.ts`); anything else is ignored. Once the app is in the App Store, change it to the App Store address. Copies of the app older than this feature show nothing.

## Run it

```bash
npm install
npx expo start          # scan the QR code with Expo Go, or press i / a
npm run typecheck
npx expo lint
npm run check-content   # checks the emergency tree: links, max 4 answers, every path ends in actions
npm test                # encryption, backup, phone transfer, database upgrades, colours and the assistant's safety rules
```

## Next steps

The full roadmap is in [docs/implementation-plan.md](docs/implementation-plan.md).

- [x] Phase 1, built and tested on simulated phones: welcome flow, encrypted storage and check-ins, contacts, invitations, notifications, text fallback, roll call, household sharing, optional account and recovery, privacy pages, [launch kit](docs/launch-kit)
- [ ] Phase 1, still to do: update the cloud project, make test builds, try it on real phones, independent security review
- [x] Task how-to notes and links; region packs with first-launch choice and location switching
- [ ] Region content beyond the prep steps (emergency numbers, support resources, alerts), finer region boundaries, an admin page for editing packs
- [x] Online assistant endpoint: `supabase/functions/ask`, with its safety rules in `rules.ts`. Tried only with a stand-in for the AI
- [ ] Turn it on: see "Online assistant"
- [x] Phases 2 and 3, the parts that need no outside service: see section 11b of the plan
- [x] Practice runs where everyone's phone joins
- [ ] Check all guidance against PreparedBC, FireSmart BC and EmergencyInfoBC with local professionals
- [ ] Offline maps of routes and muster points for the pilot area
- [ ] Alert feeds beyond BC and Environment Canada
- [ ] Mesh messaging prototype on real phones in low-signal valleys
- [ ] On-device AI provider
- [ ] Review of all emergency content with local professionals

## Licence

Copyright (C) 2026 Resilient Networks contributors.

This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License, version 3, as published by the Free Software Foundation. It comes with no warranty. See [LICENSE](LICENSE).

Built with Expo, React Native and other open source libraries, which keep their own licences.
