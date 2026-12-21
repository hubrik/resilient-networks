# Phone-to-phone messaging: design

Phase 4 of the [plan](implementation-plan.md). Draft for review. **Nothing here has been tried on real phones yet.**

**Status (2026-12-21):** step 1 is built: the relay store, the exchange protocol and the QR fallback (Emergency, then "No signal: pass it on by phone"), with tests in `tests/relay.test.ts`. Step 2, Bluetooth, is written but not yet tried on real phones: framing and the exchange in `src/lib/core/nearby.ts` (tested in `tests/nearby.test.ts`), the radio in `src/lib/bluetooth.tsx` using munim-bluetooth. It is off until the person turns on "Pass check-ins by Bluetooth" in Sharing, and then runs only while the app is open and there is no signal, or Emergency is open. It looks for 10 seconds every minute (every 3 minutes in battery saver) and tries each phone at most once every 2 minutes. Envelopes go over in batches of about 8 KB, each kept as it lands, so a dropped link loses little and the next meeting sends the rest. A swap ends after 20 seconds with nothing moving, or 3 minutes in all.

## Goal

When the internet and the cell network are both down, phones near each other still pass on check-ins ("I'm safe", "I need help"), timed check-ins, roll calls and group notices. Messages hop from phone to phone, so a message can cross a neighbourhood by being carried, even if no two phones are ever in range of the sender and the recipient at the same time.

## The key idea: carry the same sealed envelopes

The server already only ever sees **envelopes**: encrypted with the group key, signed by the author, and bound to the group, epoch, author and message id (`src/lib/core/crypto.ts`). Nothing in an envelope depends on the server. So:

- Any phone can carry any envelope. A carrier that is not in the group cannot read it, change it, or pass it off as someone else's.
- A phone that receives an envelope opens it with the **same code** that handles envelopes from the server (`openMessage` then `apply` in `engine.ts`). The rules for who may change what, newest-wins and the "I need help stands" rules all apply unchanged.
- When any phone in the chain reaches the internet, it uploads what it carries, so the server and everyone else catch up. The server already ignores a repeat of the same group, author and id.

So phone-to-phone messaging is a second way to move envelopes, not a second messaging system.

## Layers

1. **Relay store (shared code, testable in Node).** A local `relay` table of envelopes this phone holds: its own, ones for its groups, and (if the person allows) sealed ones it only carries for others. Each envelope keeps its expiry, a hop count and a size. There are limits: carried envelopes for other groups are capped (for example 2 MB and 2,000 envelopes), and the oldest go first. Check-ins never travel after 2 days, as today.
2. **Exchange protocol (shared code).** When two phones meet: each sends a short summary (envelope ids, hashed so that group membership does not leak), each asks for what it lacks, and they trade, check-ins and "I need help" first. Then each phone opens what it can and keeps the rest to carry.
3. **Transports (native, one at a time).** They only move bytes between two phones:
   - **Bluetooth Low Energy:** the only link that works between an iPhone and an Android phone. Slow (a few KB/s), but check-ins are small. This comes first.
   - **Apple Multipeer** (iPhone to iPhone) and **Google Nearby Connections** (Android to Android): faster, for photos and big lists. Later.
   - **QR "sneakernet":** show a QR code of your pending check-ins, and another phone scans it. It needs no radio permissions and works today, so it is a cheap first test of layers 1 and 2.

## What it reveals, and the limits

- Nearby phones can see that a Resilient Networks phone is there: the advertisement carries one fixed service identifier and no name. The phone's Bluetooth address is randomized by iOS and Android and changes every few minutes, so the advertisement alone does not say which person it is.
- The summary of held envelopes uses salted hashes that change with each exchange, so a stranger's phone cannot tell which groups you are in.
- Carrying for others is **off by default** for people outside a group, and on for your own groups. It costs battery and storage, and the screen says so.
- iPhones limit Bluetooth when the app is in the background. Expect exchanges mostly while the app is open, as during an emergency. Field tests in the valleys will show how far this goes (decision 8).
- A new person cannot **join** a group phone to phone yet: they still need the group key from a QR invitation, which already works offline.
- A message can still be stopped by not passing it on. Nothing can force a phone to carry it.

## Build order

1. Relay store, the exchange protocol, and a QR sneakernet, with tests that simulate a chain of phones with no server (A meets B, B later meets C, so C gets A's check-in).
2. A Bluetooth transport in an Expo module (a development build, not Expo Go). Try it on two phones, then on three in a line.
3. Multipeer and Nearby Connections for bigger items.
4. Field tests: the Heddlestone drill with phones in airplane mode and Bluetooth on.
