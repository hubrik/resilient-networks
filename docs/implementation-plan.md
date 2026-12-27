# Resilient Networks: implementation plan

Dec 20, 2026

**The short version.** The app already works on one phone and has a first version of group sync. This plan takes it to a full product in five phases: (1) a Heddlestone pilot where people can join, add their people from their contacts and reach each other; (2) emergency-grade features such as offline maps, official alerts and text-message fallback; (3) community organizing tools; (4) phone-to-phone messaging and on-device AI; (5) scaling to other regions with community-controlled data. Three rules hold throughout: the phone is the source of truth and everything important works offline; sensitive data is encrypted so that not even our own servers can read it; and each community owns its data and can take it elsewhere.

**Decisions I need from you** are listed at the end. Open source is decided (yes, 2026-12-20; AGPL-3.0). The biggest one left is how soon to pay for a security review.

## 1. Where we are today

Built and in the repo (`hubrik/resilient-networks`):

- Guided preparation path (7 steps), saved on the phone.
- One-button Emergency flow with a decision tree, voice guidance, battery saver and practice mode.
- My people: personal network, groups at any size, per-group privacy switches, people without smartphones.
- Guided setup for six kinds of group (a neighbourhood has 8 steps, including pooled food and supplies), shared by the group's organizers, with a to-do list.
- Recover: steps, damage record with photos, support resources, reconnect.
- Ask: assistant that searches guides saved on the phone, with slots for cloud and on-device AI.
- Outbox that stores every message first and sends when a connection exists.
- First group sync on Supabase (Canada): share a group, join by code, check-ins reach the group.

Not yet built: real accounts, contact import, invitations by link or QR code, notifications, end-to-end encryption, maps, alerts, location sharing, shared group tools, mesh messaging, on-device and cloud AI, test builds for other people.

## 2. Principles that shape every feature

1. **Offline first.** Every feature is designed for no connection first, then improved when a connection exists. If a feature cannot work offline, the app says so plainly and offers the offline alternative.
2. **Private by default, shared by choice.** Nothing leaves the phone until the person chooses a group to share it with, and they can see and change exactly what each group sees.
3. **We cannot read what we do not need to read.** Check-ins, locations, needs, notes about who needs help, and household plans are encrypted on the phone so the server only stores scrambled data.
4. **Collect the minimum.** No address book uploads, no advertising or tracking code, no location history. Usage statistics are off unless a person opts in, and are anonymous.
5. **Communities own their data.** A group can export everything, delete everything, or move to its own server. Data is stored in Canada for Canadian groups.
6. **Calm and simple.** Never more than 4 choices on an emergency screen. New features must not add clutter to the Emergency flow.
7. **Works for everyone.** People without smartphones, people with low vision or limited dexterity, and people who do not read English well are part of the design, not an afterthought.

## 3. Accounts and identity (optional account)

**Goal:** a person can use the whole app with no account, and add one only when it helps them.

**How it works**

- **First launch:** no sign-up screen. The phone quietly creates a secure identity (a pair of cryptographic keys kept in the phone’s secure storage). The person types a first name and that is all.
- **Three levels, each optional:**
  1. *On this phone only.* Everything works; nothing is on any server.
  2. *Connected, no account.* When they join or share a group, the phone signs in anonymously using its identity. Others see only the name they chose. This is what the app does today.
  3. *Account.* They add an email or phone number, or a passkey (Face ID or fingerprint sign-in). Benefits: recover their data on a new phone, use a second device, and let friends find them by invitation.
- **Recovery without us holding the keys:** when someone creates an account, the app offers a recovery kit: a printable page with a QR code and 12 words. A person can also name two trusted contacts who can together help restore access. Lose the phone and the kit, and group data can be restored from the group, but private notes cannot. The app explains this in one plain sentence.
- **Moving to a new phone:** scan a QR code from the old phone, phone to phone, no internet needed.
- **Leaving:** “Delete my account and data” removes server data immediately and is available offline (it completes when a connection returns). “Export my data” produces a readable file.

**Build notes**

- Supabase Auth: anonymous users upgraded in place to email or phone one-time codes, plus passkeys. Keys in `expo-secure-store`. Identity keys generated with a vetted library (libsodium).
- App Store rule: because accounts can be created in the app, in-app account deletion is required. Covered above.
- Children: accounts are for adults; children are listed as household members on a parent’s phone.

## 4. Contacts from your phone

**Goal:** adding your people takes seconds, without your address book ever leaving your phone.

- **Pick, don’t upload.** The app uses the phone’s own contact picker, so it only receives the people you tap. On iPhone the system picker needs no contacts permission at all. Permission is asked for only when someone taps "Contact info" on a person's page, to find and open that person's card on the phone. Nothing is sent to a server; the chosen names and numbers are stored on the phone.
- **Suggested people.** After picking, the app suggests roles: household, out-of-area contact, neighbour, someone you check on.
- **No “find friends” matching in the pilot.** Apps that upload phone numbers (even scrambled) to find who else uses the app expose people’s contacts, because phone numbers are easy to unscramble. Instead, connection happens through invitations (next section). We can revisit a privacy-safe version later if people ask for it.
- **Works without the app on the other side.** A contact who never installs the app is still useful: their number is on your plan, one tap calls or texts them, and they can receive your “I’m safe” by text message.
- **Keeps itself current.** Optional reminder twice a year: “Are these still the right people and numbers?”

**Build notes:** `expo-contacts` (picker mode), `expo-sms` and `tel:` links. Stored in the on-phone database, encrypted.

## 5. Inviting people into your network

**Goal:** inviting is quick in person and at a distance, works without internet when you are together, and cannot be abused.

**Ways to invite**

1. **In person, by QR code (works offline).** One phone shows a code, the other scans it. The two phones exchange identities directly, which also proves each is talking to the right person. Ideal at a Heddlestone meeting: project one code and everyone scans.
2. **By link.** Send through text, email or any messaging app. The link opens the app (or the store if it isn’t installed) and shows who invited you and to what.
3. **By text message** to contacts you picked, with a message you can edit before sending. The app never sends texts without you seeing them.
4. **By short code** read aloud or printed on a poster, for community events. This exists today.

**Kinds of connection**

- **Person to person** (“be in my network”): each side chooses what the other sees.
- **Group** (family, street, Heddlestone, region): joining shows the group’s purpose, who runs it and what members can see, before you accept.

**Safety**

- Invitations expire (7 days by default) and can be single-use. Organizers can cancel them.
- Larger groups can require organizer approval. Regional groups are broadcast-only by default: members receive information but do not see each other.
- You can leave a group, remove someone, or block someone at any time. Removing a person changes the group’s encryption key so they cannot read anything new.
- Limits on how many invitations and join attempts are allowed, to stop guessing codes.

**For people without a smartphone:** an organizer or family member adds them as a “paper member” with a printed plan card, a buddy who checks on them in person, and optionally a phone number for text or voice check-ins.

## 6. Check-ins, notifications and location

- **Push notifications** when someone in your network checks in or asks for help (critical-level sound for “I need help”, with the person’s permission). Notification text is generic (“A member of Heddlestone checked in”) so details never pass through Apple’s or Google’s servers in readable form; the app fetches and decrypts the details.
- **Text-message fallback.** If there is cell service but no data, “I’m safe” and “I need help” go by text to your key contacts. This also reaches people who do not have the app.
- **Timed check-in.** “If I haven’t checked in by 6 pm, tell my people.” Useful for evacuation drives, backcountry travel and people living alone.
- **Are you okay? prompts.** When an official alert covers your saved area, the app asks once. One tap answers for all your groups.
- **Roll call for organizers.** Start a roll call for a group; see who is safe, who needs help and who has not answered; assign a neighbour to check in person.
- **Location, only on your terms.** Shared only during an emergency or a timed check-in, only with groups where you turned it on, at the precision you choose (exact, or neighbourhood). It stops automatically when you close the emergency and is deleted from the server after 72 hours.

**Build notes:** `expo-notifications`, `expo-location`, `expo-task-manager` for timed check-ins, an edge function to fan out notifications. Critical alerts on iPhone need Apple’s approval, which takes time, so apply early.

## 7. Privacy and security design

**Encryption**

- **On the phone:** the database is encrypted (SQLCipher, supported by `expo-sqlite`), with the key in the phone’s secure hardware. Optional app lock with Face ID or fingerprint for sensitive sections. The Emergency button never requires unlocking.
- **Between people:** check-ins, locations, needs, vulnerability notes and shared plans are encrypted on the sender’s phone and decrypted on the recipients’ phones. Small groups use a shared group key that changes whenever someone leaves. This uses a well-tested open standard (libsodium for the pilot; the MLS group messaging standard is the upgrade path for large groups).
- **What the server can see:** which accounts belong to which group, and when messages were sent. Not their contents. Group names are encrypted where practical.
- **Verification:** people who connected in person by QR code show as “verified”. For others, a simple compare-the-emoji check is available.

**Protecting people at risk**

- Notes about who needs help are entered only with the person’s consent, visible only to organizers and that person’s buddy, and never to regional groups.
- A person fleeing an unsafe home can hide or leave groups quickly; removed members are not notified in a way that reveals location.
- No public profiles, no search for people by name or number.

**Operations**

- Row-level access rules on every table (in place today), tested automatically on every change (`.github/workflows/checks.yml`).
- No third-party advertising or analytics code. Crash reports are opt-in and scrubbed of personal data.
- A written threat model (lost phone, curious organizer, abusive ex-partner, server breach, fake alerts, government request) reviewed each phase.
- An independent security review before the app goes beyond Heddlestone, and a public page describing what we store and how to report a problem.
- A plain-language privacy notice inside the app, two short screens, not a legal wall.

## 8. Data sovereignty

- **Where data lives:** Canadian groups are stored in Canada (the current Supabase project is in the Canada Central region). The app is built so another region or country can be served from its own location.
- **Canadian law:** design for BC’s Personal Information Protection Act and federal PIPEDA from the start: clear consent, purpose limits, access and deletion on request, breach notification.
- **Community ownership:** each group has named stewards. They can export all group data in an open format, delete it, set how long it is kept, and see a log of administrator actions.
- **Indigenous data sovereignty:** for First Nations communities, follow the OCAP principles (ownership, control, access, possession). In practice: the Nation holds the encryption keys, can host its own server, and decides whether any data is shared with regional districts. This should be co-designed with interested Nations, not assumed.
- **Run your own server:** the backend is built on open-source parts (Supabase is open source and can be self-hosted), so a municipality, regional district or Nation can host its own. The app lets a group point to its home server.
- **No lock-in and no single point of failure:** because phones hold the data, a server outage, a company failure or a cyber attack on the cloud does not stop the app from working. Phones can re-seed a new server.
- **Open source (recommended):** publishing the code lets communities and security researchers verify the privacy claims, and makes self-hosting credible. Suggested licence: AGPL for the server and app, with content packs under Creative Commons.
- **Governance:** a simple data charter stating what will never be done (selling data, advertising, sharing with insurers or law enforcement without a court order and notice to the group).

## 9. Features that would make the app better

**Friendlier and more fun (without becoming a game)**

- **Two-minute wins.** Every session offers one thing that can be finished right now. Progress is visible immediately.
- **A welcome that takes 60 seconds:** name, where you live (neighbourhood level), who’s in your household. Then straight to the first win.
- **Seasonal check-ups.** Gentle reminders in spring (freshet, kit refresh), early summer (wildfire, FireSmart) and fall (winter storms). One notification each, never nagging.
- **Do it together.** Household members share one plan and kit list; each sees what the others have done. Groups see a shared trail to the summit (“Heddlestone is 62% ready”) with no ranking of individuals.
- **Small celebrations:** a short animation and a kind sentence when a step is done. Group milestones suggest a real-world celebration, such as a potluck.
- **Home screen widget and lock-screen shortcut** for the Emergency button and readiness.
- **Kids’ corner:** a short, friendly activity so children know the meeting place and what goes in their own bag.

**More effective**

- **Offline maps** of your area with your routes, meeting places, reception centres, water sources and hazards, downloaded in advance.
- **Official alerts** (regional district, EmergencyInfoBC, BC Wildfire Service, Environment Canada) saved on the phone with their time and source, shown unchanged.
- **Emergency card on the lock screen** and a printable wallet card: contacts, medications, allergies, meeting place. Readable by a first responder without unlocking.
- **Document safe:** encrypted photos of ID, insurance policies, prescriptions and pet records, available offline.
- **Home inventory for insurance:** a guided room-by-room video or photo walk-through, stored encrypted, done before anything happens.
- **Kit keeper:** tracks expiry dates for food, water, medication and batteries, and reminds you.
- **Evacuation mode:** a single screen for the drive: route, fuel reminder, who is with you, check-in at arrival.
- **Shared resources for groups:** skills and equipment list, shared pantry inventory with rotation dates, meeting scheduler with agendas from the organizer steps, check-in tree drawn automatically.
- **Needs and offers board** within a group, working phone to phone when offline.
- **Buddy matching** for people with no local network, opt-in on both sides, through an organizer.
- **After-action notes:** after a drill or real event, three questions that feed improvements back into each household’s path.
- **Local content packs:** hazards, phone numbers, radio stations and support programs specific to a region, reviewed by local emergency staff, updated without an app release.

**More accessible**

- Large text, high contrast, full screen-reader support, and voice guidance throughout.
- Languages: start with English and French; add languages spoken locally. Plain-language level checked for every screen.
- Works on older and low-cost phones; small download; low battery and data use.
- Paper and text-message paths for people without smartphones.

**More secure and trustworthy**

- Everything in section 7, plus: a visible “what I’m sharing right now” page, a privacy check-up once a year, and warnings that are impossible to fake inside the app (only signed official sources can post alerts; organizers’ messages are clearly labelled as coming from the organizer).

## 10. Roadmap

| Phase | Outcome | Main work | Rough size |
| --- | --- | --- | --- |
| 0. Now | Rik tests on his phone | Done so far: task how-to notes and links, region packs (general, BC, Central Kootenay) with first-launch choice, download and location switching. Fix issues from testing; turn on anonymous sign-ins; test builds through TestFlight and Play internal testing | 1 week |
| 1. Heddlestone pilot | 60 residents join, add their people and reach each other | Welcome flow; optional account and recovery; contact picker; invitations by QR, link, text and code; notifications; text fallback; roll call; household sharing; encryption of local data and check-ins; privacy notice; data export and delete | 5 to 7 weeks |
| 2. Emergency-grade | Trustworthy in a real event | Offline maps; official alerts; location sharing; timed check-ins; evacuation mode; emergency card; document safe; multi-phone practice drills; accessibility pass; French; content review with local emergency staff | 6 to 8 weeks |
| 3. Community tools | Groups organize themselves | Skills and equipment; shared pantry; meetings; needs and offers; buddy matching; organizer dashboard (web); paper and text members; seasonal check-ups; kit keeper; home inventory | 6 to 8 weeks |
| 4. Resilient tech | Works with networks down for days | Phone-to-phone messaging over Bluetooth and Wi-Fi; field tests in low-signal valleys; on-device AI; cloud AI assistant with safety rules; optional LoRa radio support | 8 to 12 weeks, research-heavy |
| 5. Scale | Region, city and beyond | More regional content packs, finer boundaries and an admin console for editing them; broadcast groups for regional districts; self-hosting kit; independent security review; governance and data charter; open-source release; funding and partnerships | ongoing |

Sizes assume one focused developer working with me, and are estimates, not commitments. Phase 4 can begin in parallel with phase 2 as a research track, because it carries the most technical risk.

## 11. Phase 1 in detail (the next build)

**Status (2026-12-20):** items 2 to 13 are built, with automated tests for the encryption, sync, backup and account parts. Item 1 is configured (`eas.json`) and waits for developer accounts. Not yet done: updating the cloud project, trying it on real phones, and the pilot itself. Phone-number and passkey accounts are not built; the account is email only until decision 5 is made. How the encryption works and its limits: [security.md](security.md).

In build order, each item shippable on its own:

1. **Test builds.** EAS development and preview builds; TestFlight and Play internal testing. Needs your Apple and Google developer accounts.
2. **Welcome flow.** Name, neighbourhood, household; first two-minute win.
3. **Identity and encrypted storage.** Device identity keys; encrypted database; optional app lock.
4. **Contact picker.** Add people from contacts; roles; call and text shortcuts.
5. **Invitations.** QR in person (offline), links that open the app, text invitations, expiry and cancellation; person-to-person connections.
6. **Encrypted check-ins.** Group keys; check-ins and plans encrypted between phones; key change when someone leaves.
7. **Notifications.** Check-in and help alerts; generic notification text.
8. **Text-message fallback** for I’m safe and I need help.
9. **Roll call and group status** for organizers; paper members with buddies.
10. **Household sharing** of the plan and kit list.
11. **Optional account.** Email, phone or passkey; recovery kit; new-phone transfer; export and delete.
12. **Privacy notice and “what I’m sharing” page.**
13. **Heddlestone launch kit.** A one-page guide, a poster with the group QR code, and a 45-minute first-meeting agenda ending in a wildfire practice drill.

**Definition of done for the pilot:** 40 of 60 residents joined; each has at least 3 people in their network; one full practice drill run with phones in airplane mode for part of it; no check-in content readable on the server; feedback gathered from at least 15 residents.

## 11b. Phases 2 and 3: what is already built

**Status (2026-12-20).** Built ahead of the pilot, with automated tests for the sync, alerts and reminder logic. Tried on simulated iPhones and an Android emulator, not yet on a real phone.

| Built | Not built, and why |
| --- | --- |
| **Phase 2:** official alerts (BC evacuation orders and alerts, Environment Canada); location sharing; timed check-ins; evacuation screen; emergency card with a printable wallet card; document safe; practice drills on everyone's phones; what we learned; accessibility fixes (readable colours in light and dark mode, checked by a test; labels for screen readers; Emergency fits the largest text size) | Offline maps (needs a place to host map packs); French (safety wording needs a human translator, decision 6); content review (decision 7); independent accessibility testing with people who use screen readers; evacuation orders for other provinces (weather warnings already cover all of Canada; orders need a region pack and a confirmed official feed for each province) |
| **Phase 3:** skills and equipment; shared pantry; meetings with agendas; needs and offers; buddy matching; automatic check-in tree; kit dates; seasonal check-ups; home inventory; group readiness; kids' corner; Emergency button for the home screen and the iPhone lock screen (it does not show readiness, which would mean keeping personal data outside the encrypted database) | Organizer dashboard on the web (a website that could read the encrypted groups needs its own security design); text messages for people without smartphones (needs a paid text service) |
| **Phase 4:** the online assistant's server code and safety rules, tried only with a stand-in for the AI | An AI account and key to turn it on; phone-to-phone messaging (needs real phones and field tests, decision 8); on-device AI; radio |
| **Phase 5:** messages from organizers, including in regional groups; a log of what organizers did, which every member can see; export of what a group shares; [self-hosting guide](self-hosting.md); [draft data charter](data-charter.md); [threat model](security.md#threat-model) | An admin console for content; choosing a server inside the app (a person's groups could then be on several servers, each with its own account; for now a community builds its own copy of the app); named stewards, deleting a whole group and how long things are kept (who may decide this is a governance question, decision 2); adopting the charter (decision 2); the security review (decision 4); more regions |

Two choices differ from section 12. Alerts come straight from the agencies instead of through a server that signs them. The shared lists use the same per-record sync as everything else, so no extra library was needed.

## 12. Technical choices

- **App:** Expo (React Native), TypeScript, Expo Router. Moves from Expo Go to development builds in phase 0, which is required for encryption, notifications and later Bluetooth.
- **On-phone data:** SQLite with SQLCipher encryption; versioned migrations.
- **Sync:** today, simple outbox to Supabase. In phase 1, add a pull-side sync with per-record versions so edits made offline on several phones merge predictably. Evaluate PowerSync or a CRDT library (Automerge or Yjs) for shared documents like the pantry list.
- **Backend:** Supabase in Canada (Postgres, Auth, Edge Functions, Realtime). Encrypted payloads stored as opaque data. Self-hostable.
- **Crypto:** libsodium; group keys per group with rotation; MLS as the path for very large groups.
- **Maps:** MapLibre with downloadable vector map packs (OpenStreetMap data), hosted in Canada.
- **Alerts:** a small server process that reads official public feeds, signs them, and delivers them; phones verify the signature.
- **Phone to phone:** Bluetooth Low Energy and Wi-Fi Direct through a native module; evaluate existing open-source mesh libraries before writing our own; store-and-forward with the existing outbox.
- **AI:** cloud assistant behind our own endpoint with strict rules (never restate orders, always cite, route danger to 911), sending no personal data by default; on-device models where phones support them; guide search always.
- **Quality:** automated tests for the decision tree, access rules and encryption; a test plan for airplane mode and low battery; accessibility checks; staged rollouts.

## 13. Risks and how we handle them

- **Wrong or outdated safety guidance.** Every content pack is reviewed by local emergency professionals and carries a review date; the app shows the source.
- **False sense of security.** The app states clearly that it does not replace 911 or official alerts, and practice drills show people what it can and cannot do.
- **Phone-to-phone messaging is hard,** especially on iPhones in the background. Start research early, test in the field, and keep text-message fallback and paper plans as the dependable layers.
- **Encryption makes recovery harder.** Recovery kits, trusted contacts and group re-sync reduce this; the trade-off is explained up front.
- **Organizer burnout.** Co-organizers are step one of the organizer path; tools favour small, shared tasks.
- **Misuse** (stalking, harassment, fake alerts). No people search, mutual consent for connections, quick leave and block, signed alerts, limits on invitations.
- **Cost and sustainability.** Pilot runs on free tiers. Beyond that: grants (disaster resilience, climate adaptation), regional district partnerships, and a non-profit or co-operative home for the project.
- **App store approval** for critical alerts and background features. Apply early with a clear public-safety case.

## 14. Decisions needed from you

1. **Open source: decided, yes** (2026-12-20), under AGPL-3.0. Still to choose: the copyright holder name (currently "Resilient Networks contributors").
2. **Who owns and governs it?** A non-profit, a co-operative, or under CanAdapt or EarthNet? This affects grants, the privacy notice and the app store listing.
3. **Developer accounts:** Apple ($99 a year) and Google ($25 once), ideally in the organization’s name.
4. **Security review:** budget for an independent review before expanding beyond Heddlestone.
5. **Account options for the pilot:** email only, or email plus phone number? Phone numbers are convenient but cost a little per text.
6. **Languages for the pilot:** English only, or English and French?
7. **Local reviewers:** who at the regional district, the City of Nelson, or local fire services could review the emergency content?
8. **Start phase 4 research now?** I suggest a small parallel track on phone-to-phone messaging, since you named it as important.
